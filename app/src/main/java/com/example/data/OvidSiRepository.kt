package com.example.data

import android.content.Context
import com.example.R
import com.google.firebase.Firebase
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.auth
import com.google.firebase.firestore.DocumentSnapshot
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.FirebaseFirestoreException
import com.google.firebase.firestore.Source
import com.google.firebase.firestore.snapshots
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.emitAll
import kotlinx.coroutines.flow.flow
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.tasks.await

class OvidSiRepository(
    private val db: FirebaseFirestore,
    private val auth: FirebaseAuth = Firebase.auth
) {
    constructor(context: Context) : this(
        FirebaseFirestore.getInstance(
            context.applicationContext.getString(R.string.firestore_database_id)
        )
    )

    private fun requireUserId(): String {
        val uid = auth.currentUser?.uid
        check(!uid.isNullOrBlank()) { "User must be signed in with Google before accessing Firestore." }
        return uid
    }

    suspend fun ensureUserAccount(displayName: String, email: String): Result<Unit> {
        val uid = auth.currentUser?.uid
        val path = "users/${uid ?: "unauthenticated"}"
        return try {
            val safeUid = requireUserId()
            val docRef = db.collection("users").document(safeUid)
            val snapshot = docRef.get().await()
            if (!snapshot.exists()) {
                val createPayload = mapOf(
                    "userId" to safeUid,
                    "displayName" to displayName.trim().take(80),
                    "email" to email.trim().take(160),
                    "proActive" to false,
                    "unlockedTemplateIds" to emptyList<String>(),
                    "createdAt" to FieldValue.serverTimestamp(),
                    "updatedAt" to FieldValue.serverTimestamp()
                )
                docRef.set(createPayload).await()
            } else {
                val updatePayload = mapOf(
                    "displayName" to displayName.trim().take(80),
                    "email" to email.trim().take(160),
                    "updatedAt" to FieldValue.serverTimestamp()
                )
                docRef.update(updatePayload).await()
            }
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, path)
            Result.failure(e)
        }
    }

    fun observeUserAccount(userId: String): Flow<UserAccount> = flow {
        check(userId.isNotBlank()) { "User ID must not be blank" }
        val path = "users/$userId"
        emitAll(
            db.collection("users").document(userId)
                .snapshots()
                .map { snapshot ->
                    if (snapshot.exists()) {
                        snapshot.toObject(
                            UserAccount::class.java,
                            DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                        ) ?: UserAccount(id = userId, userId = userId)
                    } else {
                        UserAccount(
                            id = userId,
                            userId = userId,
                            displayName = auth.currentUser?.displayName.orEmpty(),
                            email = auth.currentUser?.email.orEmpty(),
                            proActive = false,
                            unlockedTemplateIds = emptyList()
                        )
                    }
                }
                .catch { error ->
                    val firestoreError = generateSequence(error) { it.cause }
                        .filterIsInstance<FirebaseFirestoreException>()
                        .firstOrNull()
                    if (firestoreError == null && error is CancellationException) throw error
                    val exceptionToLog = firestoreError ?: (error as? Exception)
                    if (exceptionToLog != null && auth.currentUser?.uid == userId) {
                        handleFirestoreError(exceptionToLog, OperationType.GET, path)
                    }
                    throw error
                }
        )
    }

    suspend fun refreshUserAccountFromServer(userId: String): Result<UserAccount> {
        val path = "users/$userId"
        return try {
            val uid = requireUserId()
            check(uid == userId) { "Signed-in user mismatch" }
            val docRef = db.collection("users").document(userId)
            val snapshot = try {
                docRef.get(Source.SERVER).await()
            } catch (_: Exception) {
                docRef.get().await()
            }
            val account = if (snapshot.exists()) {
                snapshot.toObject(
                    UserAccount::class.java,
                    DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                ) ?: UserAccount(id = userId, userId = userId)
            } else {
                UserAccount(id = userId, userId = userId)
            }
            Result.success(account)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.GET, path)
            Result.failure(e)
        }
    }

    // --- Admin Dynamic Templates ---

    fun observeDynamicTemplates(): Flow<List<WeddingTemplate>> = flow {
        val path = "templates"
        emitAll(
            db.collection("templates")
                .snapshots()
                .map { snapshot ->
                    snapshot.toObjects(
                        DynamicTemplate::class.java,
                        DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                    ).sortedByDescending { it.createdAt }
                        .map { it.toWeddingTemplate() }
                }
                .catch { error ->
                    val firestoreError = generateSequence(error) { it.cause }
                        .filterIsInstance<FirebaseFirestoreException>()
                        .firstOrNull()
                    if (firestoreError == null && error is CancellationException) throw error
                    val exceptionToLog = firestoreError ?: (error as? Exception)
                    if (exceptionToLog != null && auth.currentUser != null) {
                        handleFirestoreError(exceptionToLog, OperationType.LIST, path)
                    }
                    throw error
                }
        )
    }

    suspend fun publishDynamicTemplate(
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
        explicitDocId: String? = null
    ): Result<String> {
        var path = "templates"
        return try {
            val uid = requireUserId()
            require(name.trim().length in 2..64) { "Template name must be 2 to 64 characters." }
            require(subtitle.trim().length in 2..160) { "Subtitle must be 2 to 160 characters." }
            val docId = explicitDocId?.takeIf { it.isNotBlank() }
                ?: "tpl_${name.lowercase().replace(Regex("[^a-z0-9]+"), "_").trim('_').take(36)}_${System.currentTimeMillis() % 10000}"
            val docRef = db.collection("templates").document(docId)
            path = docRef.path
            val payload = mapOf(
                "name" to name.trim().take(64),
                "subtitle" to subtitle.trim().take(160),
                "culture" to culture.name,
                "tier" to if (tier == "pro") "pro" else "free",
                "artworkKey" to artworkKey,
                "primaryHex" to primaryHex,
                "accentHex" to accentHex,
                "surfaceHex" to surfaceHex,
                "openingStyle" to WeddingInvitation.sanitizeOpeningStyle(openingStyle),
                "ambientEffect" to ambientEffect,
                "fontStyle" to fontStyle,
                "createdBy" to uid,
                "createdAt" to FieldValue.serverTimestamp()
            )
            docRef.set(payload).await()
            Result.success(docId)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.CREATE, path)
            Result.failure(e)
        }
    }

    suspend fun publishCuratedTemplatePack(presets: List<AdminTemplatePreset>): Result<Int> {
        val path = "templates"
        return try {
            val uid = requireUserId()
            if (presets.isEmpty()) return Result.success(0)
            val batch = db.batch()
            presets.forEach { preset ->
                val docRef = db.collection("templates").document(preset.docId)
                val payload = mapOf(
                    "name" to preset.name.trim().take(64),
                    "subtitle" to preset.subtitle.trim().take(160),
                    "culture" to preset.culture.name,
                    "tier" to if (preset.tier == "pro") "pro" else "free",
                    "artworkKey" to preset.artworkKey,
                    "primaryHex" to preset.primaryHex,
                    "accentHex" to preset.accentHex,
                    "surfaceHex" to preset.surfaceHex,
                    "openingStyle" to WeddingInvitation.sanitizeOpeningStyle(preset.openingStyle),
                    "ambientEffect" to preset.ambientEffect,
                    "fontStyle" to preset.fontStyle,
                    "createdBy" to uid,
                    "createdAt" to FieldValue.serverTimestamp()
                )
                batch.set(docRef, payload)
            }
            batch.commit().await()
            Result.success(presets.size)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, path)
            Result.failure(e)
        }
    }

    suspend fun deleteDynamicTemplate(templateId: String): Result<Unit> {
        val path = "templates/$templateId"
        return try {
            requireUserId()
            db.collection("templates").document(templateId).delete().await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.DELETE, path)
            Result.failure(e)
        }
    }

    // --- Subdomain Publishing (<slug>.ovidsi.com) ---

    fun observePublishedSites(userId: String): Flow<List<PublishedSite>> = flow {
        check(userId.isNotBlank()) { "User ID must not be blank" }
        val path = "published_sites"
        emitAll(
            db.collection("published_sites")
                .whereEqualTo("userId", userId)
                .snapshots()
                .map { snapshot ->
                    snapshot.toObjects(
                        PublishedSite::class.java,
                        DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                    ).sortedByDescending { it.deployedAt }
                }
                .catch { error ->
                    val firestoreError = generateSequence(error) { it.cause }
                        .filterIsInstance<FirebaseFirestoreException>()
                        .firstOrNull()
                    if (firestoreError == null && error is CancellationException) throw error
                    val exceptionToLog = firestoreError ?: (error as? Exception)
                    if (exceptionToLog != null && auth.currentUser?.uid == userId) {
                        handleFirestoreError(exceptionToLog, OperationType.LIST, path)
                    }
                    throw error
                }
        )
    }

    suspend fun checkSlugAvailable(rawSlug: String): Result<Boolean> {
        val slug = WeddingInvitation.sanitizeSlug(rawSlug)
        if (slug.length < 3) return Result.success(false)
        val path = "published_sites/$slug"
        return try {
            val uid = requireUserId()
            val snap = db.collection("published_sites").document(slug).get().await()
            val available = !snap.exists() || snap.getString("userId") == uid
            Result.success(available)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.GET, path)
            Result.failure(e)
        }
    }

    suspend fun deploySubdomainSite(
        invitation: WeddingInvitation,
        template: WeddingTemplate,
        watermarkEnabled: Boolean
    ): Result<PublishedSite> {
        val slug = WeddingInvitation.sanitizeSlug(invitation.slug)
        val path = "published_sites/$slug"
        return try {
            val uid = requireUserId()
            require(slug.length in 3..48) { "Wedding URL slug must be at least 3 lowercase letters/numbers (e.g. ananya-rohan)." }
            val liveUrl = "https://$slug.ovidsi.com"
            val docRef = db.collection("published_sites").document(slug)
            val existing = docRef.get().await()
            if (existing.exists() && existing.getString("userId") != uid) {
                return Result.failure(IllegalStateException("'$slug.ovidsi.com' is already claimed. Try another wedding URL."))
            }

            val sharedFields = mapOf(
                "invitationId" to invitation.id.take(128),
                "templateId" to invitation.templateId.take(64),
                "templateName" to template.name.take(80),
                "brideName" to invitation.brideName.trim().take(60),
                "groomName" to invitation.groomName.trim().take(60),
                "hostSide" to WeddingInvitation.sanitizeHostSide(invitation.hostSide),
                "familyBlessing" to invitation.familyBlessing.trim().take(220),
                "weddingDateMillis" to invitation.weddingDateMillis.coerceAtLeast(1L),
                "weddingDateLabel" to invitation.weddingDateLabel.trim().take(64),
                "primaryVenueName" to invitation.primaryVenueName.trim().take(140),
                "primaryVenueMapQuery" to invitation.primaryVenueMapQuery.trim().take(250),
                "welcomeMessage" to invitation.welcomeMessage.trim().take(500),
                "wardrobeGuide" to invitation.wardrobeGuide.trim().take(300),
                "nearbyPlaces" to invitation.nearbyPlaces.trim().take(300),
                "videoLink" to invitation.videoLink.trim().take(300),
                "primaryHex" to template.primaryHex,
                "accentHex" to template.accentHex,
                "surfaceHex" to template.surfaceHex,
                "openingStyle" to WeddingInvitation.sanitizeOpeningStyle(invitation.openingStyle),
                "ambientEffect" to template.ambientEffect,
                "fontStyle" to template.fontStyle,
                "showCountdown" to invitation.showCountdown,
                "showScratchDate" to invitation.showScratchDate,
                "showRsvpSection" to invitation.showRsvpSection,
                "events" to invitation.events.take(8).map { it.toMap() },
                "watermarkEnabled" to watermarkEnabled,
                "deployedAt" to FieldValue.serverTimestamp()
            )

            if (existing.exists()) {
                docRef.update(sharedFields).await()
            } else {
                val createPayload = sharedFields + mapOf(
                    "userId" to uid,
                    "slug" to slug,
                    "liveUrl" to liveUrl
                )
                docRef.set(createPayload).await()
            }

            Result.success(
                PublishedSite(
                    id = slug,
                    userId = uid,
                    slug = slug,
                    liveUrl = liveUrl,
                    invitationId = invitation.id,
                    templateId = invitation.templateId,
                    templateName = template.name,
                    brideName = invitation.brideName,
                    groomName = invitation.groomName,
                    weddingDateLabel = invitation.weddingDateLabel,
                    primaryVenueName = invitation.primaryVenueName,
                    watermarkEnabled = watermarkEnabled
                )
            )
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.WRITE, path)
            Result.failure(e)
        }
    }

    // --- User Invitations & RSVPs ---

    fun observeInvitations(userId: String): Flow<List<WeddingInvitation>> = flow {
        check(userId.isNotBlank()) { "User ID must not be blank" }
        val path = "users/$userId/invitations"
        emitAll(
            db.collection("users").document(userId).collection("invitations")
                .snapshots()
                .map { snapshot ->
                    snapshot.toObjects(
                        WeddingInvitation::class.java,
                        DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                    ).sortedByDescending { it.updatedAt ?: it.createdAt }
                }
                .catch { error ->
                    val firestoreError = generateSequence(error) { it.cause }
                        .filterIsInstance<FirebaseFirestoreException>()
                        .firstOrNull()
                    if (firestoreError == null && error is CancellationException) throw error
                    val exceptionToLog = firestoreError ?: (error as? Exception)
                    if (exceptionToLog != null && auth.currentUser?.uid == userId) {
                        handleFirestoreError(exceptionToLog, OperationType.LIST, path)
                    }
                    throw error
                }
        )
    }

    suspend fun createInvitation(invitation: WeddingInvitation): Result<String> {
        var path = "users/${auth.currentUser?.uid ?: "unauthenticated"}/invitations"
        return try {
            val uid = requireUserId()
            validateInvitationInput(invitation)
            val docRef = db.collection("users").document(uid).collection("invitations").document()
            path = docRef.path
            docRef.set(invitation.toCreateMap(uid)).await()
            Result.success(docRef.id)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.CREATE, path)
            Result.failure(e)
        }
    }

    suspend fun updateInvitation(invitationId: String, invitation: WeddingInvitation): Result<Unit> {
        var path = "users/${auth.currentUser?.uid ?: "unauthenticated"}/invitations/$invitationId"
        return try {
            val uid = requireUserId()
            require(invitationId.isNotBlank()) { "Invitation ID must not be blank" }
            validateInvitationInput(invitation)
            val docRef = db.collection("users").document(uid)
                .collection("invitations").document(invitationId)
            path = docRef.path
            docRef.update(invitation.toUpdateMap()).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, path)
            Result.failure(e)
        }
    }

    suspend fun deleteInvitation(invitationId: String): Result<Unit> {
        var path = "users/${auth.currentUser?.uid ?: "unauthenticated"}/invitations/$invitationId"
        return try {
            val uid = requireUserId()
            require(invitationId.isNotBlank()) { "Invitation ID must not be blank" }
            val docRef = db.collection("users").document(uid)
                .collection("invitations").document(invitationId)
            path = docRef.path
            docRef.delete().await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.DELETE, path)
            Result.failure(e)
        }
    }

    fun observeRsvps(userId: String, invitationId: String): Flow<List<GuestRsvp>> = flow {
        check(userId.isNotBlank() && invitationId.isNotBlank()) { "IDs must not be blank" }
        val path = "users/$userId/invitations/$invitationId/rsvps"
        emitAll(
            db.collection("users").document(userId)
                .collection("invitations").document(invitationId)
                .collection("rsvps")
                .snapshots()
                .map { snapshot ->
                    snapshot.toObjects(
                        GuestRsvp::class.java,
                        DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                    ).sortedByDescending { it.createdAt }
                }
                .catch { error ->
                    val firestoreError = generateSequence(error) { it.cause }
                        .filterIsInstance<FirebaseFirestoreException>()
                        .firstOrNull()
                    if (firestoreError == null && error is CancellationException) throw error
                    val exceptionToLog = firestoreError ?: (error as? Exception)
                    if (exceptionToLog != null && auth.currentUser?.uid == userId) {
                        handleFirestoreError(exceptionToLog, OperationType.LIST, path)
                    }
                    throw error
                }
        )
    }

    suspend fun addRsvp(
        invitationId: String,
        guestName: String,
        attending: Boolean,
        guestCount: Int,
        message: String
    ): Result<Unit> {
        var path = "users/${auth.currentUser?.uid ?: "unauthenticated"}/invitations/$invitationId/rsvps"
        return try {
            val uid = requireUserId()
            val trimmedName = guestName.trim()
            require(invitationId.isNotBlank()) { "Please save this invitation first to record RSVPs." }
            require(trimmedName.isNotEmpty() && trimmedName.length <= 80) {
                "Guest name must be 1 to 80 characters."
            }
            val safeCount = guestCount.coerceIn(1, 20)
            val docRef = db.collection("users").document(uid)
                .collection("invitations").document(invitationId)
                .collection("rsvps").document()
            path = docRef.path
            val payload = mapOf(
                "userId" to uid,
                "guestName" to trimmedName,
                "attending" to attending,
                "guestCount" to safeCount,
                "message" to message.trim().take(400),
                "createdAt" to FieldValue.serverTimestamp()
            )
            docRef.set(payload).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.CREATE, path)
            Result.failure(e)
        }
    }

    private fun validateInvitationInput(inv: WeddingInvitation) {
        require(inv.brideName.trim().length in 1..60) { "Bride name is required (max 60 characters)." }
        require(inv.groomName.trim().length in 1..60) { "Groom name is required (max 60 characters)." }
        require(inv.weddingDateLabel.trim().length in 1..64) { "Wedding date label is required." }
        require(inv.primaryVenueName.trim().length in 1..140) { "Primary venue name is required." }
        require(inv.events.size <= 8) { "You can add up to 8 wedding ceremonies." }
    }
}
