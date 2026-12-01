package com.example

import android.app.Activity
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.CollectionsBookmark
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.outlined.AutoAwesome
import androidx.compose.material.icons.outlined.CollectionsBookmark
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationRail
import androidx.compose.material3.NavigationRailItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.credentials.CredentialManager
import androidx.lifecycle.ViewModelProvider.AndroidViewModelFactory.Companion.APPLICATION_KEY
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import com.example.ads.RewardedAdManager
import com.example.auth.GoogleAuthHelper
import com.example.data.OvidSiRepository
import com.example.data.OvidSiTemplateCatalog
import com.example.data.UserAccount
import com.example.data.WeddingInvitation
import com.example.data.WeddingTemplate
import com.example.export.ExportFormat
import com.example.export.InvitationExportEngine
import com.example.ui.components.CompanionProNoticeSheet
import com.example.ui.components.ExportInvitationDialog
import com.example.ui.screens.AccountSyncScreen
import com.example.ui.screens.AuthScreen
import com.example.ui.screens.InvitationPreviewScreen
import com.example.ui.screens.InvitationStudioScreen
import com.example.ui.screens.MyInvitationsScreen
import com.example.ui.screens.TemplateGalleryScreen
import com.example.ui.theme.OvidSiTheme
import com.example.viewmodel.OvidSiViewModel
import com.example.viewmodel.UiState
import com.google.firebase.Firebase
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.auth
import com.google.firebase.firestore.FirebaseFirestore

const val ROUTE_GALLERY = "gallery"
const val ROUTE_PROJECTS = "projects"
const val ROUTE_ACCOUNT = "account"
const val ROUTE_STUDIO = "studio"
const val ROUTE_PREVIEW = "preview"

private data class TopLevelDestination(
    val route: String,
    val labelRes: Int,
    val selectedIcon: ImageVector,
    val unselectedIcon: ImageVector
)

private val TOP_LEVEL_DESTINATIONS = listOf(
    TopLevelDestination(ROUTE_GALLERY, R.string.nav_gallery, Icons.Filled.AutoAwesome, Icons.Outlined.AutoAwesome),
    TopLevelDestination(ROUTE_PROJECTS, R.string.nav_projects, Icons.Filled.CollectionsBookmark, Icons.Outlined.CollectionsBookmark),
    TopLevelDestination(ROUTE_ACCOUNT, R.string.nav_account, Icons.Filled.Person, Icons.Outlined.Person)
)

class MainActivity : ComponentActivity() {
    private lateinit var rewardedAdManager: RewardedAdManager

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()

        rewardedAdManager = RewardedAdManager(applicationContext)
        rewardedAdManager.initializeAndPreload()

        setContent {
            OvidSiTheme {
                OvidSiAppRoot(rewardedAdManager = rewardedAdManager)
            }
        }
    }
}

@Composable
private fun OvidSiAppRoot(rewardedAdManager: RewardedAdManager) {
    var currentUser by remember { mutableStateOf(Firebase.auth.currentUser) }

    DisposableEffect(Unit) {
        val listener = FirebaseAuth.AuthStateListener { auth ->
            currentUser = auth.currentUser
        }
        Firebase.auth.addAuthStateListener(listener)
        onDispose { Firebase.auth.removeAuthStateListener(listener) }
    }

    val user = currentUser
    if (user == null) {
        AuthScreen(onAuthSuccess = { currentUser = Firebase.auth.currentUser })
    } else {
        key(user.uid) {
            OvidSiAuthenticatedShell(
                currentUserId = user.uid,
                initialDisplayName = user.displayName.orEmpty(),
                initialEmail = user.email.orEmpty(),
                rewardedAdManager = rewardedAdManager,
                onSignedOut = { currentUser = null }
            )
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun OvidSiAuthenticatedShell(
    currentUserId: String,
    initialDisplayName: String,
    initialEmail: String,
    rewardedAdManager: RewardedAdManager,
    onSignedOut: () -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val credentialManager = remember(context) { CredentialManager.create(context) }
    val snackbarHostState = remember { SnackbarHostState() }

    val viewModel: OvidSiViewModel = viewModel(
        key = currentUserId,
        factory = viewModelFactory {
            initializer {
                val app = checkNotNull(this[APPLICATION_KEY]) {
                    "APPLICATION_KEY missing from CreationExtras"
                }
                val databaseId = app.getString(R.string.firestore_database_id)
                val db = FirebaseFirestore.getInstance(databaseId)
                OvidSiViewModel(
                    repository = OvidSiRepository(db),
                    currentUserId = currentUserId,
                    initialDisplayName = initialDisplayName,
                    initialEmail = initialEmail
                )
            }
        }
    )

    val accountState by viewModel.userAccountState.collectAsStateWithLifecycle()
    val invitationsState by viewModel.invitationsState.collectAsStateWithLifecycle()
    val activeDraft by viewModel.activeDraft.collectAsStateWithLifecycle()
    val activeRsvpsState by viewModel.activeRsvpsState.collectAsStateWithLifecycle()
    val isSaving by viewModel.isSaving.collectAsStateWithLifecycle()
    val isRefreshingAccount by viewModel.isRefreshingAccount.collectAsStateWithLifecycle()
    val statusMessage by viewModel.statusMessage.collectAsStateWithLifecycle()
    val adStatus by rewardedAdManager.status.collectAsStateWithLifecycle()

    LaunchedEffect(statusMessage) {
        val msg = statusMessage
        if (!msg.isNullOrBlank()) {
            snackbarHostState.showSnackbar(msg)
            viewModel.consumeStatusMessage()
        }
    }

    val currentAccount = (accountState as? UiState.Success)?.data ?: UserAccount(
        id = currentUserId,
        userId = currentUserId,
        displayName = initialDisplayName,
        email = initialEmail,
        proActive = false
    )
    val savedInvitations = (invitationsState as? UiState.Success)?.data ?: emptyList()
    val activeRsvps = (activeRsvpsState as? UiState.Success)?.data ?: emptyList()

    var lockedTemplateNotice by remember { mutableStateOf<WeddingTemplate?>(null) }
    var exportTargetInvitation by remember { mutableStateOf<WeddingInvitation?>(null) }

    val navController = rememberNavController()
    val backStackEntry by navController.currentBackStackEntryAsState()
    val currentRoute = backStackEntry?.destination?.route ?: ROUTE_GALLERY
    val isTopLevel = currentRoute in setOf(ROUTE_GALLERY, ROUTE_PROJECTS, ROUTE_ACCOUNT)

    fun triggerExport(invitation: WeddingInvitation, format: ExportFormat) {
        val isWatermarkFreePro = viewModel.isInvitationWatermarkFree(invitation)
        val template = OvidSiTemplateCatalog.byId(invitation.templateId)
        val isUnlocked = viewModel.isTemplateUnlocked(template, invitation)

        if (!isUnlocked) {
            exportTargetInvitation = null
            lockedTemplateNotice = template
            return
        }

        val executeShare: () -> Unit = {
            InvitationExportEngine.exportAndShare(
                context = context,
                invitation = invitation,
                format = format,
                isWatermarkFreePro = isWatermarkFreePro
            ).onSuccess { fileName ->
                viewModel.postMessage("Ready to share: $fileName")
            }.onFailure { err ->
                viewModel.postMessage(err.localizedMessage ?: "Export failed. Please try again.")
            }
        }

        if (isWatermarkFreePro) {
            exportTargetInvitation = null
            executeShare()
        } else {
            val activity = context as? Activity
            if (activity == null) {
                viewModel.postMessage("Unable to open rewarded ad from current screen.")
                return
            }
            exportTargetInvitation = null
            rewardedAdManager.showRewardedAd(
                activity = activity,
                onRewardEarned = { executeShare() },
                onDismissedWithoutReward = {
                    viewModel.postMessage("Finish watching the short ad to unlock your free OvidSi export.")
                },
                onAdUnavailable = { reason ->
                    viewModel.postMessage(reason)
                }
            )
        }
    }

    BoxWithConstraints(modifier = Modifier.fillMaxSize()) {
        val useNavRail = maxWidth >= 680.dp

        Scaffold(
            snackbarHost = { SnackbarHost(snackbarHostState) },
            topBar = {
                if (isTopLevel) {
                    TopAppBar(
                        title = {
                            Text(
                                text = "OvidSi",
                                style = MaterialTheme.typography.headlineMedium,
                                color = MaterialTheme.colorScheme.primary
                            )
                        },
                        colors = TopAppBarDefaults.topAppBarColors(
                            containerColor = MaterialTheme.colorScheme.background
                        )
                    )
                }
            },
            bottomBar = {
                if (isTopLevel && !useNavRail) {
                    NavigationBar {
                        TOP_LEVEL_DESTINATIONS.forEach { dest ->
                            val selected = currentRoute == dest.route
                            NavigationBarItem(
                                selected = selected,
                                onClick = {
                                    navController.navigate(dest.route) {
                                        popUpTo(navController.graph.findStartDestination().id) {
                                            saveState = true
                                        }
                                        launchSingleTop = true
                                        restoreState = true
                                    }
                                },
                                icon = {
                                    Icon(
                                        imageVector = if (selected) dest.selectedIcon else dest.unselectedIcon,
                                        contentDescription = stringResource(dest.labelRes)
                                    )
                                },
                                label = { Text(stringResource(dest.labelRes)) },
                                modifier = Modifier.testTag("nav_${dest.route}")
                            )
                        }
                    }
                }
            }
        ) { innerPadding ->
            Row(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(if (isTopLevel) innerPadding else androidx.compose.foundation.layout.PaddingValues(0.dp))
            ) {
                if (isTopLevel && useNavRail) {
                    NavigationRail {
                        TOP_LEVEL_DESTINATIONS.forEach { dest ->
                            val selected = currentRoute == dest.route
                            NavigationRailItem(
                                selected = selected,
                                onClick = {
                                    navController.navigate(dest.route) {
                                        popUpTo(navController.graph.findStartDestination().id) {
                                            saveState = true
                                        }
                                        launchSingleTop = true
                                        restoreState = true
                                    }
                                },
                                icon = {
                                    Icon(
                                        imageVector = if (selected) dest.selectedIcon else dest.unselectedIcon,
                                        contentDescription = stringResource(dest.labelRes)
                                    )
                                },
                                label = { Text(stringResource(dest.labelRes)) },
                                modifier = Modifier.testTag("nav_rail_${dest.route}")
                            )
                        }
                    }
                }

                Box(modifier = Modifier.weight(1f).fillMaxSize()) {
                    NavHost(
                        navController = navController,
                        startDestination = ROUTE_GALLERY
                    ) {
                        composable(ROUTE_GALLERY) {
                            TemplateGalleryScreen(
                                account = currentAccount,
                                isTemplateUnlocked = { tpl -> viewModel.isTemplateUnlocked(tpl) },
                                onPreviewTemplate = { tpl ->
                                    viewModel.startNewFromTemplate(tpl)
                                    navController.navigate(ROUTE_PREVIEW)
                                },
                                onCustomizeTemplate = { tpl ->
                                    viewModel.startNewFromTemplate(tpl)
                                    navController.navigate(ROUTE_STUDIO)
                                },
                                onLockedTemplateClick = { tpl ->
                                    lockedTemplateNotice = tpl
                                }
                            )
                        }

                        composable(ROUTE_PROJECTS) {
                            MyInvitationsScreen(
                                invitationsState = invitationsState,
                                isWatermarkFree = { inv -> viewModel.isInvitationWatermarkFree(inv) },
                                onCreateNew = {
                                    navController.navigate(ROUTE_GALLERY) {
                                        popUpTo(navController.graph.findStartDestination().id) {
                                            saveState = true
                                        }
                                        launchSingleTop = true
                                    }
                                },
                                onPreview = { inv ->
                                    viewModel.loadExistingInvitation(inv)
                                    navController.navigate(ROUTE_PREVIEW)
                                },
                                onEdit = { inv ->
                                    viewModel.loadExistingInvitation(inv)
                                    navController.navigate(ROUTE_STUDIO)
                                },
                                onExport = { inv ->
                                    val tpl = OvidSiTemplateCatalog.byId(inv.templateId)
                                    if (viewModel.isTemplateUnlocked(tpl, inv)) {
                                        exportTargetInvitation = inv
                                    } else {
                                        lockedTemplateNotice = tpl
                                    }
                                },
                                onDelete = { id -> viewModel.deleteInvitation(id) }
                            )
                        }

                        composable(ROUTE_ACCOUNT) {
                            AccountSyncScreen(
                                account = currentAccount,
                                savedInvitations = savedInvitations,
                                isRefreshing = isRefreshingAccount,
                                onRefreshStatus = { viewModel.refreshCompanionAccountStatus() },
                                onSignOut = {
                                    GoogleAuthHelper.signOut(
                                        credentialManager = credentialManager,
                                        scope = scope,
                                        onSignOutComplete = onSignedOut
                                    )
                                }
                            )
                        }

                        composable(ROUTE_STUDIO) {
                            InvitationStudioScreen(
                                draft = activeDraft,
                                isSaving = isSaving,
                                onDraftChange = { transform -> viewModel.updateDraft(transform) },
                                onAddEvent = { event -> viewModel.addCeremonyEvent(event) },
                                onRemoveEvent = { index -> viewModel.removeCeremonyEvent(index) },
                                onSave = { viewModel.saveActiveDraft() },
                                onPreview = { navController.navigate(ROUTE_PREVIEW) },
                                onExport = {
                                    val tpl = OvidSiTemplateCatalog.byId(activeDraft.templateId)
                                    if (viewModel.isTemplateUnlocked(tpl, activeDraft)) {
                                        exportTargetInvitation = activeDraft
                                    } else {
                                        lockedTemplateNotice = tpl
                                    }
                                },
                                onBack = { navController.popBackStack() }
                            )
                        }

                        composable(ROUTE_PREVIEW) {
                            val tpl = OvidSiTemplateCatalog.byId(activeDraft.templateId)
                            val unlocked = viewModel.isTemplateUnlocked(tpl, activeDraft)
                            InvitationPreviewScreen(
                                invitation = activeDraft,
                                isUnlockedForEditing = unlocked,
                                isWatermarkFreePro = viewModel.isInvitationWatermarkFree(activeDraft),
                                rsvps = activeRsvps,
                                onSubmitRsvp = { name, attending, count, msg ->
                                    viewModel.submitGuestRsvp(name, attending, count, msg)
                                },
                                onEditClick = {
                                    if (unlocked) {
                                        navController.navigate(ROUTE_STUDIO)
                                    } else {
                                        lockedTemplateNotice = tpl
                                    }
                                },
                                onExportClick = {
                                    if (unlocked) {
                                        exportTargetInvitation = activeDraft
                                    } else {
                                        lockedTemplateNotice = tpl
                                    }
                                },
                                onBack = { navController.popBackStack() }
                            )
                        }
                    }
                }
            }
        }
    }

    // Play-Compliant Pro Template Notice Sheet (Zero Checkout Links / Zero Pricing)
    lockedTemplateNotice?.let { tpl ->
        CompanionProNoticeSheet(
            template = tpl,
            accountEmail = currentAccount.email,
            isRefreshing = isRefreshingAccount,
            onPreviewDemo = {
                lockedTemplateNotice = null
                viewModel.startNewFromTemplate(tpl)
                navController.navigate(ROUTE_PREVIEW)
            },
            onRefreshStatus = { viewModel.refreshCompanionAccountStatus() },
            onDismiss = { lockedTemplateNotice = null }
        )
    }

    // Export Format & AdMob Rewarded Gate / Instant Pro Export Dialog
    exportTargetInvitation?.let { invitation ->
        ExportInvitationDialog(
            isWatermarkFreePro = viewModel.isInvitationWatermarkFree(invitation),
            adStatus = adStatus,
            onRetryAdLoad = { rewardedAdManager.loadRewardedAd() },
            onExportRequested = { format -> triggerExport(invitation, format) },
            onDismiss = { exportTargetInvitation = null }
        )
    }
}
