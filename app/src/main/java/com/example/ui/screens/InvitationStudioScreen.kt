package com.example.ui.screens

import android.app.DatePickerDialog
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.AddPhotoAlternate
import androidx.compose.material.icons.filled.CalendarMonth
import androidx.compose.material.icons.filled.CloudDone
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.LocationOn
import androidx.compose.material.icons.filled.Share
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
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
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.dp
import coil.compose.AsyncImage
import com.example.data.CeremonyEvent
import com.example.data.OvidSiTemplateCatalog
import com.example.data.WeddingInvitation
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun InvitationStudioScreen(
    draft: WeddingInvitation,
    isSaving: Boolean,
    onDraftChange: ((WeddingInvitation) -> WeddingInvitation) -> Unit,
    onAddEvent: (CeremonyEvent) -> Unit,
    onRemoveEvent: (Int) -> Unit,
    onSave: () -> Unit,
    onPreview: () -> Unit,
    onExport: () -> Unit,
    onBack: () -> Unit
) {
    val context = LocalContext.current
    val template = remember(draft.templateId) { OvidSiTemplateCatalog.byId(draft.templateId) }
    var showAddEventDialog by remember { mutableStateOf(false) }

    // Zero-permission Android Photo Picker (Google Play policy compliant)
    val photoPickerLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.PickVisualMedia(),
        onResult = { uri ->
            if (uri != null) {
                onDraftChange { it.copy(coverPhotoUri = uri.toString()) }
            }
        }
    )

    Scaffold(
        topBar = {
            TopAppBar(
                title = {
                    Column {
                        Text(
                            text = "Invitation Studio",
                            style = MaterialTheme.typography.titleLarge
                        )
                        Text(
                            text = template.name,
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                },
                navigationIcon = {
                    IconButton(
                        onClick = onBack,
                        modifier = Modifier.testTag("studio_back_button")
                    ) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                            contentDescription = "Navigate back"
                        )
                    }
                },
                actions = {
                    IconButton(
                        onClick = onPreview,
                        modifier = Modifier.testTag("studio_preview_icon")
                    ) {
                        Icon(Icons.Filled.Visibility, contentDescription = "Live Preview")
                    }
                }
            )
        },
        bottomBar = {
            Surface(
                tonalElevation = 6.dp,
                shadowElevation = 8.dp,
                color = MaterialTheme.colorScheme.surface
            ) {
                Row(
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp, vertical = 12.dp)
                ) {
                    OutlinedButton(
                        onClick = onSave,
                        enabled = !isSaving,
                        modifier = Modifier
                            .weight(1f)
                            .height(50.dp)
                            .testTag("studio_save_button")
                    ) {
                        if (isSaving) {
                            CircularProgressIndicator(modifier = Modifier.size(18.dp), strokeWidth = 2.dp)
                        } else {
                            Icon(Icons.Filled.CloudDone, contentDescription = null, modifier = Modifier.size(18.dp))
                        }
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(if (isSaving) "Saving..." else "Save")
                    }

                    Button(
                        onClick = onExport,
                        modifier = Modifier
                            .weight(1.25f)
                            .height(50.dp)
                            .testTag("studio_export_button")
                    ) {
                        Icon(Icons.Filled.Share, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("Export & Share")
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
            Column(
                verticalArrangement = Arrangement.spacedBy(16.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .widthIn(max = 640.dp)
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = 16.dp, vertical = 12.dp)
            ) {
                // Couple Photo + Template Mini Card
                Card(
                    shape = MaterialTheme.shapes.large,
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(14.dp)
                    ) {
                        if (!draft.coverPhotoUri.isNullOrBlank()) {
                            AsyncImage(
                                model = draft.coverPhotoUri,
                                contentDescription = "Selected couple photo",
                                contentScale = ContentScale.Crop,
                                modifier = Modifier
                                    .size(78.dp)
                                    .clip(MaterialTheme.shapes.medium)
                            )
                        } else {
                            Image(
                                painter = painterResource(id = template.artworkRes),
                                contentDescription = template.name,
                                contentScale = ContentScale.Crop,
                                modifier = Modifier
                                    .size(78.dp)
                                    .clip(MaterialTheme.shapes.medium)
                            )
                        }

                        Spacer(modifier = Modifier.width(14.dp))

                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "${draft.brideName.ifBlank { "Bride" }} & ${draft.groomName.ifBlank { "Groom" }}",
                                style = MaterialTheme.typography.headlineSmall,
                                color = MaterialTheme.colorScheme.primary
                            )
                            Text(
                                text = draft.weddingDateLabel,
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                            Spacer(modifier = Modifier.height(8.dp))
                            OutlinedButton(
                                onClick = {
                                    photoPickerLauncher.launch(
                                        PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)
                                    )
                                },
                                modifier = Modifier
                                    .height(40.dp)
                                    .testTag("pick_couple_photo_button")
                            ) {
                                Icon(Icons.Filled.AddPhotoAlternate, contentDescription = null, modifier = Modifier.size(16.dp))
                                Spacer(modifier = Modifier.width(6.dp))
                                Text(if (draft.coverPhotoUri.isNullOrBlank()) "Add Couple Photo" else "Change Photo")
                            }
                        }
                    }
                }

                // Section 1: Couple & Blessing
                StudioSectionCard(title = "Couple & Family Blessing") {
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        OutlinedTextField(
                            value = draft.brideName,
                            onValueChange = { v -> onDraftChange { it.copy(brideName = v.take(60)) } },
                            label = { Text("Bride Name") },
                            singleLine = true,
                            modifier = Modifier
                                .weight(1f)
                                .testTag("input_bride_name")
                        )
                        OutlinedTextField(
                            value = draft.groomName,
                            onValueChange = { v -> onDraftChange { it.copy(groomName = v.take(60)) } },
                            label = { Text("Groom Name") },
                            singleLine = true,
                            modifier = Modifier
                                .weight(1f)
                                .testTag("input_groom_name")
                        )
                    }

                    OutlinedTextField(
                        value = draft.familyBlessing,
                        onValueChange = { v -> onDraftChange { it.copy(familyBlessing = v.take(220)) } },
                        label = { Text("Family Blessing / Header") },
                        minLines = 2,
                        maxLines = 3,
                        modifier = Modifier.fillMaxWidth()
                    )

                    OutlinedTextField(
                        value = draft.welcomeMessage,
                        onValueChange = { v -> onDraftChange { it.copy(welcomeMessage = v.take(500)) } },
                        label = { Text("Personal Invitation Message") },
                        minLines = 2,
                        maxLines = 4,
                        modifier = Modifier.fillMaxWidth()
                    )
                }

                // Section 2: Date & Venue Directions
                StudioSectionCard(title = "Wedding Date & Venue") {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text("Selected Wedding Date", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            Text(draft.weddingDateLabel, style = MaterialTheme.typography.titleMedium)
                        }
                        OutlinedButton(
                            onClick = {
                                val cal = Calendar.getInstance().apply { timeInMillis = draft.weddingDateMillis }
                                DatePickerDialog(
                                    context,
                                    { _, year, month, dayOfMonth ->
                                        val picked = Calendar.getInstance().apply {
                                            set(year, month, dayOfMonth, 18, 0, 0)
                                        }
                                        val formatted = SimpleDateFormat("dd MMMM yyyy", Locale.getDefault())
                                            .format(Date(picked.timeInMillis))
                                        onDraftChange {
                                            it.copy(
                                                weddingDateMillis = picked.timeInMillis,
                                                weddingDateLabel = formatted
                                            )
                                        }
                                    },
                                    cal.get(Calendar.YEAR),
                                    cal.get(Calendar.MONTH),
                                    cal.get(Calendar.DAY_OF_MONTH)
                                ).show()
                            },
                            modifier = Modifier
                                .height(48.dp)
                                .testTag("pick_wedding_date_button")
                        ) {
                            Icon(Icons.Filled.CalendarMonth, contentDescription = null, modifier = Modifier.size(18.dp))
                            Spacer(modifier = Modifier.width(6.dp))
                            Text("Change Date")
                        }
                    }

                    OutlinedTextField(
                        value = draft.primaryVenueName,
                        onValueChange = { v -> onDraftChange { it.copy(primaryVenueName = v.take(140)) } },
                        label = { Text("Primary Venue Name") },
                        leadingIcon = { Icon(Icons.Filled.LocationOn, contentDescription = null) },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )

                    OutlinedTextField(
                        value = draft.primaryVenueMapQuery,
                        onValueChange = { v -> onDraftChange { it.copy(primaryVenueMapQuery = v.take(250)) } },
                        label = { Text("Google Maps Address / Location Query") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                }

                // Section 3: Interactive Guest Experience
                StudioSectionCard(title = "Interactive Experience") {
                    Text(
                        text = "Opening Reveal Animation",
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf("doors" to "Royal Doors", "envelope" to "Wax Envelope", "curtain" to "Curtain").forEach { (key, label) ->
                            FilterChip(
                                selected = draft.openingStyle == key,
                                onClick = { onDraftChange { it.copy(openingStyle = key) } },
                                label = { Text(label) },
                                modifier = Modifier.testTag("opening_style_$key")
                            )
                        }
                    }

                    ToggleRow(
                        title = "Live Countdown Timer",
                        subtitle = "Shows ticking days, hours, minutes & seconds",
                        checked = draft.showCountdown,
                        onCheckedChange = { checked -> onDraftChange { it.copy(showCountdown = checked) } }
                    )
                    ToggleRow(
                        title = "Scratch-to-Reveal Date Card",
                        subtitle = "Interactive gold foil save-the-date reveal",
                        checked = draft.showScratchDate,
                        onCheckedChange = { checked -> onDraftChange { it.copy(showScratchDate = checked) } }
                    )
                    ToggleRow(
                        title = "Guest RSVP & Blessings Wall",
                        subtitle = "Collect attendance & warm wishes",
                        checked = draft.showRsvpSection,
                        onCheckedChange = { checked -> onDraftChange { it.copy(showRsvpSection = checked) } }
                    )
                }

                // Section 4: Ceremony Timeline
                StudioSectionCard(title = "Celebration Schedule (${draft.events.size}/8)") {
                    draft.events.forEachIndexed { index, ev ->
                        Surface(
                            color = MaterialTheme.colorScheme.surfaceVariant,
                            shape = MaterialTheme.shapes.medium,
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                modifier = Modifier.padding(12.dp)
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(ev.title, style = MaterialTheme.typography.titleMedium)
                                    Text(
                                        "${ev.dateLabel} • ${ev.timeLabel}",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.primary
                                    )
                                    Text(
                                        ev.venue,
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                }
                                IconButton(
                                    onClick = { onRemoveEvent(index) },
                                    modifier = Modifier.testTag("remove_event_$index")
                                ) {
                                    Icon(
                                        imageVector = Icons.Filled.Delete,
                                        contentDescription = "Remove ceremony",
                                        tint = MaterialTheme.colorScheme.error
                                    )
                                }
                            }
                        }
                    }

                    OutlinedButton(
                        onClick = { showAddEventDialog = true },
                        enabled = draft.events.size < 8,
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(48.dp)
                            .testTag("add_ceremony_button")
                    ) {
                        Icon(Icons.Filled.Add, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("Add Ceremony (Haldi, Mehendi, Nikah, Reception)")
                    }
                }

                Spacer(modifier = Modifier.height(16.dp))
            }
        }
    }

    if (showAddEventDialog) {
        AddCeremonyDialog(
            defaultVenue = draft.primaryVenueName,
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
    Card(
        shape = MaterialTheme.shapes.large,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(
            verticalArrangement = Arrangement.spacedBy(12.dp),
            modifier = Modifier.padding(16.dp)
        ) {
            Text(
                text = title,
                style = MaterialTheme.typography.titleMedium,
                color = MaterialTheme.colorScheme.primary
            )
            content()
        }
    }
}

@Composable
private fun ToggleRow(
    title: String,
    subtitle: String,
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit
) {
    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween,
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(modifier = Modifier.weight(1f).padding(end = 12.dp)) {
            Text(title, style = MaterialTheme.typography.titleSmall)
            Text(subtitle, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        Switch(checked = checked, onCheckedChange = onCheckedChange)
    }
}

@Composable
private fun AddCeremonyDialog(
    defaultVenue: String,
    onAdd: (CeremonyEvent) -> Unit,
    onDismiss: () -> Unit
) {
    var title by remember { mutableStateOf("") }
    var dateLabel by remember { mutableStateOf("") }
    var timeLabel by remember { mutableStateOf("") }
    var venue by remember { mutableStateOf(defaultVenue) }
    var dressCode by remember { mutableStateOf("") }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Add Ceremony Event", style = MaterialTheme.typography.headlineSmall) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                OutlinedTextField(
                    value = title,
                    onValueChange = { title = it.take(80) },
                    label = { Text("Ceremony Title (e.g. Haldi)") },
                    singleLine = true
                )
                OutlinedTextField(
                    value = dateLabel,
                    onValueChange = { dateLabel = it.take(40) },
                    label = { Text("Date (e.g. 17 Dec 2026)") },
                    singleLine = true
                )
                OutlinedTextField(
                    value = timeLabel,
                    onValueChange = { timeLabel = it.take(30) },
                    label = { Text("Time (e.g. 11:00 AM)") },
                    singleLine = true
                )
                OutlinedTextField(
                    value = venue,
                    onValueChange = { venue = it.take(120) },
                    label = { Text("Venue Name") },
                    singleLine = true
                )
                OutlinedTextField(
                    value = dressCode,
                    onValueChange = { dressCode = it.take(60) },
                    label = { Text("Dress Code (Optional)") },
                    singleLine = true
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
                                dateLabel = dateLabel.trim().ifBlank { "Wedding Weekend" },
                                timeLabel = timeLabel.trim().ifBlank { "6:00 PM" },
                                venue = venue.trim().ifBlank { defaultVenue },
                                dressCode = dressCode.trim(),
                                mapQuery = venue.trim().ifBlank { defaultVenue }
                            )
                        )
                    }
                },
                shape = RoundedCornerShape(999.dp)
            ) {
                Text("Add Event")
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text("Cancel")
            }
        }
    )
}
