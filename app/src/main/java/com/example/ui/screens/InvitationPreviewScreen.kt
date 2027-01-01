package com.example.ui.screens

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.Checkroom
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.Explore
import androidx.compose.material.icons.rounded.Favorite
import androidx.compose.material.icons.rounded.Language
import androidx.compose.material.icons.rounded.LocationOn
import androidx.compose.material.icons.rounded.PlayCircle
import androidx.compose.material.icons.rounded.Replay
import androidx.compose.material.icons.rounded.TouchApp
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import com.example.data.GuestRsvp
import com.example.data.WeddingInvitation
import com.example.data.WeddingTemplate
import com.example.export.InvitationExportEngine
import com.example.ui.components.OvidSiOrnamentDivider
import com.example.ui.components.OvidSiOutlinedPillButton
import com.example.ui.components.OvidSiPrimaryPillButton
import com.example.ui.theme.templateDisplayFont
import kotlinx.coroutines.delay
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.sin

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun InvitationPreviewScreen(
    invitation: WeddingInvitation,
    template: WeddingTemplate,
    isUnlockedForEditing: Boolean,
    isWatermarkFreePro: Boolean,
    rsvps: List<GuestRsvp>,
    onSubmitRsvp: (String, Boolean, Int, String) -> Unit,
    onEditClick: () -> Unit,
    onExportClick: () -> Unit,
    onBack: () -> Unit
) {
    val context = LocalContext.current
    val primaryColor = remember(template.primaryHex) {
        runCatching { Color(android.graphics.Color.parseColor(template.primaryHex)) }
            .getOrDefault(Color(0xFF2B1B22))
    }
    val accentColor = remember(template.accentHex) {
        runCatching { Color(android.graphics.Color.parseColor(template.accentHex)) }
            .getOrDefault(Color(0xFFB6894A))
    }
    val surfaceColor = remember(template.surfaceHex) {
        runCatching { Color(android.graphics.Color.parseColor(template.surfaceHex)) }
            .getOrDefault(Color(0xFFFAF8F5))
    }
    val displayFont = remember(template.fontStyle) { templateDisplayFont(template.fontStyle) }
    val (firstName, secondName) = invitation.displayCouplePair()
    val cleanSlug = WeddingInvitation.sanitizeSlug(
        invitation.slug.ifBlank { "$firstName-$secondName" }
    ).ifBlank { "celebration" }

    var isEntranceOpened by remember(invitation.templateId, invitation.openingStyle) {
        mutableStateOf(false)
    }
    var scratchProgress by remember(invitation.id, invitation.templateId) {
        mutableFloatStateOf(0f)
    }
    val isScratchRevealed = scratchProgress >= 0.72f

    var nowMillis by remember { mutableLongStateOf(System.currentTimeMillis()) }
    LaunchedEffect(invitation.weddingDateMillis) {
        while (true) {
            nowMillis = System.currentTimeMillis()
            delay(1000L)
        }
    }

    var guestName by remember { mutableStateOf("") }
    var guestAttending by remember { mutableStateOf(true) }
    var guestCount by remember { mutableStateOf(2) }
    var guestMessage by remember { mutableStateOf("") }

    Scaffold(
        containerColor = surfaceColor,
        topBar = {
            Column {
                TopAppBar(
                    title = {
                        Column {
                            Text(
                                text = template.name,
                                style = MaterialTheme.typography.titleMedium,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                text = "$cleanSlug.ovidsi.com",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                    },
                    navigationIcon = {
                        IconButton(onClick = onBack, modifier = Modifier.testTag("preview_back_button")) {
                            Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Back")
                        }
                    },
                    actions = {
                        IconButton(
                            onClick = { isEntranceOpened = false },
                            modifier = Modifier.testTag("preview_replay_button")
                        ) {
                            Icon(Icons.Rounded.Replay, contentDescription = "Replay Entrance")
                        }
                    },
                    colors = TopAppBarDefaults.topAppBarColors(
                        containerColor = MaterialTheme.colorScheme.surface
                    )
                )
                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            }
        },
        bottomBar = {
            Surface(
                color = MaterialTheme.colorScheme.surface,
                tonalElevation = 1.dp
            ) {
                Column {
                    HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .navigationBarsPadding()
                            .padding(horizontal = 16.dp, vertical = 12.dp)
                    ) {
                        OvidSiOutlinedPillButton(
                            text = if (isUnlockedForEditing) "Customize" else "Pro Status",
                            icon = Icons.Rounded.Edit,
                            onClick = onEditClick,
                            height = 48.dp,
                            modifier = Modifier
                                .weight(1f)
                                .testTag("preview_edit_button")
                        )
                        OvidSiPrimaryPillButton(
                            text = "Deploy & Share",
                            icon = Icons.Rounded.Language,
                            onClick = onExportClick,
                            height = 48.dp,
                            modifier = Modifier
                                .weight(1.2f)
                                .testTag("preview_export_button")
                        )
                    }
                }
            }
        }
    ) { innerPadding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .background(surfaceColor),
            contentAlignment = Alignment.TopCenter
        ) {
            if (template.ambientEffect != "none") {
                AmbientWeddingParticles(
                    effect = template.ambientEffect,
                    accentColor = accentColor,
                    primaryColor = primaryColor,
                    modifier = Modifier.fillMaxSize()
                )
            }

            LazyColumn(
                modifier = Modifier
                    .fillMaxSize()
                    .widthIn(max = 640.dp),
                contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(16.dp)
            ) {
                // Hero Card
                item {
                    Card(
                        shape = MaterialTheme.shapes.large,
                        colors = CardDefaults.cardColors(containerColor = Color.White),
                        border = BorderStroke(1.dp, accentColor.copy(alpha = 0.55f)),
                        elevation = CardDefaults.cardElevation(defaultElevation = 2.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(horizontalAlignment = Alignment.CenterHorizontally) {
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(244.dp)
                            ) {
                                if (!invitation.coverPhotoUri.isNullOrBlank()) {
                                    AsyncImage(
                                        model = invitation.coverPhotoUri,
                                        contentDescription = "Couple portrait",
                                        contentScale = ContentScale.Crop,
                                        modifier = Modifier.fillMaxSize()
                                    )
                                } else {
                                    Image(
                                        painter = painterResource(id = template.artworkRes),
                                        contentDescription = template.name,
                                        contentScale = ContentScale.Crop,
                                        modifier = Modifier.fillMaxSize()
                                    )
                                }
                                Box(
                                    modifier = Modifier
                                        .fillMaxSize()
                                        .background(
                                            Brush.verticalGradient(
                                                colors = listOf(
                                                    primaryColor.copy(alpha = 0.22f),
                                                    Color.Transparent,
                                                    Color.White
                                                )
                                            )
                                        )
                                )
                                Surface(
                                    color = primaryColor.copy(alpha = 0.84f),
                                    shape = RoundedCornerShape(999.dp),
                                    modifier = Modifier
                                        .align(Alignment.TopCenter)
                                        .padding(top = 14.dp)
                                ) {
                                    Text(
                                        text = template.collectionBadge.uppercase(),
                                        style = MaterialTheme.typography.labelSmall.copy(letterSpacing = 1.6.sp),
                                        color = Color(0xFFF6E2BA),
                                        maxLines = 1,
                                        softWrap = false,
                                        modifier = Modifier.padding(horizontal = 14.dp, vertical = 5.dp)
                                    )
                                }
                            }

                            Column(
                                horizontalAlignment = Alignment.CenterHorizontally,
                                modifier = Modifier.padding(horizontal = 24.dp, vertical = 12.dp)
                            ) {
                                Text(
                                    text = invitation.familyBlessing,
                                    style = MaterialTheme.typography.labelMedium,
                                    color = accentColor,
                                    textAlign = TextAlign.Center
                                )
                                Spacer(modifier = Modifier.height(12.dp))
                                Text(
                                    text = firstName,
                                    style = MaterialTheme.typography.displayLarge.copy(
                                        fontSize = if (template.fontStyle == "great_vibes") 44.sp else 34.sp
                                    ),
                                    fontFamily = displayFont,
                                    color = primaryColor,
                                    textAlign = TextAlign.Center,
                                    maxLines = 2,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Text(
                                    text = "&",
                                    style = MaterialTheme.typography.headlineMedium.copy(fontStyle = FontStyle.Italic),
                                    fontFamily = displayFont,
                                    color = accentColor
                                )
                                Text(
                                    text = secondName,
                                    style = MaterialTheme.typography.displayLarge.copy(
                                        fontSize = if (template.fontStyle == "great_vibes") 44.sp else 34.sp
                                    ),
                                    fontFamily = displayFont,
                                    color = primaryColor,
                                    textAlign = TextAlign.Center,
                                    maxLines = 2,
                                    overflow = TextOverflow.Ellipsis
                                )

                                Spacer(modifier = Modifier.height(14.dp))
                                OvidSiOrnamentDivider(
                                    color = accentColor.copy(alpha = 0.65f),
                                    modifier = Modifier.padding(horizontal = 28.dp)
                                )
                                Spacer(modifier = Modifier.height(14.dp))

                                Surface(
                                    color = primaryColor,
                                    shape = RoundedCornerShape(999.dp)
                                ) {
                                    Text(
                                        text = invitation.weddingDateLabel,
                                        style = MaterialTheme.typography.labelLarge,
                                        color = Color(0xFFFFFDF9),
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                        modifier = Modifier.padding(horizontal = 20.dp, vertical = 8.dp)
                                    )
                                }

                                Spacer(modifier = Modifier.height(10.dp))

                                Text(
                                    text = invitation.primaryVenueName,
                                    style = MaterialTheme.typography.titleMedium,
                                    color = Color(0xFF23191D),
                                    textAlign = TextAlign.Center
                                )

                                Spacer(modifier = Modifier.height(8.dp))

                                Text(
                                    text = invitation.welcomeMessage,
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = Color(0xFF5D5256),
                                    textAlign = TextAlign.Center
                                )

                                Spacer(modifier = Modifier.height(16.dp))

                                FilledTonalButton(
                                    onClick = {
                                        InvitationExportEngine.openVenueInMaps(
                                            context,
                                            invitation.primaryVenueMapQuery.ifBlank { invitation.primaryVenueName }
                                        )
                                    },
                                    shape = RoundedCornerShape(999.dp),
                                    modifier = Modifier.testTag("preview_open_maps_button")
                                ) {
                                    Icon(Icons.Rounded.LocationOn, contentDescription = null, modifier = Modifier.size(17.dp))
                                    Spacer(modifier = Modifier.width(6.dp))
                                    Text("Venue Directions", maxLines = 1, softWrap = false)
                                }
                                Spacer(modifier = Modifier.height(8.dp))
                            }
                        }
                    }
                }

                // Live Countdown Timer
                if (invitation.showCountdown) {
                    item {
                        val remaining = (invitation.weddingDateMillis - nowMillis).coerceAtLeast(0L)
                        val days = remaining / 86_400_000L
                        val hours = (remaining % 86_400_000L) / 3_600_000L
                        val mins = (remaining % 3_600_000L) / 60_000L
                        val secs = (remaining % 60_000L) / 1_000L

                        Row(
                            horizontalArrangement = Arrangement.spacedBy(10.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            CountdownTile("$days", "Days", primaryColor, accentColor, Modifier.weight(1f))
                            CountdownTile("$hours", "Hours", primaryColor, accentColor, Modifier.weight(1f))
                            CountdownTile("$mins", "Mins", primaryColor, accentColor, Modifier.weight(1f))
                            CountdownTile("$secs", "Secs", primaryColor, accentColor, Modifier.weight(1f))
                        }
                    }
                }

                // Tactile Gold Foil Scratch-to-Reveal Card
                if (invitation.showScratchDate) {
                    item {
                        Surface(
                            shape = MaterialTheme.shapes.medium,
                            border = BorderStroke(1.2.dp, accentColor),
                            color = if (isScratchRevealed) Color.White else accentColor,
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(MaterialTheme.shapes.medium)
                                .pointerInput(Unit) {
                                    detectHorizontalDragGestures { _, dragAmount ->
                                        scratchProgress = (scratchProgress + abs(dragAmount) / 340f).coerceIn(0f, 1f)
                                    }
                                }
                                .clickable {
                                    scratchProgress = if (isScratchRevealed) 0f else 1f
                                }
                                .testTag("preview_scratch_card")
                        ) {
                            AnimatedContent(
                                targetState = isScratchRevealed,
                                label = "scratch_reveal_anim"
                            ) { revealed ->
                                if (!revealed) {
                                    Box(
                                        contentAlignment = Alignment.Center,
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .background(
                                                Brush.linearGradient(
                                                    listOf(accentColor, Color(0xFFE7C77D), accentColor)
                                                )
                                            )
                                            .padding(vertical = 22.dp, horizontal = 18.dp)
                                    ) {
                                        Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                            Icon(
                                                imageVector = Icons.Rounded.TouchApp,
                                                contentDescription = null,
                                                tint = Color(0xFFFFFDF9),
                                                modifier = Modifier.size(26.dp)
                                            )
                                            Spacer(modifier = Modifier.height(6.dp))
                                            Text(
                                                text = "Scratch or Tap Gold Foil to Reveal Date",
                                                style = MaterialTheme.typography.titleSmall,
                                                color = Color(0xFFFFFDF9),
                                                textAlign = TextAlign.Center
                                            )
                                        }
                                    }
                                } else {
                                    Column(
                                        horizontalAlignment = Alignment.CenterHorizontally,
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .padding(vertical = 20.dp, horizontal = 18.dp)
                                    ) {
                                        Text(
                                            text = "SAVE THE DATE",
                                            style = MaterialTheme.typography.labelSmall.copy(letterSpacing = 1.6.sp),
                                            color = accentColor
                                        )
                                        Spacer(modifier = Modifier.height(4.dp))
                                        Text(
                                            text = invitation.weddingDateLabel,
                                            style = MaterialTheme.typography.headlineSmall,
                                            fontFamily = displayFont,
                                            color = primaryColor
                                        )
                                        Text(
                                            text = invitation.primaryVenueName,
                                            style = MaterialTheme.typography.bodySmall,
                                            color = Color(0xFF5D5256),
                                            textAlign = TextAlign.Center
                                        )
                                    }
                                }
                            }
                        }
                    }
                }

                // Celebration Schedule
                if (invitation.events.isNotEmpty()) {
                    item {
                        Text(
                            text = "Celebration Schedule",
                            style = MaterialTheme.typography.headlineSmall,
                            fontFamily = displayFont,
                            color = primaryColor,
                            textAlign = TextAlign.Center,
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                    items(invitation.events) { ev ->
                        Card(
                            shape = MaterialTheme.shapes.medium,
                            colors = CardDefaults.cardColors(containerColor = Color.White),
                            border = BorderStroke(1.dp, accentColor.copy(alpha = 0.4f)),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(modifier = Modifier.padding(18.dp)) {
                                Text(
                                    text = ev.title,
                                    style = MaterialTheme.typography.headlineSmall,
                                    fontFamily = displayFont,
                                    color = primaryColor
                                )
                                Spacer(modifier = Modifier.height(4.dp))
                                Text(
                                    text = "${ev.dateLabel} • ${ev.timeLabel}",
                                    style = MaterialTheme.typography.labelLarge,
                                    color = accentColor
                                )
                                Spacer(modifier = Modifier.height(4.dp))
                                Text(
                                    text = ev.venue,
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = Color(0xFF3E3236)
                                )
                                if (ev.dressCode.isNotBlank()) {
                                    Text(
                                        text = "Dress Code: ${ev.dressCode}",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = Color(0xFF6B5F63)
                                    )
                                }
                                Spacer(modifier = Modifier.height(10.dp))
                                OutlinedButton(
                                    onClick = {
                                        InvitationExportEngine.openVenueInMaps(
                                            context,
                                            ev.mapQuery.ifBlank { ev.venue }
                                        )
                                    },
                                    shape = RoundedCornerShape(999.dp),
                                    contentPadding = PaddingValues(horizontal = 14.dp, vertical = 0.dp),
                                    modifier = Modifier.height(40.dp)
                                ) {
                                    Icon(Icons.Rounded.LocationOn, contentDescription = null, modifier = Modifier.size(16.dp))
                                    Spacer(modifier = Modifier.width(6.dp))
                                    Text("Directions", maxLines = 1, softWrap = false)
                                }
                            }
                        }
                    }
                }

                if (invitation.wardrobeGuide.isNotBlank()) {
                    item {
                        ConciergeInfoCard(
                            icon = Icons.Rounded.Checkroom,
                            title = "Wardrobe Guide",
                            body = invitation.wardrobeGuide,
                            primaryColor = primaryColor,
                            accentColor = accentColor,
                            displayFont = displayFont
                        )
                    }
                }

                if (invitation.nearbyPlaces.isNotBlank()) {
                    item {
                        ConciergeInfoCard(
                            icon = Icons.Rounded.Explore,
                            title = "Explore Nearby Places",
                            body = invitation.nearbyPlaces,
                            primaryColor = primaryColor,
                            accentColor = accentColor,
                            displayFont = displayFont
                        )
                    }
                }

                if (invitation.videoLink.isNotBlank()) {
                    item {
                        Card(
                            shape = MaterialTheme.shapes.medium,
                            colors = CardDefaults.cardColors(containerColor = Color.White),
                            border = BorderStroke(1.dp, accentColor.copy(alpha = 0.4f)),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                modifier = Modifier.padding(16.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.PlayCircle,
                                    contentDescription = null,
                                    tint = primaryColor,
                                    modifier = Modifier.size(32.dp)
                                )
                                Spacer(modifier = Modifier.width(12.dp))
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = "Wedding Film & Live",
                                        style = MaterialTheme.typography.titleSmall,
                                        color = primaryColor,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Text(
                                        text = "Watch our story or join live",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = Color(0xFF5D5256),
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }
                                Spacer(modifier = Modifier.width(8.dp))
                                Button(
                                    onClick = {
                                        InvitationExportEngine.openExternalUrl(context, invitation.videoLink)
                                    },
                                    shape = RoundedCornerShape(999.dp),
                                    colors = ButtonDefaults.buttonColors(containerColor = primaryColor),
                                    contentPadding = PaddingValues(horizontal = 16.dp, vertical = 0.dp),
                                    modifier = Modifier.height(40.dp)
                                ) {
                                    Text("Watch", maxLines = 1, softWrap = false)
                                }
                            }
                        }
                    }
                }

                // RSVP & Blessings Wall
                if (invitation.showRsvpSection) {
                    item {
                        Card(
                            shape = MaterialTheme.shapes.large,
                            colors = CardDefaults.cardColors(containerColor = Color.White),
                            border = BorderStroke(1.dp, accentColor.copy(alpha = 0.45f)),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(
                                verticalArrangement = Arrangement.spacedBy(12.dp),
                                modifier = Modifier.padding(18.dp)
                            ) {
                                Text(
                                    text = "RSVP & Blessings",
                                    style = MaterialTheme.typography.headlineSmall,
                                    fontFamily = displayFont,
                                    color = primaryColor
                                )
                                OutlinedTextField(
                                    value = guestName,
                                    onValueChange = { guestName = it },
                                    label = { Text("Guest Name") },
                                    singleLine = true,
                                    shape = MaterialTheme.shapes.small,
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .testTag("rsvp_name_input")
                                )
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    FilterChip(
                                        selected = guestAttending,
                                        onClick = { guestAttending = true },
                                        shape = RoundedCornerShape(999.dp),
                                        label = { Text("Attending", maxLines = 1, softWrap = false) }
                                    )
                                    FilterChip(
                                        selected = !guestAttending,
                                        onClick = { guestAttending = false },
                                        shape = RoundedCornerShape(999.dp),
                                        label = { Text("Wishes Only", maxLines = 1, softWrap = false) }
                                    )
                                }
                                OutlinedTextField(
                                    value = guestMessage,
                                    onValueChange = { guestMessage = it },
                                    label = { Text("Blessing Message") },
                                    minLines = 2,
                                    shape = MaterialTheme.shapes.small,
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .testTag("rsvp_message_input")
                                )
                                Button(
                                    onClick = {
                                        if (guestName.isNotBlank()) {
                                            onSubmitRsvp(
                                                guestName.trim(),
                                                guestAttending,
                                                guestCount,
                                                guestMessage.trim()
                                            )
                                            guestName = ""
                                            guestMessage = ""
                                        }
                                    },
                                    shape = RoundedCornerShape(999.dp),
                                    colors = ButtonDefaults.buttonColors(containerColor = primaryColor),
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .height(48.dp)
                                        .testTag("rsvp_submit_button")
                                ) {
                                    Icon(Icons.Rounded.Favorite, contentDescription = null, modifier = Modifier.size(16.dp))
                                    Spacer(modifier = Modifier.width(8.dp))
                                    Text("Send RSVP & Blessing", maxLines = 1, softWrap = false)
                                }

                                if (rsvps.isNotEmpty()) {
                                    HorizontalDivider(color = accentColor.copy(alpha = 0.25f))
                                    Text(
                                        text = "Recorded Blessings (${rsvps.size})",
                                        style = MaterialTheme.typography.labelLarge,
                                        color = primaryColor
                                    )
                                    rsvps.forEach { item ->
                                        Surface(
                                            color = surfaceColor,
                                            shape = MaterialTheme.shapes.small,
                                            modifier = Modifier.fillMaxWidth()
                                        ) {
                                            Column(modifier = Modifier.padding(12.dp)) {
                                                Text(
                                                    text = "${item.guestName} • ${if (item.attending) "Attending" else "Wishes"}",
                                                    style = MaterialTheme.typography.titleSmall,
                                                    color = primaryColor,
                                                    maxLines = 1,
                                                    overflow = TextOverflow.Ellipsis
                                                )
                                                if (item.message.isNotBlank()) {
                                                    Text(
                                                        text = item.message,
                                                        style = MaterialTheme.typography.bodySmall,
                                                        color = Color(0xFF5D5256)
                                                    )
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }

                item {
                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(vertical = 6.dp)
                    ) {
                        Text(
                            text = if (isWatermarkFreePro) {
                                "With Love • $firstName & $secondName"
                            } else {
                                "Crafted with OvidSi • $cleanSlug.ovidsi.com"
                            },
                            style = MaterialTheme.typography.labelSmall,
                            color = primaryColor.copy(alpha = 0.72f),
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }
            }

            EntranceRevealOverlay(
                isOpened = isEntranceOpened,
                openingStyle = invitation.openingStyle,
                primaryColor = primaryColor,
                accentColor = accentColor,
                displayFont = displayFont,
                monogram = "${firstName.take(1).uppercase()} & ${secondName.take(1).uppercase()}",
                coupleSubtitle = "$firstName & $secondName",
                onOpen = { isEntranceOpened = true }
            )
        }
    }
}

@Composable
private fun AmbientWeddingParticles(
    effect: String,
    accentColor: Color,
    primaryColor: Color,
    modifier: Modifier = Modifier
) {
    val infiniteTransition = rememberInfiniteTransition(label = "ambient_particles")
    val phase by infiniteTransition.animateFloat(
        initialValue = 0f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 10500, easing = LinearEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "particle_phase"
    )

    Canvas(modifier = modifier) {
        val count = 16
        for (i in 0 until count) {
            val seed = (i * 0.173f) % 1f
            val xFraction = ((seed * 1.37f) + sin((phase + seed) * 2f * PI.toFloat()) * 0.04f).coerceIn(0.03f, 0.97f)
            val yFraction = when (effect) {
                "gold_dust" -> (1f - ((phase + seed) % 1f))
                "starlight" -> ((seed * 1.91f) % 1f)
                else -> (phase + seed) % 1f
            }
            val cx = size.width * xFraction
            val cy = size.height * yFraction
            val radius = (3.5.dp.toPx() + (i % 4) * 1.8.dp.toPx())

            when (effect) {
                "starlight" -> {
                    val twinkle = (0.22f + 0.52f * abs(sin((phase * 2f + seed) * PI.toFloat())))
                    drawCircle(
                        color = accentColor.copy(alpha = twinkle),
                        radius = radius * 0.72f,
                        center = Offset(cx, cy)
                    )
                }
                "gold_dust" -> {
                    drawCircle(
                        color = accentColor.copy(alpha = 0.24f),
                        radius = radius * 0.82f,
                        center = Offset(cx, cy)
                    )
                }
                else -> {
                    drawOval(
                        color = primaryColor.copy(alpha = 0.11f),
                        topLeft = Offset(cx - radius, cy - radius * 0.6f),
                        size = Size(radius * 2f, radius * 1.2f)
                    )
                }
            }
        }
    }
}

@Composable
private fun ConciergeInfoCard(
    icon: ImageVector,
    title: String,
    body: String,
    primaryColor: Color,
    accentColor: Color,
    displayFont: FontFamily
) {
    Card(
        shape = MaterialTheme.shapes.medium,
        colors = CardDefaults.cardColors(containerColor = Color.White),
        border = BorderStroke(1.dp, accentColor.copy(alpha = 0.4f)),
        modifier = Modifier.fillMaxWidth()
    ) {
        Row(
            verticalAlignment = Alignment.Top,
            modifier = Modifier.padding(16.dp)
        ) {
            Surface(
                color = primaryColor.copy(alpha = 0.09f),
                shape = CircleShape,
                modifier = Modifier.size(40.dp)
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Icon(
                        imageVector = icon,
                        contentDescription = null,
                        tint = primaryColor,
                        modifier = Modifier.size(19.dp)
                    )
                }
            }
            Spacer(modifier = Modifier.width(12.dp))
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = title,
                    style = MaterialTheme.typography.titleMedium,
                    fontFamily = displayFont,
                    color = primaryColor,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = body,
                    style = MaterialTheme.typography.bodyMedium,
                    color = Color(0xFF5D5256)
                )
            }
        }
    }
}

@Composable
private fun CountdownTile(
    value: String,
    label: String,
    primaryColor: Color,
    accentColor: Color,
    modifier: Modifier = Modifier
) {
    Surface(
        color = Color.White,
        shape = MaterialTheme.shapes.medium,
        border = BorderStroke(1.dp, accentColor.copy(alpha = 0.45f)),
        modifier = modifier
    ) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            modifier = Modifier.padding(vertical = 12.dp, horizontal = 4.dp)
        ) {
            Text(
                text = value,
                style = MaterialTheme.typography.headlineSmall.copy(fontWeight = FontWeight.Bold),
                color = primaryColor,
                maxLines = 1
            )
            Text(
                text = label,
                style = MaterialTheme.typography.labelSmall,
                color = Color(0xFF6B5F63),
                maxLines = 1,
                softWrap = false
            )
        }
    }
}

@Composable
private fun EntranceRevealOverlay(
    isOpened: Boolean,
    openingStyle: String,
    primaryColor: Color,
    accentColor: Color,
    displayFont: FontFamily,
    monogram: String,
    coupleSubtitle: String,
    onOpen: () -> Unit
) {
    val openProgress by animateFloatAsState(
        targetValue = if (isOpened) 1f else 0f,
        animationSpec = spring(
            dampingRatio = Spring.DampingRatioNoBouncy,
            stiffness = Spring.StiffnessVeryLow
        ),
        label = "entrance_open_progress"
    )

    if (openProgress >= 0.99f) return

    val overlayAlpha = (1f - openProgress * 1.25f).coerceIn(0f, 1f)
    val sealScale = (1f - openProgress * 0.45f).coerceIn(0.45f, 1f)
    val ctaLabel = when (openingStyle) {
        "envelope" -> "Tap Wax Seal"
        "curtain" -> "Tap Velvet Curtain"
        "arch" -> "Tap Temple Arch"
        else -> "Tap Royal Doors"
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .alpha(overlayAlpha)
            .clickable(enabled = !isOpened, onClick = onOpen)
            .testTag("preview_entrance_overlay")
    ) {
        if (openingStyle == "arch") {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .graphicsLayer {
                        translationY = -openProgress * size.height * 1.05f
                    }
                    .background(
                        Brush.verticalGradient(listOf(primaryColor, Color(0xFF180A10)))
                    )
            )
        } else {
            Row(modifier = Modifier.fillMaxSize()) {
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxHeight()
                        .graphicsLayer {
                            translationX = -openProgress * size.width * 1.1f
                        }
                        .background(
                            Brush.verticalGradient(listOf(primaryColor, Color(0xFF180A10)))
                        )
                )
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxHeight()
                        .graphicsLayer {
                            translationX = openProgress * size.width * 1.1f
                        }
                        .background(
                            Brush.verticalGradient(listOf(primaryColor, Color(0xFF180A10)))
                        )
                )
            }
        }

        Surface(
            shape = CircleShape,
            color = accentColor,
            border = BorderStroke(2.5.dp, Color(0xFFFFF8E8)),
            shadowElevation = 12.dp,
            modifier = Modifier
                .align(Alignment.Center)
                .size(156.dp)
                .graphicsLayer {
                    scaleX = sealScale
                    scaleY = sealScale
                }
        ) {
            Column(
                verticalArrangement = Arrangement.Center,
                horizontalAlignment = Alignment.CenterHorizontally,
                modifier = Modifier.padding(16.dp)
            ) {
                Icon(
                    imageVector = Icons.Rounded.AutoAwesome,
                    contentDescription = null,
                    tint = Color(0xFFFFF8E8),
                    modifier = Modifier.size(17.dp)
                )
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = monogram,
                    style = MaterialTheme.typography.headlineMedium,
                    fontFamily = displayFont,
                    color = primaryColor,
                    maxLines = 1
                )
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = ctaLabel,
                    style = MaterialTheme.typography.labelSmall,
                    color = Color(0xFFFFF8E8),
                    textAlign = TextAlign.Center,
                    maxLines = 1
                )
            }
        }

        Text(
            text = coupleSubtitle,
            style = MaterialTheme.typography.titleMedium,
            fontFamily = displayFont,
            color = Color(0xFFF6E2BA),
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .padding(horizontal = 24.dp, vertical = 40.dp)
        )
    }
}
