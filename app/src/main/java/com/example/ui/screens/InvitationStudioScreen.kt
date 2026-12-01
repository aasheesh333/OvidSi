package com.example.ui.screens

import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.AnimatedVisibility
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
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.CalendarMonth
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Checkroom
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.ErrorOutline
import androidx.compose.material.icons.filled.Explore
import androidx.compose.material.icons.filled.Language
import androidx.compose.material.icons.filled.PhotoLibrary
import androidx.compose.material.icons.filled.PlayCircleOutline
import androidx.compose.material.icons.filled.Save
import androidx.compose.material.icons.filled.Share
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DatePicker
import androidx.compose.material3.DatePickerDialog
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.FilterChip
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
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import coil.compose.AsyncImage
import com.example.data.CeremonyEvent
import com.example.data.WeddingInvitation
import com.example.data.WeddingTemplate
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

    // Zero-permission Android Photo Picker (Google Play policy compliant)
    val photoPickerLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.PickVisualMedia()
    ) { uri ->
        if (uri != null) {
            onDraftChange { it.copy(coverPhotoUri = uri.toString()) }
        }
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = {
                    Column {
                        Text(
                            text = "Wedding Details Studio",
                            style = MaterialTheme.typography.titleLarge
                        )
                        Text(
                            text = "${template.name} • Auto-prefills all templates",
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                },
                navigationIcon = {
                    IconButton(onClick = onBack, modifier = Modifier.testTag("studio_back_button")) {
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back")
                    }
                },
                actions = {
                    IconButton(onClick = onPreview, modifier = Modifier.testTag("studio_top_preview")) {
                        Icon(Icons.Filled.Visibility, contentDescription = "Live Preview")
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = MaterialTheme.colorScheme.background
                )
            )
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
                // 1. Subdomain Live URL Slug
                item {
                    StudioSectionCard(title = "Your Live Wedding URL") {
                        Text(
                            text = "Choose your personal subdomain. When you deploy, guests open this exact link.",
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
                            prefix = { Text("https://") },
                            suffix = { Text(".ovidsi.com") },
                            singleLine = true,
                            shape = RoundedCornerShape(14.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .testTag("studio_slug_input")
                        )

                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween,
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            FilledTonalButton(
                                onClick = { onCheckSlug(draft.slug) },
                                shape = RoundedCornerShape(999.dp),
                                modifier = Modifier.testTag("studio_check_slug_button")
                            ) {
                                Icon(Icons.Filled.Language, contentDescription = null, modifier = Modifier.size(16.dp))
                                Spacer(modifier = Modifier.width(6.dp))
                                Text("Check Availability")
                            }

                            AnimatedVisibility(visible = slugCheckState != SlugCheckState.Idle) {
                                when (slugCheckState) {
                                    SlugCheckState.Checking -> CircularProgressIndicator(
                                        modifier = Modifier.size(20.dp),
                                        strokeWidth = 2.dp
                                    )
                                    is SlugCheckState.Available -> Row(verticalAlignment = Alignment.CenterVertically) {
                                        Icon(
                                            Icons.Filled.CheckCircle,
                                            contentDescription = null,
                                            tint = MaterialTheme.colorScheme.tertiary,
                                            modifier = Modifier.size(18.dp)
                                        )
                                        Spacer(modifier = Modifier.width(4.dp))
                                        Text(
                                            text = "Available!",
                                            style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.Bold),
                                            color = MaterialTheme.colorScheme.tertiary
                                        )
                                    }
                                    is SlugCheckState.Unavailable -> Row(verticalAlignment = Alignment.CenterVertically) {
                                        Icon(
                                            Icons.Filled.ErrorOutline,
                                            contentDescription = null,
                                            tint = MaterialTheme.colorScheme.error,
                                            modifier = Modifier.size(18.dp)
                                        )
                                        Spacer(modifier = Modifier.width(4.dp))
                                        Text(
                                            text = slugCheckState.reason,
                                            style = MaterialTheme.typography.labelSmall,
                                            color = MaterialTheme.colorScheme.error
                                        )
                                    }
                                    SlugCheckState.Idle -> Unit
                                }
                            }
                        }
                    }
                }

                // 2. Couple Details & Host-Side Order
                item {
                    StudioSectionCard(title = "Couple & Family Blessing") {
                        Row(
                            horizontalArrangement = Arrangement.spacedBy(10.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            OutlinedTextField(
                                value = draft.brideName,
                                onValueChange = { v -> onDraftChange { it.copy(brideName = v) } },
                                label = { Text("Bride Name") },
                                singleLine = true,
                                shape = RoundedCornerShape(14.dp),
                                modifier = Modifier
                                    .weight(1f)
                                    .testTag("studio_bride_input")
                            )
                            OutlinedTextField(
                                value = draft.groomName,
                                onValueChange = { v -> onDraftChange { it.copy(groomName = v) } },
                                label = { Text("Groom Name") },
                                singleLine = true,
                                shape = RoundedCornerShape(14.dp),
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
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            listOf(
                                "both" to "Bride & Groom",
                                "bride" to "Bride Side",
                                "groom" to "Groom Side"
                            ).forEach { (key, label) ->
                                FilterChip(
                                    selected = draft.hostSide == key,
                                    onClick = { onDraftChange { it.copy(hostSide = key) } },
                                    shape = RoundedCornerShape(999.dp),
                                    label = { Text(label) }
                                )
                            }
                        }

                        OutlinedTextField(
                            value = draft.familyBlessing,
                            onValueChange = { v -> onDraftChange { it.copy(familyBlessing = v) } },
                            label = { Text("Family Blessing / Header") },
                            minLines = 2,
                            maxLines = 3,
                            shape = RoundedCornerShape(14.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .testTag("studio_blessing_input")
                        )

                        OutlinedTextField(
                            value = draft.welcomeMessage,
                            onValueChange = { v -> onDraftChange { it.copy(welcomeMessage = v) } },
                            label = { Text("Welcome Note to Guests") },
                            minLines = 2,
                            maxLines = 4,
                            shape = RoundedCornerShape(14.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .testTag("studio_welcome_input")
                        )
                    }
                }

                // 3. Wedding Date, Venue & Opening Animation
                item {
                    StudioSectionCard(title = "Date, Venue & Entrance Reveal") {
                        OutlinedButton(
                            onClick = { showDatePicker = true },
                            shape = RoundedCornerShape(14.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(50.dp)
                                .testTag("studio_date_picker_button")
                        ) {
                            Icon(Icons.Filled.CalendarMonth, contentDescription = null, modifier = Modifier.size(18.dp))
                            Spacer(modifier = Modifier.width(8.dp))
                            Text("Wedding Date: ${draft.weddingDateLabel}")
                        }

                        OutlinedTextField(
                            value = draft.primaryVenueName,
                            onValueChange = { v -> onDraftChange { it.copy(primaryVenueName = v) } },
                            label = { Text("Primary Venue Name") },
                            singleLine = true,
                            shape = RoundedCornerShape(14.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .testTag("studio_venue_input")
                        )

                        OutlinedTextField(
                            value = draft.primaryVenueMapQuery,
                            onValueChange = { v -> onDraftChange { it.copy(primaryVenueMapQuery = v) } },
                            label = { Text("Google Maps Venue Location") },
                            singleLine = true,
                            shape = RoundedCornerShape(14.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .testTag("studio_map_query_input")
                        )

                        Text(
                            text = "Opening Entrance Animation",
                            style = MaterialTheme.typography.labelMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )

                        LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            items(
                                listOf(
                                    "doors" to "Royal Doors",
                                    "arch" to "Temple Arch",
                                    "envelope" to "Wax Envelope",
                                    "curtain" to "Velvet Curtain"
                                )
                            ) { (key, label) ->
                                FilterChip(
                                    selected = draft.openingStyle == key,
                                    onClick = { onDraftChange { it.copy(openingStyle = key) } },
                                    shape = RoundedCornerShape(999.dp),
                                    label = { Text(label) },
                                    modifier = Modifier.testTag("opening_style_$key")
                                )
                            }
                        }
                    }
                }

                // 4. Guest Experience: Wardrobe Guide, Nearby Places & Video Link
                item {
                    StudioSectionCard(title = "Guest Concierge & Wedding Film") {
                        OutlinedTextField(
                            value = draft.wardrobeGuide,
                            onValueChange = { v -> onDraftChange { it.copy(wardrobeGuide = v) } },
                            label = { Text("Wardrobe & Dress Code Guide") },
                            leadingIcon = { Icon(Icons.Filled.Checkroom, contentDescription = null) },
                            minLines = 2,
                            maxLines = 3,
                            shape = RoundedCornerShape(14.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .testTag("studio_wardrobe_input")
                        )

                        OutlinedTextField(
                            value = draft.nearbyPlaces,
                            onValueChange = { v -> onDraftChange { it.copy(nearbyPlaces = v) } },
                            label = { Text("Explore Nearby Attractions") },
                            leadingIcon = { Icon(Icons.Filled.Explore, contentDescription = null) },
                            minLines = 2,
                            maxLines = 3,
                            shape = RoundedCornerShape(14.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .testTag("studio_nearby_input")
                        )

                        OutlinedTextField(
                            value = draft.videoLink,
                            onValueChange = { v -> onDraftChange { it.copy(videoLink = v) } },
                            label = { Text("Pre-Wedding Film / Live Stream URL (Optional)") },
                            placeholder = { Text("https://youtube.com/...") },
                            leadingIcon = { Icon(Icons.Filled.PlayCircleOutline, contentDescription = null) },
                            singleLine = true,
                            shape = RoundedCornerShape(14.dp),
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
                                    .clip(RoundedCornerShape(18.dp))
                            )
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            FilledTonalButton(
                                onClick = {
                                    photoPickerLauncher.launch(
                                        PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)
                                    )
                                },
                                shape = RoundedCornerShape(999.dp),
                                modifier = Modifier
                                    .height(48.dp)
                                    .testTag("studio_pick_photo_button")
                            ) {
                                Icon(Icons.Filled.PhotoLibrary, contentDescription = null, modifier = Modifier.size(18.dp))
                                Spacer(modifier = Modifier.width(8.dp))
                                Text(if (draft.coverPhotoUri.isNullOrBlank()) "Choose Couple Photo" else "Change Photo")
                            }
                            if (!draft.coverPhotoUri.isNullOrBlank()) {
                                TextButton(
                                    onClick = { onDraftChange { it.copy(coverPhotoUri = null) } },
                                    modifier = Modifier.height(48.dp)
                                ) {
                                    Text("Remove")
                                }
                            }
                        }
                    }
                }

                // 6. Celebration Schedule (Ceremonies)
                item {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text(
                            text = "Celebration Ceremonies (${draft.events.size})",
                            style = MaterialTheme.typography.titleLarge,
                            color = MaterialTheme.colorScheme.onBackground
                        )
                        FilledTonalButton(
                            onClick = { showAddEventDialog = true },
                            shape = RoundedCornerShape(999.dp),
                            modifier = Modifier.testTag("studio_add_event_button")
                        ) {
                            Icon(Icons.Filled.Add, contentDescription = null, modifier = Modifier.size(18.dp))
                            Spacer(modifier = Modifier.width(4.dp))
                            Text("Add Event")
                        }
                    }
                }

                itemsIndexed(draft.events) { index, event ->
                    Card(
                        shape = RoundedCornerShape(20.dp),
                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)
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
                                    color = MaterialTheme.colorScheme.primary
                                )
                                Text(
                                    text = "${event.dateLabel} • ${event.timeLabel}",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                                Text(
                                    text = event.venue,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurface
                                )
                                if (event.dressCode.isNotBlank()) {
                                    Text(
                                        text = "Attire: ${event.dressCode}",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = MaterialTheme.colorScheme.secondary
                                    )
                                }
                            }
                            IconButton(
                                onClick = { onRemoveEvent(index) },
                                modifier = Modifier.testTag("studio_remove_event_$index")
                            ) {
                                Icon(
                                    Icons.Filled.Delete,
                                    contentDescription = "Remove ceremony",
                                    tint = MaterialTheme.colorScheme.error
                                )
                            }
                        }
                    }
                }

                // 7. Interactive Modules
                item {
                    StudioSectionCard(title = "Interactive Invitation Modules") {
                        StudioToggleRow(
                            label = "Live Wedding Countdown Timer",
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

                // 8. Save, Preview & Deploy Actions
                item {
                    Column(
                        verticalArrangement = Arrangement.spacedBy(10.dp),
                        modifier = Modifier.padding(bottom = 24.dp)
                    ) {
                        Button(
                            onClick = onSave,
                            enabled = !isSaving,
                            shape = RoundedCornerShape(999.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(54.dp)
                                .testTag("studio_save_button")
                        ) {
                            if (isSaving) {
                                CircularProgressIndicator(
                                    modifier = Modifier.size(18.dp),
                                    strokeWidth = 2.dp,
                                    color = MaterialTheme.colorScheme.onPrimary
                                )
                                Spacer(modifier = Modifier.width(8.dp))
                                Text("Saving to Cloud...")
                            } else {
                                Icon(Icons.Filled.Save, contentDescription = null, modifier = Modifier.size(18.dp))
                                Spacer(modifier = Modifier.width(8.dp))
                                Text("Save Details (Prefills All Templates)")
                            }
                        }

                        Row(
                            horizontalArrangement = Arrangement.spacedBy(10.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            OutlinedButton(
                                onClick = onPreview,
                                shape = RoundedCornerShape(999.dp),
                                modifier = Modifier
                                    .weight(1f)
                                    .height(50.dp)
                                    .testTag("studio_preview_button")
                            ) {
                                Icon(Icons.Filled.Visibility, contentDescription = null, modifier = Modifier.size(18.dp))
                                Spacer(modifier = Modifier.width(6.dp))
                                Text("Live Preview")
                            }

                            FilledTonalButton(
                                onClick = onExport,
                                shape = RoundedCornerShape(999.dp),
                                modifier = Modifier
                                    .weight(1f)
                                    .height(50.dp)
                                    .testTag("studio_export_button")
                            ) {
                                Icon(Icons.Filled.Share, contentDescription = null, modifier = Modifier.size(18.dp))
                                Spacer(modifier = Modifier.width(6.dp))
                                Text("Deploy & Share")
                            }
                        }
                    }
                }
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
        shape = RoundedCornerShape(24.dp),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(
            verticalArrangement = Arrangement.spacedBy(12.dp),
            modifier = Modifier.padding(18.dp)
        ) {
            Text(
                text = title,
                style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.SemiBold),
                color = MaterialTheme.colorScheme.primary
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
            modifier = Modifier.weight(1f)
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
        title = { Text("Add Wedding Ceremony") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                OutlinedTextField(
                    value = title,
                    onValueChange = { title = it },
                    label = { Text("Ceremony Name (e.g. Mehendi)") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(
                        value = dateLabel,
                        onValueChange = { dateLabel = it },
                        label = { Text("Date") },
                        singleLine = true,
                        modifier = Modifier.weight(1f)
                    )
                    OutlinedTextField(
                        value = timeLabel,
                        onValueChange = { timeLabel = it },
                        label = { Text("Time") },
                        singleLine = true,
                        modifier = Modifier.weight(1f)
                    )
                }
                OutlinedTextField(
                    value = venue,
                    onValueChange = { venue = it },
                    label = { Text("Venue") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = dressCode,
                    onValueChange = { dressCode = it },
                    label = { Text("Dress Code (Optional)") },
                    singleLine = true,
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
                }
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
