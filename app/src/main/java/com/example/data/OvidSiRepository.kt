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

    suspend fun deleteRsvp(invitationId: String, rsvpId: String): Result<Unit> {
        var path = "users/${auth.currentUser?.uid ?: "unauthenticated"}/invitations/$invitationId/rsvps/$rsvpId"
        return try {
            val uid = requireUserId()
            require(invitationId.isNotBlank() && rsvpId.isNotBlank()) { "IDs must not be blank" }
            val docRef = db.collection("users").document(uid)
                .collection("invitations").document(invitationId)
                .collection("rsvps").document(rsvpId)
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

    private fun validateInvitationInput(inv: WeddingInvitation) {
        require(inv.brideName.trim().length in 1..60) { "Bride name is required (max 60 characters)." }
        require(inv.groomName.trim().length in 1..60) { "Groom name is required (max 60 characters)." }
        require(inv.weddingDateLabel.trim().length in 1..64) { "Wedding date label is required." }
        require(inv.primaryVenueName.trim().length in 1..140) { "Primary venue name is required." }
        require(inv.events.size <= 8) { "You can add up to 8 wedding ceremonies." }
    }
}
