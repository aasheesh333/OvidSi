package com.example

import android.app.Activity
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.animation.AnimatedContentTransitionScope
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.AdminPanelSettings
import androidx.compose.material.icons.outlined.AutoAwesome
import androidx.compose.material.icons.outlined.CollectionsBookmark
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material.icons.rounded.AdminPanelSettings
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.CollectionsBookmark
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.NavigationRail
import androidx.compose.material3.NavigationRailItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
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
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextOverflow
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
import com.example.data.UserAccount
import com.example.data.WeddingInvitation
import com.example.data.WeddingTemplate
import com.example.export.ExportFormat
import com.example.export.InvitationExportEngine
import com.example.ui.components.CompanionProNoticeSheet
import com.example.ui.components.ExportInvitationDialog
import com.example.ui.components.LiveSiteDeployedDialog
import com.example.ui.screens.AccountSyncScreen
import com.example.ui.screens.AdminStudioScreen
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
const val ROUTE_ADMIN = "admin"
const val ROUTE_STUDIO = "studio"
const val ROUTE_PREVIEW = "preview"

private data class TopLevelDestination(
    val route: String,
    val labelRes: Int,
    val selectedIcon: ImageVector,
    val unselectedIcon: ImageVector
)

private val BASE_TOP_LEVEL_DESTINATIONS = listOf(
    TopLevelDestination(ROUTE_GALLERY, R.string.nav_gallery, Icons.Rounded.AutoAwesome, Icons.Outlined.AutoAwesome),
    TopLevelDestination(ROUTE_PROJECTS, R.string.nav_projects, Icons.Rounded.CollectionsBookmark, Icons.Outlined.CollectionsBookmark),
    TopLevelDestination(ROUTE_ACCOUNT, R.string.nav_account, Icons.Rounded.Person, Icons.Outlined.Person)
)

private val ADMIN_DESTINATION = TopLevelDestination(
    ROUTE_ADMIN,
    R.string.nav_admin,
    Icons.Rounded.AdminPanelSettings,
    Icons.Outlined.AdminPanelSettings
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
    val allTemplates by viewModel.allTemplates.collectAsStateWithLifecycle()
    val dynamicTemplates by viewModel.dynamicTemplates.collectAsStateWithLifecycle()
    val invitationsState by viewModel.invitationsState.collectAsStateWithLifecycle()
    val publishedSitesState by viewModel.publishedSitesState.collectAsStateWithLifecycle()
    val activeDraft by viewModel.activeDraft.collectAsStateWithLifecycle()
    val hasCustomizedProfile by viewModel.hasCustomizedProfile.collectAsStateWithLifecycle()
    val activeRsvpsState by viewModel.activeRsvpsState.collectAsStateWithLifecycle()
    val slugCheckState by viewModel.slugCheckState.collectAsStateWithLifecycle()
    val isSaving by viewModel.isSaving.collectAsStateWithLifecycle()
    val isDeploying by viewModel.isDeploying.collectAsStateWithLifecycle()
    val isRefreshingAccount by viewModel.isRefreshingAccount.collectAsStateWithLifecycle()
    val latestDeployedSite by viewModel.latestDeployedSite.collectAsStateWithLifecycle()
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

    val destinations = remember(viewModel.isAdminUser) {
        if (viewModel.isAdminUser) BASE_TOP_LEVEL_DESTINATIONS + ADMIN_DESTINATION
        else BASE_TOP_LEVEL_DESTINATIONS
    }
    val topLevelRoutes = remember(destinations) { destinations.map { it.route }.toSet() }

    var lockedTemplateNotice by remember { mutableStateOf<WeddingTemplate?>(null) }
    var exportTargetInvitation by remember { mutableStateOf<WeddingInvitation?>(null) }

    val navController = rememberNavController()
    val backStackEntry by navController.currentBackStackEntryAsState()
    val currentRoute = backStackEntry?.destination?.route ?: ROUTE_GALLERY
    val isTopLevel = currentRoute in topLevelRoutes

    fun triggerExportOrDeploy(invitation: WeddingInvitation, format: ExportFormat) {
        val isWatermarkFreePro = viewModel.isInvitationWatermarkFree(invitation)
        val template = viewModel.templateById(invitation.templateId)
        val isUnlocked = viewModel.isTemplateUnlocked(template, invitation)

        if (!isUnlocked) {
            exportTargetInvitation = null
            lockedTemplateNotice = template
            return
        }

        val executeAction: () -> Unit = {
            if (format == ExportFormat.DEPLOY_SUBDOMAIN) {
                viewModel.deployActiveToSubdomain(invitation)
            } else {
                InvitationExportEngine.exportAndShare(
                    context = context,
                    invitation = invitation,
                    template = template,
                    format = format,
                    isWatermarkFreePro = isWatermarkFreePro
                ).onSuccess { fileName ->
                    viewModel.postMessage("Ready to share: $fileName")
                }.onFailure { err ->
                    viewModel.postMessage(err.localizedMessage ?: "Export failed. Please try again.")
                }
            }
        }

        if (isWatermarkFreePro) {
            exportTargetInvitation = null
            executeAction()
        } else {
            val activity = context as? Activity
            if (activity == null) {
                viewModel.postMessage("Unable to open rewarded ad from current screen.")
                return
            }
            exportTargetInvitation = null
            rewardedAdManager.showRewardedAd(
                activity = activity,
                onRewardEarned = { executeAction() },
                onDismissedWithoutReward = {
                    viewModel.postMessage("Finish watching the short ad to publish or export your free OvidSi page.")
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
            containerColor = MaterialTheme.colorScheme.background,
            snackbarHost = { SnackbarHost(snackbarHostState) },
            topBar = {
                if (isTopLevel) {
                    Column {
                        TopAppBar(
                            title = {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Surface(
                                        shape = CircleShape,
                                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.secondary.copy(alpha = 0.6f)),
                                        modifier = Modifier.size(30.dp)
                                    ) {
                                        Image(
                                            painter = painterResource(id = R.drawable.img_ovidsi_icon_fg),
                                            contentDescription = "OvidSi",
                                            contentScale = ContentScale.Crop,
                                            modifier = Modifier.fillMaxSize()
                                        )
                                    }
                                    Spacer(modifier = Modifier.width(10.dp))
                                    Text(
                                        text = "OvidSi",
                                        style = MaterialTheme.typography.headlineMedium,
                                        color = MaterialTheme.colorScheme.onBackground,
                                        maxLines = 1
                                    )
                                }
                            },
                            colors = TopAppBarDefaults.topAppBarColors(
                                containerColor = MaterialTheme.colorScheme.background
                            )
                        )
                        HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                    }
                }
            },
            bottomBar = {
                if (isTopLevel && !useNavRail) {
                    Column {
                        HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                        NavigationBar(
                            containerColor = MaterialTheme.colorScheme.surface,
                            tonalElevation = 0.dp
                        ) {
                            destinations.forEach { dest ->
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
                                    label = {
                                        Text(
                                            text = stringResource(dest.labelRes),
                                            style = MaterialTheme.typography.labelSmall,
                                            maxLines = 1,
                                            softWrap = false,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                    },
                                    colors = NavigationBarItemDefaults.colors(
                                        selectedIconColor = MaterialTheme.colorScheme.primary,
                                        selectedTextColor = MaterialTheme.colorScheme.primary,
                                        indicatorColor = MaterialTheme.colorScheme.secondaryContainer,
                                        unselectedIconColor = MaterialTheme.colorScheme.onSurfaceVariant,
                                        unselectedTextColor = MaterialTheme.colorScheme.onSurfaceVariant
                                    ),
                                    modifier = Modifier.testTag("nav_${dest.route}")
                                )
                            }
                        }
                    }
                }
            }
        ) { innerPadding ->
            Row(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(if (isTopLevel) innerPadding else PaddingValues(0.dp))
            ) {
                if (isTopLevel && useNavRail) {
                    NavigationRail(containerColor = MaterialTheme.colorScheme.surface) {
                        destinations.forEach { dest ->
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
                                label = {
                                    Text(
                                        text = stringResource(dest.labelRes),
                                        style = MaterialTheme.typography.labelSmall,
                                        maxLines = 1,
                                        softWrap = false,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                },
                                modifier = Modifier.testTag("nav_rail_${dest.route}")
                            )
                        }
                    }
                }

                Box(modifier = Modifier.weight(1f).fillMaxSize()) {
                    NavHost(
                        navController = navController,
                        startDestination = ROUTE_GALLERY,
                        enterTransition = {
                            fadeIn(animationSpec = tween(220, easing = FastOutSlowInEasing))
                        },
                        exitTransition = {
                            fadeOut(animationSpec = tween(180, easing = FastOutSlowInEasing))
                        }
                    ) {
                        composable(ROUTE_GALLERY) {
                            TemplateGalleryScreen(
                                templates = allTemplates,
                                activeProfile = activeDraft,
                                hasCustomizedProfile = hasCustomizedProfile,
                                account = currentAccount,
                                isTemplateUnlocked = { tpl -> viewModel.isTemplateUnlocked(tpl) },
                                onEditWeddingProfileOnce = {
                                    navController.navigate(ROUTE_STUDIO)
                                },
                                onPreviewTemplate = { tpl ->
                                    viewModel.openTemplateWithPrefill(tpl)
                                    navController.navigate(ROUTE_PREVIEW)
                                },
                                onCustomizeTemplate = { tpl ->
                                    viewModel.openTemplateWithPrefill(tpl)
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
                                publishedSitesState = publishedSitesState,
                                resolveTemplate = { id -> viewModel.templateById(id) },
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
                                    val tpl = viewModel.templateById(inv.templateId)
                                    if (viewModel.isTemplateUnlocked(tpl, inv)) {
                                        exportTargetInvitation = inv
                                    } else {
                                        lockedTemplateNotice = tpl
                                    }
                                },
                                onDelete = { id -> viewModel.deleteInvitation(id) },
                                onCopyLiveUrl = { site ->
                                    InvitationExportEngine.copyToClipboard(context, "OvidSi URL", site.liveUrl)
                                    viewModel.postMessage("Copied ${site.liveUrl}")
                                },
                                onShareLiveUrl = { site ->
                                    InvitationExportEngine.sharePublishedLiveUrl(context, site)
                                }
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

                        if (viewModel.isAdminUser) {
                            composable(ROUTE_ADMIN) {
                                AdminStudioScreen(
                                    dynamicTemplates = dynamicTemplates,
                                    isSaving = isSaving,
                                    onPublishPreset = { preset -> viewModel.publishAdminPreset(preset) },
                                    onPublishAllPresets = { viewModel.publishAllAdminPresets() },
                                    onPublishTemplate = { name, subtitle, culture, tier, artworkKey, pHex, aHex, sHex, opening, ambient, font, onDone ->
                                        viewModel.publishAdminTemplate(
                                            name = name,
                                            subtitle = subtitle,
                                            culture = culture,
                                            tier = tier,
                                            artworkKey = artworkKey,
                                            primaryHex = pHex,
                                            accentHex = aHex,
                                            surfaceHex = sHex,
                                            openingStyle = opening,
                                            ambientEffect = ambient,
                                            fontStyle = font,
                                            onPublished = onDone
                                        )
                                    },
                                    onPreviewTemplate = { tpl ->
                                        viewModel.openTemplateWithPrefill(tpl)
                                        navController.navigate(ROUTE_PREVIEW)
                                    },
                                    onDeleteTemplate = { id -> viewModel.deleteAdminTemplate(id) }
                                )
                            }
                        }

                        composable(
                            route = ROUTE_STUDIO,
                            enterTransition = {
                                slideIntoContainer(
                                    AnimatedContentTransitionScope.SlideDirection.Start,
                                    animationSpec = tween(260, easing = FastOutSlowInEasing)
                                ) + fadeIn(tween(200))
                            },
                            popExitTransition = {
                                slideOutOfContainer(
                                    AnimatedContentTransitionScope.SlideDirection.End,
                                    animationSpec = tween(240, easing = FastOutSlowInEasing)
                                ) + fadeOut(tween(180))
                            }
                        ) {
                            val tpl = viewModel.templateById(activeDraft.templateId)
                            InvitationStudioScreen(
                                draft = activeDraft,
                                template = tpl,
                                slugCheckState = slugCheckState,
                                isSaving = isSaving,
                                onDraftChange = { transform -> viewModel.updateDraft(transform) },
                                onCheckSlug = { raw -> viewModel.checkSlugAvailability(raw) },
                                onAddEvent = { event -> viewModel.addCeremonyEvent(event) },
                                onRemoveEvent = { index -> viewModel.removeCeremonyEvent(index) },
                                onSave = { viewModel.saveActiveDraft() },
                                onPreview = { navController.navigate(ROUTE_PREVIEW) },
                                onExport = {
                                    if (viewModel.isTemplateUnlocked(tpl, activeDraft)) {
                                        exportTargetInvitation = activeDraft
                                    } else {
                                        lockedTemplateNotice = tpl
                                    }
                                },
                                onBack = { navController.popBackStack() }
                            )
                        }

                        composable(
                            route = ROUTE_PREVIEW,
                            enterTransition = {
                                slideIntoContainer(
                                    AnimatedContentTransitionScope.SlideDirection.Up,
                                    animationSpec = tween(280, easing = FastOutSlowInEasing)
                                ) + fadeIn(tween(220))
                            },
                            popExitTransition = {
                                slideOutOfContainer(
                                    AnimatedContentTransitionScope.SlideDirection.Down,
                                    animationSpec = tween(240, easing = FastOutSlowInEasing)
                                ) + fadeOut(tween(180))
                            }
                        ) {
                            val tpl = viewModel.templateById(activeDraft.templateId)
                            val unlocked = viewModel.isTemplateUnlocked(tpl, activeDraft)
                            InvitationPreviewScreen(
                                invitation = activeDraft,
                                template = tpl,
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

    lockedTemplateNotice?.let { tpl ->
        CompanionProNoticeSheet(
            template = tpl,
            accountEmail = currentAccount.email,
            isRefreshing = isRefreshingAccount,
            onPreviewDemo = {
                lockedTemplateNotice = null
                viewModel.openTemplateWithPrefill(tpl)
                navController.navigate(ROUTE_PREVIEW)
            },
            onRefreshStatus = { viewModel.refreshCompanionAccountStatus() },
            onDismiss = { lockedTemplateNotice = null }
        )
    }

    exportTargetInvitation?.let { invitation ->
        ExportInvitationDialog(
            invitation = invitation,
            isWatermarkFreePro = viewModel.isInvitationWatermarkFree(invitation),
            isDeploying = isDeploying,
            adStatus = adStatus,
            onRetryAdLoad = { rewardedAdManager.loadRewardedAd() },
            onExportRequested = { format -> triggerExportOrDeploy(invitation, format) },
            onDismiss = { exportTargetInvitation = null }
        )
    }

    latestDeployedSite?.let { site ->
        LiveSiteDeployedDialog(
            site = site,
            onCopyUrl = {
                InvitationExportEngine.copyToClipboard(context, "OvidSi URL", site.liveUrl)
                viewModel.postMessage("Copied ${site.liveUrl}")
            },
            onShareUrl = {
                InvitationExportEngine.sharePublishedLiveUrl(context, site)
            },
            onDismiss = { viewModel.clearDeployedBanner() }
        )
    }
}
