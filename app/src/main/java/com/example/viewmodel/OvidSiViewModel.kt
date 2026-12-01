package com.example.viewmodel

import android.util.Log
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.data.CeremonyEvent
import com.example.data.GuestRsvp
import com.example.data.OvidSiRepository
import com.example.data.OvidSiTemplateCatalog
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

class OvidSiViewModel(
    private val repository: OvidSiRepository,
    val currentUserId: String,
    val initialDisplayName: String,
    val initialEmail: String
) : ViewModel() {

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

    private val _isSaving = MutableStateFlow(false)
    val isSaving: StateFlow<Boolean> = _isSaving.asStateFlow()

    private val _isRefreshingAccount = MutableStateFlow(false)
    val isRefreshingAccount: StateFlow<Boolean> = _isRefreshingAccount.asStateFlow()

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

    fun startNewFromTemplate(template: WeddingTemplate) {
        _activeDraft.value = OvidSiTemplateCatalog.createDraftFromTemplate(currentUserId, template)
        _selectedRsvpInvitationId.value = null
    }

    fun loadExistingInvitation(invitation: WeddingInvitation) {
        _activeDraft.value = invitation
        _selectedRsvpInvitationId.value = invitation.id.takeIf { it.isNotBlank() }
    }

    fun updateDraft(transform: (WeddingInvitation) -> WeddingInvitation) {
        _activeDraft.value = transform(_activeDraft.value)
    }

    fun addCeremonyEvent(event: CeremonyEvent) {
        val current = _activeDraft.value
        if (current.events.size >= 8) {
            _statusMessage.value = "You can add up to 8 wedding ceremonies."
            return
        }
        _activeDraft.value = current.copy(events = current.events + event)
    }

    fun removeCeremonyEvent(index: Int) {
        val current = _activeDraft.value
        if (index in current.events.indices) {
            _activeDraft.value = current.copy(
                events = current.events.filterIndexed { i, _ -> i != index }
            )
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
                _activeDraft.value = saved
                _selectedRsvpInvitationId.value = saved.id
                _statusMessage.value = "Invitation saved to your OvidSi cloud account."
                onSaved(saved)
            }.onFailure { err ->
                _statusMessage.value = err.localizedMessage ?: "Could not save invitation."
            }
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

    fun deleteGuestRsvp(invitationId: String, rsvpId: String) {
        viewModelScope.launch {
            repository.deleteRsvp(invitationId, rsvpId)
                .onFailure { err ->
                    _statusMessage.value = err.localizedMessage ?: "Failed to remove RSVP."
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
        const val STOP_TIMEOUT_MILLIS = 5000L
    }
}
