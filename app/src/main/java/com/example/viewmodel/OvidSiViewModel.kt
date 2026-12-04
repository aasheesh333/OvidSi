package com.example.viewmodel

import android.util.Log
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.data.AdminTemplatePreset
import com.example.data.CeremonyEvent
import com.example.data.GuestRsvp
import com.example.data.OvidSiAdminPresetPack
import com.example.data.OvidSiRepository
import com.example.data.OvidSiTemplateCatalog
import com.example.data.PublishedSite
import com.example.data.TemplateCulture
import com.example.data.UserAccount
import com.example.data.WeddingInvitation
import com.example.data.WeddingTemplate
import com.google.firebase.firestore.FirebaseFirestoreException
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

sealed interface UiState<out T> {
    data object Loading : UiState<Nothing>
    data class Success<T>(val data: T) : UiState<T>
    data class Error(val message: String) : UiState<Nothing>
}

sealed interface SlugCheckState {
    data object Idle : SlugCheckState
    data object Checking : SlugCheckState
    data class Available(val slug: String) : SlugCheckState
    data class Unavailable(val reason: String) : SlugCheckState
}

class OvidSiViewModel(
    private val repository: OvidSiRepository,
    val currentUserId: String,
    val initialDisplayName: String,
    val initialEmail: String
) : ViewModel() {

    val isAdminUser: Boolean = initialEmail.equals(ADMIN_EMAIL, ignoreCase = true)

    val userAccountState: StateFlow<UiState<UserAccount>> = repository
        .observeUserAccount(currentUserId)
        .map<UserAccount, UiState<UserAccount>> { UiState.Success(it) }
        .catch { error ->
            val firestoreError = generateSequence(error) { it.cause }
                .filterIsInstance<FirebaseFirestoreException>()
                .firstOrNull()
            if (firestoreError == null && error is CancellationException) throw error
            val rootError = firestoreError ?: error
            Log.w(TAG, "Error observing user account", rootError)
            emit(UiState.Error(rootError.message ?: "Failed to sync account status"))
        }
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
            initialValue = UiState.Loading
        )

    val dynamicTemplates: StateFlow<List<WeddingTemplate>> = repository
        .observeDynamicTemplates()
        .catch { error ->
            val firestoreError = generateSequence(error) { it.cause }
                .filterIsInstance<FirebaseFirestoreException>()
                .firstOrNull()
            if (firestoreError == null && error is CancellationException) throw error
            Log.w(TAG, "Dynamic templates stream warning", firestoreError ?: error)
            emit(emptyList())
        }
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
            initialValue = emptyList()
        )

    val allTemplates: StateFlow<List<WeddingTemplate>> = dynamicTemplates
        .map { dynamic -> dynamic + OvidSiTemplateCatalog.templates }
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
            initialValue = OvidSiTemplateCatalog.templates
        )

    val invitationsState: StateFlow<UiState<List<WeddingInvitation>>> = repository
        .observeInvitations(currentUserId)
        .map<List<WeddingInvitation>, UiState<List<WeddingInvitation>>> { UiState.Success(it) }
        .catch { error ->
            val firestoreError = generateSequence(error) { it.cause }
                .filterIsInstance<FirebaseFirestoreException>()
                .firstOrNull()
            if (firestoreError == null && error is CancellationException) throw error
            val rootError = firestoreError ?: error
            Log.w(TAG, "Error observing invitations", rootError)
            emit(UiState.Error(rootError.message ?: "Failed to load saved invitations"))
        }
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
            initialValue = UiState.Loading
        )

    val publishedSitesState: StateFlow<UiState<List<PublishedSite>>> = repository
        .observePublishedSites(currentUserId)
        .map<List<PublishedSite>, UiState<List<PublishedSite>>> { UiState.Success(it) }
        .catch { error ->
            val firestoreError = generateSequence(error) { it.cause }
                .filterIsInstance<FirebaseFirestoreException>()
                .firstOrNull()
            if (firestoreError == null && error is CancellationException) throw error
            val rootError = firestoreError ?: error
            Log.w(TAG, "Error observing published sites", rootError)
            emit(UiState.Error(rootError.message ?: "Failed to load deployed URLs"))
        }
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
            initialValue = UiState.Loading
        )

    // Fill-once user wedding profile that automatically pre-fills EVERY template
    private val _hasCustomizedProfile = MutableStateFlow(false)
    val hasCustomizedProfile: StateFlow<Boolean> = _hasCustomizedProfile.asStateFlow()

    private val _activeDraft = MutableStateFlow(
        OvidSiTemplateCatalog.createDraftFromTemplate(
            userId = currentUserId,
            template = OvidSiTemplateCatalog.templates.first()
        )
    )
    val activeDraft: StateFlow<WeddingInvitation> = _activeDraft.asStateFlow()

    private val _selectedRsvpInvitationId = MutableStateFlow<String?>(null)

    @OptIn(ExperimentalCoroutinesApi::class)
    val activeRsvpsState: StateFlow<UiState<List<GuestRsvp>>> = _selectedRsvpInvitationId
        .flatMapLatest { inviteId ->
            if (inviteId.isNullOrBlank()) {
                flowOf<UiState<List<GuestRsvp>>>(UiState.Success(emptyList()))
            } else {
                repository.observeRsvps(currentUserId, inviteId)
                    .map<List<GuestRsvp>, UiState<List<GuestRsvp>>> { UiState.Success(it) }
                    .catch { error ->
                        val firestoreError = generateSequence(error) { it.cause }
                            .filterIsInstance<FirebaseFirestoreException>()
                            .firstOrNull()
                        if (firestoreError == null && error is CancellationException) throw error
                        val rootError = firestoreError ?: error
                        Log.w(TAG, "Error observing RSVPs", rootError)
                        emit(UiState.Error(rootError.message ?: "Failed to load RSVPs"))
                    }
            }
        }
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(STOP_TIMEOUT_MILLIS),
            initialValue = UiState.Success(emptyList())
        )

    private val _slugCheckState = MutableStateFlow<SlugCheckState>(SlugCheckState.Idle)
    val slugCheckState: StateFlow<SlugCheckState> = _slugCheckState.asStateFlow()

    private val _isSaving = MutableStateFlow(false)
    val isSaving: StateFlow<Boolean> = _isSaving.asStateFlow()

    private val _isDeploying = MutableStateFlow(false)
    val isDeploying: StateFlow<Boolean> = _isDeploying.asStateFlow()

    private val _isRefreshingAccount = MutableStateFlow(false)
    val isRefreshingAccount: StateFlow<Boolean> = _isRefreshingAccount.asStateFlow()

    private val _latestDeployedSite = MutableStateFlow<PublishedSite?>(null)
    val latestDeployedSite: StateFlow<PublishedSite?> = _latestDeployedSite.asStateFlow()

    private val _statusMessage = MutableStateFlow<String?>(null)
    val statusMessage: StateFlow<String?> = _statusMessage.asStateFlow()

    init {
        viewModelScope.launch {
            repository.ensureUserAccount(initialDisplayName, initialEmail)
        }
    }

    fun consumeStatusMessage() {
        _statusMessage.value = null
    }

    fun clearDeployedBanner() {
        _latestDeployedSite.value = null
    }

    fun postMessage(message: String) {
        _statusMessage.value = message
    }

    fun currentAccount(): UserAccount {
        return (userAccountState.value as? UiState.Success)?.data
            ?: UserAccount(
                id = currentUserId,
                userId = currentUserId,
                displayName = initialDisplayName,
                email = initialEmail,
                proActive = false
            )
    }

    fun templateById(templateId: String): WeddingTemplate =
        OvidSiTemplateCatalog.byId(templateId, dynamicTemplates.value)

    fun isTemplateUnlocked(template: WeddingTemplate, existingInvitation: WeddingInvitation? = null): Boolean {
        if (template.tier == "free") return true
        val account = currentAccount()
        return account.proActive ||
            account.unlockedTemplateIds.contains(template.id) ||
            existingInvitation?.paid == true
    }

    fun isInvitationWatermarkFree(invitation: WeddingInvitation): Boolean {
        val account = currentAccount()
        return account.proActive ||
            invitation.paid ||
            account.unlockedTemplateIds.contains(invitation.templateId)
    }

    /**
     * Auto-prefill engine:
     * Once the user enters their wedding details once (or already has a saved page),
     * EVERY template they preview or select inherits their couple details, events,
     * venue, wardrobe, nearby places, and slug while applying the new template's visual style!
     */
    fun openTemplateWithPrefill(template: WeddingTemplate) {
        val savedFirst = (invitationsState.value as? UiState.Success)?.data?.firstOrNull()
        val sourceProfile = when {
            _hasCustomizedProfile.value -> _activeDraft.value
            savedFirst != null -> savedFirst
            else -> null
        }

        _activeDraft.value = if (sourceProfile != null) {
            sourceProfile.copy(
                id = if (sourceProfile.templateId == template.id) sourceProfile.id else "",
                templateId = template.id,
                templateTier = template.tier,
                openingStyle = template.defaultOpeningStyle
            )
        } else {
            OvidSiTemplateCatalog.createDraftFromTemplate(currentUserId, template)
        }
        _selectedRsvpInvitationId.value = _activeDraft.value.id.takeIf { it.isNotBlank() }
    }

    fun loadExistingInvitation(invitation: WeddingInvitation) {
        _hasCustomizedProfile.value = true
        _activeDraft.value = invitation
        _selectedRsvpInvitationId.value = invitation.id.takeIf { it.isNotBlank() }
    }

    fun updateDraft(transform: (WeddingInvitation) -> WeddingInvitation) {
        _hasCustomizedProfile.value = true
        val previousSlug = _activeDraft.value.slug
        val updated = transform(_activeDraft.value)
        _activeDraft.value = updated
        if (updated.slug != previousSlug) {
            _slugCheckState.value = SlugCheckState.Idle
        }
    }

    fun addCeremonyEvent(event: CeremonyEvent) {
        val current = _activeDraft.value
        if (current.events.size >= 8) {
            _statusMessage.value = "You can add up to 8 wedding ceremonies."
            return
        }
        _hasCustomizedProfile.value = true
        _activeDraft.value = current.copy(events = current.events + event)
    }

    fun removeCeremonyEvent(index: Int) {
        val current = _activeDraft.value
        if (index in current.events.indices) {
            _hasCustomizedProfile.value = true
            _activeDraft.value = current.copy(
                events = current.events.filterIndexed { i, _ -> i != index }
            )
        }
    }

    fun checkSlugAvailability(rawSlug: String) {
        val slug = WeddingInvitation.sanitizeSlug(rawSlug)
        if (slug.length < 3) {
            _slugCheckState.value = SlugCheckState.Unavailable("Use at least 3 letters or numbers (e.g. ananya-rohan)")
            return
        }
        viewModelScope.launch {
            _slugCheckState.value = SlugCheckState.Checking
            repository.checkSlugAvailable(slug)
                .onSuccess { available ->
                    _slugCheckState.value = if (available) {
                        SlugCheckState.Available(slug)
                    } else {
                        SlugCheckState.Unavailable("$slug.ovidsi.com is already taken")
                    }
                }
                .onFailure { err ->
                    _slugCheckState.value = SlugCheckState.Unavailable(
                        err.localizedMessage ?: "Could not verify URL right now"
                    )
                }
        }
    }

    fun saveActiveDraft(onSaved: (WeddingInvitation) -> Unit = {}) {
        val draft = _activeDraft.value
        if (draft.brideName.isBlank() || draft.groomName.isBlank()) {
            _statusMessage.value = "Please enter both bride and groom names."
            return
        }
        if (draft.primaryVenueName.isBlank()) {
            _statusMessage.value = "Please enter the primary wedding venue."
            return
        }

        viewModelScope.launch {
            _isSaving.value = true
            val result = if (draft.id.isBlank()) {
                repository.createInvitation(draft).map { newId ->
                    draft.copy(id = newId, userId = currentUserId)
                }
            } else {
                repository.updateInvitation(draft.id, draft).map { draft }
            }
            _isSaving.value = false

            result.onSuccess { saved ->
                _hasCustomizedProfile.value = true
                _activeDraft.value = saved
                _selectedRsvpInvitationId.value = saved.id
                _statusMessage.value = "Details saved — now pre-filled across all OvidSi templates!"
                onSaved(saved)
            }.onFailure { err ->
                _statusMessage.value = err.localizedMessage ?: "Could not save invitation."
            }
        }
    }

    fun deployActiveToSubdomain(invitation: WeddingInvitation, onSuccess: (PublishedSite) -> Unit = {}) {
        val cleanSlug = WeddingInvitation.sanitizeSlug(
            invitation.slug.ifBlank { "${invitation.brideName}-${invitation.groomName}" }
        )
        if (cleanSlug.length < 3) {
            _statusMessage.value = "Enter a wedding URL slug (min 3 characters, e.g. ananya-rohan)."
            return
        }
        val tpl = templateById(invitation.templateId)
        val watermarkFree = isInvitationWatermarkFree(invitation)

        viewModelScope.launch {
            _isDeploying.value = true
            // Save invitation first if unsaved so invitationId links cleanly
            val savedInvite = if (invitation.id.isBlank()) {
                repository.createInvitation(invitation.copy(slug = cleanSlug))
                    .map { newId -> invitation.copy(id = newId, slug = cleanSlug, userId = currentUserId) }
                    .getOrElse { invitation.copy(slug = cleanSlug) }
            } else {
                repository.updateInvitation(invitation.id, invitation.copy(slug = cleanSlug))
                invitation.copy(slug = cleanSlug)
            }
            _activeDraft.value = savedInvite
            _selectedRsvpInvitationId.value = savedInvite.id.takeIf { it.isNotBlank() }

            val deployResult = repository.deploySubdomainSite(
                invitation = savedInvite,
                template = tpl,
                watermarkEnabled = !watermarkFree
            )
            _isDeploying.value = false

            deployResult.onSuccess { published ->
                _latestDeployedSite.value = published
                _statusMessage.value = "Live at ${published.liveUrl}"
                onSuccess(published)
            }.onFailure { err ->
                _statusMessage.value = err.localizedMessage ?: "Deployment failed. Check your URL slug."
            }
        }
    }

    fun publishAdminTemplate(
        name: String,
        subtitle: String,
        culture: TemplateCulture,
        tier: String,
        artworkKey: String,
        primaryHex: String,
        accentHex: String,
        surfaceHex: String,
        openingStyle: String,
        ambientEffect: String,
        fontStyle: String,
        onPublished: () -> Unit = {}
    ) {
        viewModelScope.launch {
            _isSaving.value = true
            val result = repository.publishDynamicTemplate(
                name = name,
                subtitle = subtitle,
                culture = culture,
                tier = tier,
                artworkKey = artworkKey,
                primaryHex = primaryHex,
                accentHex = accentHex,
                surfaceHex = surfaceHex,
                openingStyle = openingStyle,
                ambientEffect = ambientEffect,
                fontStyle = fontStyle
            )
            _isSaving.value = false
            result.onSuccess {
                _statusMessage.value = "Template '$name' is now live for all OvidSi users!"
                onPublished()
            }.onFailure { err ->
                _statusMessage.value = err.localizedMessage ?: "Could not publish template."
            }
        }
    }

    fun publishAdminPreset(preset: AdminTemplatePreset) {
        if (dynamicTemplates.value.any { it.id == preset.docId }) {
            _statusMessage.value = "'${preset.name}' is already live in Firebase."
            return
        }
        viewModelScope.launch {
            _isSaving.value = true
            val result = repository.publishDynamicTemplate(
                name = preset.name,
                subtitle = preset.subtitle,
                culture = preset.culture,
                tier = preset.tier,
                artworkKey = preset.artworkKey,
                primaryHex = preset.primaryHex,
                accentHex = preset.accentHex,
                surfaceHex = preset.surfaceHex,
                openingStyle = preset.openingStyle,
                ambientEffect = preset.ambientEffect,
                fontStyle = preset.fontStyle,
                explicitDocId = preset.docId
            )
            _isSaving.value = false
            result.onSuccess {
                _statusMessage.value = "'${preset.name}' published to Firebase — live for all users!"
            }.onFailure { err ->
                _statusMessage.value = err.localizedMessage ?: "Could not publish preset template."
            }
        }
    }

    fun publishAllAdminPresets() {
        val existingIds = dynamicTemplates.value.map { it.id }.toSet()
        val remaining = OvidSiAdminPresetPack.presets.filterNot { it.docId in existingIds }
        if (remaining.isEmpty()) {
            _statusMessage.value = "All ${OvidSiAdminPresetPack.presets.size} curated cloud templates are already live!"
            return
        }
        viewModelScope.launch {
            _isSaving.value = true
            val result = repository.publishCuratedTemplatePack(remaining)
            _isSaving.value = false
            result.onSuccess { count ->
                _statusMessage.value = "Published $count wedding templates to Firebase! Now live across OvidSi."
            }.onFailure { err ->
                _statusMessage.value = err.localizedMessage ?: "Could not publish template pack."
            }
        }
    }

    fun deleteAdminTemplate(templateId: String) {
        viewModelScope.launch {
            repository.deleteDynamicTemplate(templateId)
                .onSuccess { _statusMessage.value = "Dynamic template removed." }
                .onFailure { err -> _statusMessage.value = err.localizedMessage ?: "Could not delete template." }
        }
    }

    fun deleteInvitation(invitationId: String) {
        viewModelScope.launch {
            repository.deleteInvitation(invitationId)
                .onSuccess {
                    if (_activeDraft.value.id == invitationId) {
                        _activeDraft.value = OvidSiTemplateCatalog.createDraftFromTemplate(
                            currentUserId,
                            OvidSiTemplateCatalog.templates.first()
                        )
                        _selectedRsvpInvitationId.value = null
                    }
                    _statusMessage.value = "Invitation deleted."
                }
                .onFailure { err ->
                    _statusMessage.value = err.localizedMessage ?: "Unable to delete invitation."
                }
        }
    }

    fun submitGuestRsvp(guestName: String, attending: Boolean, guestCount: Int, message: String) {
        val inviteId = _activeDraft.value.id
        if (inviteId.isBlank()) {
            _statusMessage.value = "Save your invitation first to store RSVPs in the cloud."
            return
        }
        viewModelScope.launch {
            repository.addRsvp(inviteId, guestName, attending, guestCount, message)
                .onSuccess {
                    _statusMessage.value = "RSVP & wedding blessing saved."
                }
                .onFailure { err ->
                    _statusMessage.value = err.localizedMessage ?: "Failed to record RSVP."
                }
        }
    }

    fun refreshCompanionAccountStatus() {
        viewModelScope.launch {
            _isRefreshingAccount.value = true
            repository.refreshUserAccountFromServer(currentUserId)
                .onSuccess { account ->
                    _statusMessage.value = if (account.proActive) {
                        "OvidSi Pro is active on your account."
                    } else {
                        "Account status synced — Standard Account."
                    }
                }
                .onFailure { err ->
                    _statusMessage.value = err.localizedMessage ?: "Could not refresh account status."
                }
            _isRefreshingAccount.value = false
        }
    }

    private companion object {
        const val TAG = "OvidSiVM"
        const val ADMIN_EMAIL = "aasheesh333@gmail.com"
        const val STOP_TIMEOUT_MILLIS = 5000L
    }
}
