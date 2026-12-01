package com.example.ui.screens

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.filled.LocationOn
import androidx.compose.material.icons.filled.Replay
import androidx.compose.material.icons.filled.Share
import androidx.compose.material.icons.filled.TouchApp
import androidx.compose.material.icons.filled.WorkspacePremium
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import coil.compose.AsyncImage
import com.example.data.GuestRsvp
import com.example.data.OvidSiTemplateCatalog
import com.example.data.WeddingInvitation
import com.example.export.InvitationExportEngine
import kotlinx.coroutines.delay
import kotlin.math.roundToInt

@Composable
fun InvitationPreviewScreen(
    invitation: WeddingInvitation,
    isUnlockedForEditing: Boolean,
    isWatermarkFreePro: Boolean,
    rsvps: List<GuestRsvp>,
    onSubmitRsvp: (String, Boolean, Int, String) -> Unit,
    onEditClick: () -> Unit,
    onExportClick: () -> Unit,
    onBack: () -> Unit
) {
    val context = LocalContext.current
    val template = remember(invitation.templateId) { OvidSiTemplateCatalog.byId(invitation.templateId) }
    val primaryColor = remember(template.primaryHex) { parseComposeHex(template.primaryHex, Color(0xFF5C1124)) }
    val accentColor = remember(template.accentHex) { parseComposeHex(template.accentHex, Color(0xFFC6922E)) }
    val surfaceColor = remember(template.surfaceHex) { parseComposeHex(template.surfaceHex, Color(0xFFFAF6F0)) }

    var isRevealed by remember { mutableStateOf(false) }
    var isDateScratched by remember { mutableStateOf(false) }
    var nowMillis by remember { mutableLongStateOf(System.currentTimeMillis()) }

    LaunchedEffect(Unit) {
        while (true) {
            nowMillis = System.currentTimeMillis()
            delay(1000L)
        }
    }

    val openProgress by animateFloatAsState(
        targetValue = if (isRevealed) 1f else 0f,
        animationSpec = spring(
            dampingRatio = Spring.DampingRatioLowBouncy,
            stiffness = Spring.StiffnessVeryLow
        ),
        label = "reveal_progress"
    )

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(surfaceColor)
    ) {
        // Main Scrollable Luxury Wedding Invitation Page
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding()
                .navigationBarsPadding()
                .verticalScroll(rememberScrollState())
                .padding(top = 64.dp, bottom = 96.dp, start = 16.dp, end = 16.dp)
                .widthIn(max = 620.dp)
                .align(Alignment.TopCenter)
        ) {
            // Luxury Framed Hero Invitation Card
            Card(
                shape = RoundedCornerShape(28.dp),
                border = BorderStroke(2.dp, accentColor),
                colors = CardDefaults.cardColors(containerColor = Color.White),
                elevation = CardDefaults.cardElevation(defaultElevation = 8.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    // Header Artwork / Couple Cover Photo
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(260.dp)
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
                                        listOf(Color.Transparent, Color.White.copy(alpha = 0.92f))
                                    )
                                )
                        )

                        if (!isUnlockedForEditing) {
                            Surface(
                                color = primaryColor.copy(alpha = 0.9f),
                                shape = RoundedCornerShape(999.dp),
                                modifier = Modifier
                                    .align(Alignment.TopEnd)
                                    .padding(14.dp)
                            ) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp)
                                ) {
                                    Icon(
                                        Icons.Filled.WorkspacePremium,
                                        contentDescription = null,
                                        tint = Color(0xFFF3D58E),
                                        modifier = Modifier.size(14.dp)
                                    )
                                    Spacer(modifier = Modifier.width(5.dp))
                                    Text(
                                        text = "OvidSi Pro Preview",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = Color.White
                                    )
                                }
                            }
                        }
                    }

                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 24.dp, vertical = 12.dp)
                    ) {
                        Text(
                            text = invitation.familyBlessing,
                            style = MaterialTheme.typography.labelMedium,
                            color = accentColor,
                            textAlign = TextAlign.Center
                        )

                        Spacer(modifier = Modifier.height(14.dp))

                        Text(
                            text = invitation.brideName,
                            style = MaterialTheme.typography.displayLarge,
                            color = primaryColor,
                            textAlign = TextAlign.Center
                        )
                        Text(
                            text = "&",
                            style = MaterialTheme.typography.headlineMedium,
                            fontStyle = FontStyle.Italic,
                            color = accentColor
                        )
                        Text(
                            text = invitation.groomName,
                            style = MaterialTheme.typography.displayLarge,
                            color = primaryColor,
                            textAlign = TextAlign.Center
                        )

                        Spacer(modifier = Modifier.height(16.dp))

                        Surface(
                            color = primaryColor,
                            shape = RoundedCornerShape(999.dp)
                        ) {
                            Text(
                                text = invitation.weddingDateLabel,
                                style = MaterialTheme.typography.labelLarge,
                                color = Color(0xFFFFFDF9),
                                modifier = Modifier.padding(horizontal = 20.dp, vertical = 8.dp)
                            )
                        }

                        Spacer(modifier = Modifier.height(10.dp))

                        Text(
                            text = invitation.primaryVenueName,
                            style = MaterialTheme.typography.titleMedium,
                            color = Color(0xFF2B1C20),
                            textAlign = TextAlign.Center
                        )

                        Spacer(modifier = Modifier.height(12.dp))

                        Text(
                            text = invitation.welcomeMessage,
                            style = MaterialTheme.typography.bodyMedium,
                            color = Color(0xFF5D4C51),
                            textAlign = TextAlign.Center
                        )

                        Spacer(modifier = Modifier.height(16.dp))

                        OutlinedButton(
                            onClick = {
                                InvitationExportEngine.openVenueInMaps(
                                    context,
                                    invitation.primaryVenueMapQuery.ifBlank { invitation.primaryVenueName }
                                )
                            },
                            border = BorderStroke(1.dp, accentColor),
                            modifier = Modifier
                                .height(48.dp)
                                .testTag("preview_open_maps_button")
                        ) {
                            Icon(Icons.Filled.LocationOn, contentDescription = null, tint = primaryColor)
                            Spacer(modifier = Modifier.width(6.dp))
                            Text("Venue Directions on Maps", color = primaryColor)
                        }

                        Spacer(modifier = Modifier.height(20.dp))

                        // Live Ticking Wedding Countdown
                        if (invitation.showCountdown) {
                            CountdownTimerRow(
                                targetMillis = invitation.weddingDateMillis,
                                nowMillis = nowMillis,
                                primaryColor = primaryColor,
                                accentColor = accentColor,
                                surfaceColor = surfaceColor
                            )
                            Spacer(modifier = Modifier.height(20.dp))
                        }

                        // Interactive Scratch-to-Reveal Date Card
                        if (invitation.showScratchDate) {
                            Surface(
                                shape = RoundedCornerShape(18.dp),
                                border = BorderStroke(1.5.dp, accentColor),
                                color = if (isDateScratched) surfaceColor else accentColor,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(18.dp))
                                    .clickable { isDateScratched = true }
                                    .testTag("scratch_reveal_date_card")
                            ) {
                                Column(
                                    horizontalAlignment = Alignment.CenterHorizontally,
                                    modifier = Modifier.padding(vertical = 18.dp, horizontal = 16.dp)
                                ) {
                                    if (!isDateScratched) {
                                        Icon(
                                            imageVector = Icons.Filled.TouchApp,
                                            contentDescription = "Scratch to reveal date",
                                            tint = Color.White,
                                            modifier = Modifier.size(28.dp)
                                        )
                                        Spacer(modifier = Modifier.height(6.dp))
                                        Text(
                                            text = "Tap Gold Foil to Reveal Save-the-Date",
                                            style = MaterialTheme.typography.titleSmall,
                                            color = Color.White,
                                            textAlign = TextAlign.Center
                                        )
                                    } else {
                                        Icon(
                                            imageVector = Icons.Filled.AutoAwesome,
                                            contentDescription = null,
                                            tint = accentColor,
                                            modifier = Modifier.size(22.dp)
                                        )
                                        Spacer(modifier = Modifier.height(4.dp))
                                        Text(
                                            text = "SAVE THE DATE",
                                            style = MaterialTheme.typography.labelSmall,
                                            color = accentColor
                                        )
                                        Text(
                                            text = invitation.weddingDateLabel,
                                            style = MaterialTheme.typography.headlineSmall,
                                            color = primaryColor
                                        )
                                    }
                                }
                            }
                            Spacer(modifier = Modifier.height(22.dp))
                        }

                        // Multi-Event Celebration Schedule
                        if (invitation.events.isNotEmpty()) {
                            HorizontalDivider(color = accentColor.copy(alpha = 0.35f))
                            Spacer(modifier = Modifier.height(18.dp))
                            Text(
                                text = "Celebration Schedule",
                                style = MaterialTheme.typography.headlineSmall,
                                color = primaryColor
                            )
                            Spacer(modifier = Modifier.height(12.dp))

                            Column(
                                verticalArrangement = Arrangement.spacedBy(12.dp),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                invitation.events.forEach { ev ->
                                    Surface(
                                        shape = RoundedCornerShape(16.dp),
                                        color = surfaceColor,
                                        border = BorderStroke(1.dp, accentColor.copy(alpha = 0.45f)),
                                        modifier = Modifier.fillMaxWidth()
                                    ) {
                                        Column(modifier = Modifier.padding(14.dp)) {
                                            Text(
                                                text = ev.title,
                                                style = MaterialTheme.typography.headlineSmall,
                                                color = primaryColor
                                            )
                                            Spacer(modifier = Modifier.height(4.dp))
                                            Text(
                                                text = "${ev.dateLabel}  •  ${ev.timeLabel}",
                                                style = MaterialTheme.typography.labelMedium,
                                                color = accentColor
                                            )
                                            Text(
                                                text = ev.venue,
                                                style = MaterialTheme.typography.bodyMedium,
                                                color = Color(0xFF3E2D32)
                                            )
                                            if (ev.dressCode.isNotBlank()) {
                                                Text(
                                                    text = "Attire: ${ev.dressCode}",
                                                    style = MaterialTheme.typography.bodySmall,
                                                    color = Color(0xFF6B585E)
                                                )
                                            }
                                            Spacer(modifier = Modifier.height(8.dp))
                                            OutlinedButton(
                                                onClick = {
                                                    InvitationExportEngine.openVenueInMaps(
                                                        context,
                                                        ev.mapQuery.ifBlank { ev.venue }
                                                    )
                                                },
                                                modifier = Modifier.height(40.dp)
                                            ) {
                                                Icon(Icons.Filled.LocationOn, contentDescription = null, modifier = Modifier.size(16.dp), tint = primaryColor)
                                                Spacer(modifier = Modifier.width(6.dp))
                                                Text("Directions", color = primaryColor)
                                            }
                                        }
                                    }
                                }
                            }
                            Spacer(modifier = Modifier.height(22.dp))
                        }

                        // Guest RSVP & Blessings Section
                        if (invitation.showRsvpSection) {
                            HorizontalDivider(color = accentColor.copy(alpha = 0.35f))
                            Spacer(modifier = Modifier.height(18.dp))
                            GuestRsvpBlock(
                                primaryColor = primaryColor,
                                accentColor = accentColor,
                                surfaceColor = surfaceColor,
                                isSavedInvitation = invitation.id.isNotBlank(),
                                rsvps = rsvps,
                                onSubmitRsvp = onSubmitRsvp
                            )
                        }

                        Spacer(modifier = Modifier.height(20.dp))

                        // Subtle OvidSi signature on Free tier; clean watermark-free Pro finish when unlocked
                        Text(
                            text = if (isWatermarkFreePro) {
                                "With Love • ${invitation.brideName} & ${invitation.groomName}"
                            } else {
                                "Crafted with OvidSi — Wedding Invitation Pages Maker"
                            },
                            style = MaterialTheme.typography.labelSmall,
                            color = Color(0xFF7B696E),
                            textAlign = TextAlign.Center
                        )
                        Spacer(modifier = Modifier.height(14.dp))
                    }
                }
            }
        }

        // Theatrical Animated Opening Overlay (Royal Doors / Wax Envelope / Curtain)
        if (openProgress < 0.99f) {
            BoxWithConstraints(
                modifier = Modifier
                    .fillMaxSize()
                    .clickable(enabled = !isRevealed) { isRevealed = true }
                    .testTag("invitation_reveal_overlay")
            ) {
                val halfWidthPx = constraints.maxWidth / 2f
                val slideOffset = (halfWidthPx * openProgress * 1.08f).roundToInt()

                // Left Door / Curtain Panel
                Box(
                    modifier = Modifier
                        .fillMaxHeight()
                        .fillMaxWidth(0.5f)
                        .align(Alignment.CenterStart)
                        .offset { IntOffset(-slideOffset, 0) }
                        .background(
                            Brush.verticalGradient(
                                listOf(primaryColor, Color(0xFF28050F))
                            )
                        )
                        .padding(end = 2.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .fillMaxHeight()
                            .width(3.dp)
                            .align(Alignment.CenterEnd)
                            .background(accentColor)
                    )
                }

                // Right Door / Curtain Panel
                Box(
                    modifier = Modifier
                        .fillMaxHeight()
                        .fillMaxWidth(0.5f)
                        .align(Alignment.CenterEnd)
                        .offset { IntOffset(slideOffset, 0) }
                        .background(
                            Brush.verticalGradient(
                                listOf(primaryColor, Color(0xFF28050F))
                            )
                        )
                        .padding(start = 2.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .fillMaxHeight()
                            .width(3.dp)
                            .align(Alignment.CenterStart)
                            .background(accentColor)
                    )
                }

                // Center Wax Seal / Royal Monogram Emblem
                AnimatedVisibility(
                    visible = !isRevealed,
                    enter = fadeIn(),
                    exit = fadeOut(),
                    modifier = Modifier.align(Alignment.Center)
                ) {
                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        Surface(
                            shape = CircleShape,
                            color = accentColor,
                            border = BorderStroke(3.dp, Color(0xFFFFF4D4)),
                            shadowElevation = 14.dp,
                            modifier = Modifier.size(144.dp)
                        ) {
                            Column(
                                verticalArrangement = Arrangement.Center,
                                horizontalAlignment = Alignment.CenterHorizontally,
                                modifier = Modifier.padding(12.dp)
                            ) {
                                Text(
                                    text = "${invitation.brideName.take(1).uppercase()} & ${invitation.groomName.take(1).uppercase()}",
                                    style = MaterialTheme.typography.headlineLarge,
                                    color = primaryColor
                                )
                                Spacer(modifier = Modifier.height(4.dp))
                                Text(
                                    text = when (invitation.openingStyle) {
                                        "envelope" -> "WAX SEAL"
                                        "curtain" -> "CURTAIN"
                                        else -> "ROYAL DOORS"
                                    },
                                    style = MaterialTheme.typography.labelSmall,
                                    color = primaryColor.copy(alpha = 0.85f)
                                )
                            }
                        }

                        Spacer(modifier = Modifier.height(18.dp))

                        Surface(
                            color = Color.Black.copy(alpha = 0.45f),
                            shape = RoundedCornerShape(999.dp)
                        ) {
                            Text(
                                text = when (invitation.openingStyle) {
                                    "envelope" -> "Tap Wax Seal to Open Invitation"
                                    "curtain" -> "Tap to Part Velvet Curtains"
                                    else -> "Tap Royal Doors to Enter"
                                },
                                style = MaterialTheme.typography.labelLarge,
                                color = Color(0xFFFFF5DC),
                                modifier = Modifier.padding(horizontal = 18.dp, vertical = 10.dp)
                            )
                        }
                    }
                }
            }
        }

        // Top Floating Controls
        Row(
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
            modifier = Modifier
                .fillMaxWidth()
                .statusBarsPadding()
                .padding(horizontal = 12.dp, vertical = 10.dp)
                .align(Alignment.TopCenter)
        ) {
            Surface(
                shape = CircleShape,
                color = MaterialTheme.colorScheme.surface.copy(alpha = 0.92f),
                shadowElevation = 4.dp
            ) {
                IconButton(
                    onClick = onBack,
                    modifier = Modifier.testTag("preview_back_button")
                ) {
                    Icon(
                        imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                        contentDescription = "Back"
                    )
                }
            }

            if (isRevealed) {
                Surface(
                    shape = RoundedCornerShape(999.dp),
                    color = MaterialTheme.colorScheme.surface.copy(alpha = 0.92f),
                    shadowElevation = 4.dp,
                    modifier = Modifier.clickable { isRevealed = false }
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp)
                    ) {
                        Icon(Icons.Filled.Replay, contentDescription = "Replay reveal", modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("Replay Reveal", style = MaterialTheme.typography.labelMedium)
                    }
                }
            }
        }

        // Bottom Floating Bar (Edit / Export)
        Surface(
            tonalElevation = 8.dp,
            shadowElevation = 10.dp,
            color = MaterialTheme.colorScheme.surface,
            modifier = Modifier
                .fillMaxWidth()
                .align(Alignment.BottomCenter)
        ) {
            Row(
                horizontalArrangement = Arrangement.spacedBy(10.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .navigationBarsPadding()
                    .padding(horizontal = 16.dp, vertical = 12.dp)
            ) {
                OutlinedButton(
                    onClick = onEditClick,
                    modifier = Modifier
                        .weight(1f)
                        .height(48.dp)
                        .testTag("preview_edit_button")
                ) {
                    Icon(
                        imageVector = if (isUnlockedForEditing) Icons.Filled.Edit else Icons.Filled.WorkspacePremium,
                        contentDescription = null,
                        modifier = Modifier.size(18.dp)
                    )
                    Spacer(modifier = Modifier.width(6.dp))
                    Text(if (isUnlockedForEditing) "Customize" else "Pro Info")
                }

                Button(
                    onClick = onExportClick,
                    colors = ButtonDefaults.buttonColors(containerColor = primaryColor),
                    modifier = Modifier
                        .weight(1.25f)
                        .height(48.dp)
                        .testTag("preview_export_button")
                ) {
                    Icon(Icons.Filled.Share, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(modifier = Modifier.width(6.dp))
                    Text(if (isUnlockedForEditing) "Export & Share" else "Pro Status")
                }
            }
        }
    }
}

@Composable
private fun CountdownTimerRow(
    targetMillis: Long,
    nowMillis: Long,
    primaryColor: Color,
    accentColor: Color,
    surfaceColor: Color
) {
    val diff = (targetMillis - nowMillis).coerceAtLeast(0L)
    val days = diff / 86_400_000L
    val hours = (diff % 86_400_000L) / 3_600_000L
    val minutes = (diff % 3_600_000L) / 60_000L
    val seconds = (diff % 60_000L) / 1000L

    Row(
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        modifier = Modifier.fillMaxWidth()
    ) {
        listOf(
            days to "Days",
            hours to "Hours",
            minutes to "Mins",
            seconds to "Secs"
        ).forEach { (value, label) ->
            Surface(
                shape = RoundedCornerShape(14.dp),
                color = surfaceColor,
                border = BorderStroke(1.dp, accentColor.copy(alpha = 0.5f)),
                modifier = Modifier.weight(1f)
            ) {
                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    modifier = Modifier.padding(vertical = 12.dp)
                ) {
                    Text(
                        text = value.toString().padStart(2, '0'),
                        style = MaterialTheme.typography.headlineSmall,
                        fontWeight = FontWeight.Bold,
                        color = primaryColor
                    )
                    Text(
                        text = label.uppercase(),
                        style = MaterialTheme.typography.labelSmall,
                        color = Color(0xFF6B585E)
                    )
                }
            }
        }
    }
}

@Composable
private fun GuestRsvpBlock(
    primaryColor: Color,
    accentColor: Color,
    surfaceColor: Color,
    isSavedInvitation: Boolean,
    rsvps: List<GuestRsvp>,
    onSubmitRsvp: (String, Boolean, Int, String) -> Unit
) {
    var guestName by remember { mutableStateOf("") }
    var attending by remember { mutableStateOf(true) }
    var guestCount by remember { mutableIntStateOf(2) }
    var message by remember { mutableStateOf("") }

    Column(
        verticalArrangement = Arrangement.spacedBy(10.dp),
        modifier = Modifier.fillMaxWidth()
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Icon(Icons.Filled.Favorite, contentDescription = null, tint = primaryColor, modifier = Modifier.size(18.dp))
            Spacer(modifier = Modifier.width(8.dp))
            Text(
                text = "Guest RSVP & Blessings",
                style = MaterialTheme.typography.headlineSmall,
                color = primaryColor
            )
        }

        Surface(
            color = surfaceColor,
            shape = RoundedCornerShape(16.dp),
            border = BorderStroke(1.dp, accentColor.copy(alpha = 0.45f)),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(
                verticalArrangement = Arrangement.spacedBy(10.dp),
                modifier = Modifier.padding(14.dp)
            ) {
                OutlinedTextField(
                    value = guestName,
                    onValueChange = { guestName = it.take(80) },
                    label = { Text("Guest / Family Name") },
                    singleLine = true,
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("rsvp_guest_name_input")
                )

                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    FilterChip(
                        selected = attending,
                        onClick = { attending = true },
                        label = { Text("Joyfully Attending") }
                    )
                    FilterChip(
                        selected = !attending,
                        onClick = { attending = false },
                        label = { Text("Sending Blessings") }
                    )
                }

                if (attending) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Text("Guests:", style = MaterialTheme.typography.labelMedium)
                        OutlinedButton(
                            onClick = { if (guestCount > 1) guestCount-- },
                            modifier = Modifier.height(40.dp)
                        ) { Text("-") }
                        Text("$guestCount", style = MaterialTheme.typography.titleMedium)
                        OutlinedButton(
                            onClick = { if (guestCount < 20) guestCount++ },
                            modifier = Modifier.height(40.dp)
                        ) { Text("+") }
                    }
                }

                OutlinedTextField(
                    value = message,
                    onValueChange = { message = it.take(400) },
                    label = { Text("Wedding Wish / Blessing") },
                    minLines = 2,
                    maxLines = 3,
                    modifier = Modifier.fillMaxWidth()
                )

                Button(
                    onClick = {
                        if (guestName.isNotBlank()) {
                            onSubmitRsvp(guestName.trim(), attending, guestCount, message.trim())
                            guestName = ""
                            message = ""
                        }
                    },
                    enabled = guestName.isNotBlank() && isSavedInvitation,
                    colors = ButtonDefaults.buttonColors(containerColor = primaryColor),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(48.dp)
                        .testTag("rsvp_submit_button")
                ) {
                    Icon(Icons.Filled.CheckCircle, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(modifier = Modifier.width(6.dp))
                    Text(if (isSavedInvitation) "Record Guest RSVP" else "Save Invitation First to Store RSVPs")
                }
            }
        }

        if (rsvps.isNotEmpty()) {
            Spacer(modifier = Modifier.height(4.dp))
            Text(
                text = "Recorded Blessings (${rsvps.size})",
                style = MaterialTheme.typography.titleSmall,
                color = primaryColor
            )
            rsvps.take(6).forEach { rsvp ->
                Surface(
                    color = surfaceColor,
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.padding(12.dp)) {
                        Row(
                            horizontalArrangement = Arrangement.SpaceBetween,
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text(rsvp.guestName, style = MaterialTheme.typography.titleSmall, color = primaryColor)
                            Text(
                                text = if (rsvp.attending) "Attending (${rsvp.guestCount})" else "Blessings",
                                style = MaterialTheme.typography.labelSmall,
                                color = accentColor
                            )
                        }
                        if (rsvp.message.isNotBlank()) {
                            Text(
                                text = rsvp.message,
                                style = MaterialTheme.typography.bodySmall,
                                color = Color(0xFF5D4C51),
                                modifier = Modifier.padding(top = 4.dp)
                            )
                        }
                    }
                }
            }
        }
    }
}

private fun parseComposeHex(hex: String, fallback: Color): Color =
    try {
        Color(android.graphics.Color.parseColor(hex))
    } catch (_: Exception) {
        fallback
    }
