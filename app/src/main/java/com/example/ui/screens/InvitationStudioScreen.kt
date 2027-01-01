package com.example.ui.screens

import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.expandVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.shrinkVertically
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.CalendarMonth
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Checkroom
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.ErrorOutline
import androidx.compose.material.icons.rounded.Explore
import androidx.compose.material.icons.rounded.Language
import androidx.compose.material.icons.rounded.PhotoLibrary
import androidx.compose.material.icons.rounded.PlayCircleOutline
import androidx.compose.material.icons.rounded.Save
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material.icons.rounded.Visibility
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DatePicker
import androidx.compose.material3.DatePickerDialog
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.material3.rememberDatePickerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import coil.compose.AsyncImage
import com.example.data.CeremonyEvent
import com.example.data.WeddingInvitation
import com.example.data.WeddingTemplate
import com.example.ui.components.OvidSiOutlinedPillButton
import com.example.ui.components.OvidSiPrimaryPillButton
import com.example.ui.components.OvidSiTonalPillButton
import com.example.viewmodel.SlugCheckState
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun InvitationStudioScreen(
    draft: WeddingInvitation,
    template: WeddingTemplate,
    slugCheckState: SlugCheckState,
    isSaving: Boolean,
    onDraftChange: ((WeddingInvitation) -> WeddingInvitation) -> Unit,
    onCheckSlug: (String) -> Unit,
    onAddEvent: (CeremonyEvent) -> Unit,
    onRemoveEvent: (Int) -> Unit,
    onSave: () -> Unit,
    onPreview: () -> Unit,
    onExport: () -> Unit,
    onBack: () -> Unit
) {
    var showDatePicker by remember { mutableStateOf(false) }
    var showAddEventDialog by remember { mutableStateOf(false) }

    val photoPickerLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.PickVisualMedia()
    ) { uri ->
        if (uri != null) {
            onDraftChange { it.copy(coverPhotoUri = uri.toString()) }
        }
    }

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        topBar = {
            Column {
                TopAppBar(
                    title = {
                        Column {
                            Text(
                                text = "Wedding Studio",
                                style = MaterialTheme.typography.titleLarge,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                text = "${template.name} • Prefills all themes",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                    },
                    navigationIcon = {
                        IconButton(onClick = onBack, modifier = Modifier.testTag("studio_back_button")) {
                            Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Back")
                        }
                    },
                    actions = {
                        IconButton(onClick = onPreview, modifier = Modifier.testTag("studio_top_preview")) {
                            Icon(Icons.Rounded.Visibility, contentDescription = "Live Preview")
                        }
                    },
                    colors = TopAppBarDefaults.topAppBarColors(
                        containerColor = MaterialTheme.colorScheme.background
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
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier
                            .fillMaxWidth()
                            .navigationBarsPadding()
                            .padding(horizontal = 16.dp, vertical = 12.dp)
                    ) {
                        OvidSiOutlinedPillButton(
                            text = if (isSaving) "Saving..." else "Save",
                            icon = Icons.Rounded.Save,
                            onClick = onSave,
                            enabled = !isSaving,
                            height = 48.dp,
                            modifier = Modifier
                                .weight(1f)
                                .testTag("studio_save_button")
                        )
                        OvidSiTonalPillButton(
                            text = "Preview",
                            icon = Icons.Rounded.Visibility,
                            onClick = onPreview,
                            height = 48.dp,
                            modifier = Modifier
                                .weight(1f)
                                .testTag("studio_preview_button")
                        )
                        OvidSiPrimaryPillButton(
                            text = "Deploy",
                            icon = Icons.Rounded.Share,
                            onClick = onExport,
                            height = 48.dp,
                            modifier = Modifier
                                .weight(1f)
                                .testTag("studio_export_button")
                        )
                    }
                }
            }
        }
    ) { innerPadding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding),
            contentAlignment = Alignment.TopCenter
        ) {
            LazyColumn(
                modifier = Modifier
                    .fillMaxSize()
                    .widthIn(max = 720.dp),
                contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(16.dp)
            ) {
                // 1. Live Subdomain URL Slug
                item {
                    StudioSectionCard(title = "Your Live Subdomain") {
                        Text(
                            text = "Reserve your custom wedding URL. Guests open this exact link once deployed.",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        OutlinedTextField(
                            value = draft.slug,
                            onValueChange = { raw ->
                                val cleaned = raw.lowercase().replace(Regex("[^a-z0-9\\-]"), "")
                                onDraftChange { it.copy(slug = cleaned.take(48)) }
                            },
                            label = { Text("Wedding URL Slug") },
                            placeholder = { Text("ananya-rohan") },
                            prefix = { Text("https://", style = MaterialTheme.typography.bodySmall) },
                            suffix = { Text(".ovidsi.com", style = MaterialTheme.typography.bodySmall) },
                            singleLine = true,
                            shape = MaterialTheme.shapes.small,
                            modifier = Modifier
                                .fillMaxWidth()
                                .testTag("studio_slug_input")
                        )

                        OvidSiTonalPillButton(
                            text = "Check Link Availability",
                            icon = Icons.Rounded.Language,
                            onClick = { onCheckSlug(draft.slug) },
                            height = 44.dp,
                            modifier = Modifier
                                .fillMaxWidth()
                                .testTag("studio_check_slug_button")
                        )

                        AnimatedVisibility(
                            visible = slugCheckState != SlugCheckState.Idle,
                            enter = fadeIn() + expandVertically(),
                            exit = fadeOut() + shrinkVertically()
                        ) {
                            when (slugCheckState) {
                                SlugCheckState.Checking -> Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                                ) {
                                    CircularProgressIndicator(modifier = Modifier.size(16.dp), strokeWidth = 2.dp)
                                    Text("Checking availability...", style = MaterialTheme.typography.bodySmall)
                                }
                                is SlugCheckState.Available -> Surface(
                                    color = MaterialTheme.colorScheme.tertiaryContainer,
                                    shape = MaterialTheme.shapes.small,
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp)
                                    ) {
                                        Icon(
                                            Icons.Rounded.CheckCircle,
                                            contentDescription = null,
                                            tint = MaterialTheme.colorScheme.onTertiaryContainer,
                                            modifier = Modifier.size(16.dp)
                                        )
                                        Spacer(modifier = Modifier.width(8.dp))
                                        Text(
                                            text = "${slugCheckState.slug}.ovidsi.com is available",
                                            style = MaterialTheme.typography.labelMedium,
                                            color = MaterialTheme.colorScheme.onTertiaryContainer,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                    }
                                }
                                is SlugCheckState.Unavailable -> Surface(
                                    color = MaterialTheme.colorScheme.errorContainer,
                                    shape = MaterialTheme.shapes.small,
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp)
                                    ) {
                                        Icon(
                                            Icons.Rounded.ErrorOutline,
                                            contentDescription = null,
                                            tint = MaterialTheme.colorScheme.error,
                                            modifier = Modifier.size(16.dp)
                                        )
                                        Spacer(modifier = Modifier.width(8.dp))
                                        Text(
                                            text = slugCheckState.reason,
                                            style = MaterialTheme.typography.bodySmall,
                                            color = MaterialTheme.colorScheme.error,
                                            modifier = Modifier.weight(1f)
                                        )
                                    }
                                }
                                SlugCheckState.Idle -> Unit
                            }
                        }
                    }
                }

                // 2. Couple Details & Name Order
                item {
                    StudioSectionCard(title = "Couple & Blessing") {
                        Row(
                            horizontalArrangement = Arrangement.spacedBy(10.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            OutlinedTextField(
                                value = draft.brideName,
                                onValueChange = { v -> onDraftChange { it.copy(brideName = v) } },
                                label = { Text("Bride Name") },
                                singleLine = true,
                                shape = MaterialTheme.shapes.small,
                                modifier = Modifier
                                    .weight(1f)
                                    .testTag("studio_bride_input")
                            )
                            OutlinedTextField(
                                value = draft.groomName,
                                onValueChange = { v -> onDraftChange { it.copy(groomName = v) } },
                                label = { Text("Groom Name") },
                                singleLine = true,
                                shape = MaterialTheme.shapes.small,
                                modifier = Modifier
                                    .weight(1f)
                                    .testTag("studio_groom_input")
                            )
                        }

                        Text(
                            text = "Invitation Name Order",
                            style = MaterialTheme.typography.labelMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            items(
                                listOf(
                                    "both" to "Bride & Groom",
                                    "bride" to "Bride Side",
                                    "groom" to "Groom Side"
                                )
                            ) { (key, label) ->
                                FilterChip(
                                    selected = draft.hostSide == key,
                                    onClick = { onDraftChange { it.copy(hostSide = key) } },
                                    shape = RoundedCornerShape(999.dp),
                                    label = { Text(label, maxLines = 1, softWrap = false) }
                                )
                            }
                        }

                        OutlinedTextField(
                            value = draft.familyBlessing,
                            onValueChange = { v -> onDraftChange { it.copy(familyBlessing = v) } },
                            label = { Text("Family Blessing / Header") },
                            minLines = 2,
                            maxLines = 3,
                            shape = MaterialTheme.shapes.small,
                            modifier = Modifier
                                .fillMaxWidth()
                                .testTag("studio_blessing_input")
                        )

                        OutlinedTextField(
                            value = draft.welcomeMessage,
                            onValueChange = { v -> onDraftChange { it.copy(welcomeMessage = v) } },
                            label = { Text("Welcome Note") },
                            minLines = 2,
                            maxLines = 4,
                            shape = MaterialTheme.shapes.small,
                            modifier = Modifier
                                .fillMaxWidth()
                                .testTag("studio_welcome_input")
                        )
                    }
                }

                // 3. Date, Venue & Entrance Reveal
                item {
                    StudioSectionCard(title = "Date, Venue & Entrance Reveal") {
                        OutlinedButton(
                            onClick = { showDatePicker = true },
                            shape = MaterialTheme.shapes.small,
                            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(50.dp)
                                .testTag("studio_date_picker_button")
                        ) {
                            Icon(Icons.Rounded.CalendarMonth, contentDescription = null, modifier = Modifier.size(18.dp))
                            Spacer(modifier = Modifier.width(8.dp))
                            Text(
                                text = "Wedding Date: ${draft.weddingDateLabel}",
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }

                        OutlinedTextField(
                            value = draft.primaryVenueName,
                            onValueChange = { v -> onDraftChange { it.copy(primaryVenueName = v) } },
                            label = { Text("Primary Venue Name") },
                            singleLine = true,
                            shape = MaterialTheme.shapes.small,
                            modifier = Modifier
                                .fillMaxWidth()
                                .testTag("studio_venue_input")
                        )

                        OutlinedTextField(
                            value = draft.primaryVenueMapQuery,
                            onValueChange = { v -> onDraftChange { it.copy(primaryVenueMapQuery = v) } },
                            label = { Text("Google Maps Venue Location") },
                            singleLine = true,
                            shape = MaterialTheme.shapes.small,
                            modifier = Modifier
                                .fillMaxWidth()
                                .testTag("studio_map_query_input")
                        )

                        Text(
                            text = "Entrance Reveal Style",
                            style = MaterialTheme.typography.labelMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )

                        LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            items(
                                listOf(
                                    "doors" to "Royal Doors",
                                    "arch" to "Temple Arch",
                                    "envelope" to "Wax Seal",
                                    "curtain" to "Velvet Curtain"
                                )
                            ) { (key, label) ->
                                FilterChip(
                                    selected = draft.openingStyle == key,
                                    onClick = { onDraftChange { it.copy(openingStyle = key) } },
                                    shape = RoundedCornerShape(999.dp),
                                    label = { Text(label, maxLines = 1, softWrap = false) },
                                    modifier = Modifier.testTag("opening_style_$key")
                                )
                            }
                        }
                    }
                }

                // 4. Guest Concierge & Wedding Film
                item {
                    StudioSectionCard(title = "Guest Concierge & Film") {
                        OutlinedTextField(
                            value = draft.wardrobeGuide,
                            onValueChange = { v -> onDraftChange { it.copy(wardrobeGuide = v) } },
                            label = { Text("Wardrobe & Dress Code") },
                            leadingIcon = { Icon(Icons.Rounded.Checkroom, contentDescription = null) },
                            minLines = 2,
                            maxLines = 3,
                            shape = MaterialTheme.shapes.small,
                            modifier = Modifier
                                .fillMaxWidth()
                                .testTag("studio_wardrobe_input")
                        )

                        OutlinedTextField(
                            value = draft.nearbyPlaces,
                            onValueChange = { v -> onDraftChange { it.copy(nearbyPlaces = v) } },
                            label = { Text("Explore Nearby Places") },
                            leadingIcon = { Icon(Icons.Rounded.Explore, contentDescription = null) },
                            minLines = 2,
                            maxLines = 3,
                            shape = MaterialTheme.shapes.small,
                            modifier = Modifier
                                .fillMaxWidth()
                                .testTag("studio_nearby_input")
                        )

                        OutlinedTextField(
                            value = draft.videoLink,
                            onValueChange = { v -> onDraftChange { it.copy(videoLink = v) } },
                            label = { Text("Film or Live Stream URL (Optional)") },
                            placeholder = { Text("https://youtube.com/...") },
                            leadingIcon = { Icon(Icons.Rounded.PlayCircleOutline, contentDescription = null) },
                            singleLine = true,
                            shape = MaterialTheme.shapes.small,
                            modifier = Modifier
                                .fillMaxWidth()
                                .testTag("studio_video_input")
                        )
                    }
                }

                // 5. Couple Cover Photo (Zero-Permission Photo Picker)
                item {
                    StudioSectionCard(title = "Couple Portrait (Optional)") {
                        if (!draft.coverPhotoUri.isNullOrBlank()) {
                            AsyncImage(
                                model = draft.coverPhotoUri,
                                contentDescription = "Selected couple cover photo",
                                contentScale = ContentScale.Crop,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(176.dp)
                                    .clip(MaterialTheme.shapes.medium)
                            )
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            OvidSiTonalPillButton(
                                text = if (draft.coverPhotoUri.isNullOrBlank()) "Choose Photo" else "Change Photo",
                                icon = Icons.Rounded.PhotoLibrary,
                                onClick = {
                                    photoPickerLauncher.launch(
                                        PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)
                                    )
                                },
                                height = 46.dp,
                                modifier = Modifier
                                    .weight(1f)
                                    .testTag("studio_pick_photo_button")
                            )
                            if (!draft.coverPhotoUri.isNullOrBlank()) {
                                OvidSiOutlinedPillButton(
                                    text = "Remove",
                                    onClick = { onDraftChange { it.copy(coverPhotoUri = null) } },
                                    height = 46.dp
                                )
                            }
                        }
                    }
                }

                // 6. Celebration Ceremonies
                item {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text(
                            text = "Ceremonies (${draft.events.size})",
                            style = MaterialTheme.typography.titleLarge,
                            color = MaterialTheme.colorScheme.onBackground,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.weight(1f)
                        )
                        OvidSiTonalPillButton(
                            text = "Add Event",
                            icon = Icons.Rounded.Add,
                            onClick = { showAddEventDialog = true },
                            height = 40.dp,
                            modifier = Modifier.testTag("studio_add_event_button")
                        )
                    }
                }

                itemsIndexed(draft.events) { index, event ->
                    Card(
                        shape = MaterialTheme.shapes.medium,
                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(14.dp)
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = event.title,
                                    style = MaterialTheme.typography.titleMedium,
                                    color = MaterialTheme.colorScheme.onSurface,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Text(
                                    text = "${event.dateLabel} • ${event.timeLabel}",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.secondary,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Text(
                                    text = event.venue,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                            IconButton(
                                onClick = { onRemoveEvent(index) },
                                modifier = Modifier.testTag("studio_remove_event_$index")
                            ) {
                                Icon(
                                    Icons.Rounded.DeleteOutline,
                                    contentDescription = "Remove ceremony",
                                    tint = MaterialTheme.colorScheme.error
                                )
                            }
                        }
                    }
                }

                // 7. Interactive Modules
                item {
                    StudioSectionCard(title = "Interactive Modules") {
                        StudioToggleRow(
                            label = "Live Countdown Timer",
                            checked = draft.showCountdown,
                            onCheckedChange = { c -> onDraftChange { it.copy(showCountdown = c) } }
                        )
                        StudioToggleRow(
                            label = "Gold Foil Scratch-to-Reveal Date",
                            checked = draft.showScratchDate,
                            onCheckedChange = { c -> onDraftChange { it.copy(showScratchDate = c) } }
                        )
                        StudioToggleRow(
                            label = "Guest RSVP & Blessings Wall",
                            checked = draft.showRsvpSection,
                            onCheckedChange = { c -> onDraftChange { it.copy(showRsvpSection = c) } }
                        )
                    }
                }

                item { Spacer(modifier = Modifier.height(12.dp)) }
            }
        }
    }

    if (showDatePicker) {
        val datePickerState = rememberDatePickerState(
            initialSelectedDateMillis = draft.weddingDateMillis
        )
        DatePickerDialog(
            onDismissRequest = { showDatePicker = false },
            confirmButton = {
                TextButton(
                    onClick = {
                        val selectedMillis = datePickerState.selectedDateMillis ?: draft.weddingDateMillis
                        val formatted = SimpleDateFormat("dd MMMM yyyy", Locale.getDefault())
                            .format(Date(selectedMillis))
                        onDraftChange {
                            it.copy(
                                weddingDateMillis = selectedMillis,
                                weddingDateLabel = formatted
                            )
                        }
                        showDatePicker = false
                    }
                ) {
                    Text("Confirm")
                }
            },
            dismissButton = {
                TextButton(onClick = { showDatePicker = false }) {
                    Text("Cancel")
                }
            }
        ) {
            DatePicker(state = datePickerState)
        }
    }

    if (showAddEventDialog) {
        AddCeremonyDialog(
            defaultVenue = draft.primaryVenueName,
            defaultMapQuery = draft.primaryVenueMapQuery,
            onAdd = { event ->
                onAddEvent(event)
                showAddEventDialog = false
            },
            onDismiss = { showAddEventDialog = false }
        )
    }
}

@Composable
private fun StudioSectionCard(
    title: String,
    content: @Composable () -> Unit
) {
    Surface(
        color = MaterialTheme.colorScheme.surface,
        shape = MaterialTheme.shapes.large,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(
            verticalArrangement = Arrangement.spacedBy(12.dp),
            modifier = Modifier.padding(18.dp)
        ) {
            Text(
                text = title,
                style = MaterialTheme.typography.titleMedium,
                color = MaterialTheme.colorScheme.onSurface,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            content()
        }
    }
}

@Composable
private fun StudioToggleRow(
    label: String,
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit
) {
    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween,
        modifier = Modifier.fillMaxWidth()
    ) {
        Text(
            text = label,
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurface,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier
                .weight(1f)
                .padding(end = 12.dp)
        )
        Switch(checked = checked, onCheckedChange = onCheckedChange)
    }
}

@Composable
private fun AddCeremonyDialog(
    defaultVenue: String,
    defaultMapQuery: String,
    onAdd: (CeremonyEvent) -> Unit,
    onDismiss: () -> Unit
) {
    var title by remember { mutableStateOf("") }
    var dateLabel by remember { mutableStateOf("18 Dec 2026") }
    var timeLabel by remember { mutableStateOf("7:00 PM") }
    var venue by remember { mutableStateOf(defaultVenue) }
    var dressCode by remember { mutableStateOf("") }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Add Ceremony", style = MaterialTheme.typography.headlineSmall) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                OutlinedTextField(
                    value = title,
                    onValueChange = { title = it },
                    label = { Text("Ceremony Name") },
                    placeholder = { Text("e.g. Mehendi") },
                    singleLine = true,
                    shape = MaterialTheme.shapes.small,
                    modifier = Modifier.fillMaxWidth()
                )
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(
                        value = dateLabel,
                        onValueChange = { dateLabel = it },
                        label = { Text("Date") },
                        singleLine = true,
                        shape = MaterialTheme.shapes.small,
                        modifier = Modifier.weight(1f)
                    )
                    OutlinedTextField(
                        value = timeLabel,
                        onValueChange = { timeLabel = it },
                        label = { Text("Time") },
                        singleLine = true,
                        shape = MaterialTheme.shapes.small,
                        modifier = Modifier.weight(1f)
                    )
                }
                OutlinedTextField(
                    value = venue,
                    onValueChange = { venue = it },
                    label = { Text("Venue") },
                    singleLine = true,
                    shape = MaterialTheme.shapes.small,
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = dressCode,
                    onValueChange = { dressCode = it },
                    label = { Text("Dress Code (Optional)") },
                    singleLine = true,
                    shape = MaterialTheme.shapes.small,
                    modifier = Modifier.fillMaxWidth()
                )
            }
        },
        confirmButton = {
            Button(
                onClick = {
                    if (title.isNotBlank()) {
                        onAdd(
                            CeremonyEvent(
                                title = title.trim(),
                                dateLabel = dateLabel.trim(),
                                timeLabel = timeLabel.trim(),
                                venue = venue.trim().ifBlank { defaultVenue },
                                dressCode = dressCode.trim(),
                                mapQuery = venue.trim().ifBlank { defaultMapQuery }
                            )
                        )
                    }
                },
                shape = RoundedCornerShape(999.dp)
            ) {
                Text("Add")
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text("Cancel")
            }
        }
    )
}
