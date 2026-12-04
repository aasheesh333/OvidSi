package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AddCircle
import androidx.compose.material.icons.filled.AdminPanelSettings
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.CloudUpload
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.ExpandLess
import androidx.compose.material.icons.filled.ExpandMore
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.data.AdminTemplatePreset
import com.example.data.OvidSiAdminPresetPack
import com.example.data.TemplateCulture
import com.example.data.WeddingTemplate
import com.example.ui.theme.templateDisplayFont

private data class PalettePreset(
    val label: String,
    val primaryHex: String,
    val accentHex: String,
    val surfaceHex: String
)

private val ADMIN_PALETTES = listOf(
    PalettePreset("Royal Maroon", "#5C1124", "#C6922E", "#FAF6F0"),
    PalettePreset("Sacred Saffron", "#7A2814", "#D49B35", "#FCF7EE"),
    PalettePreset("Emerald Noor", "#124935", "#C99A3B", "#F7F5EE"),
    PalettePreset("Midnight Kailash", "#1E2749", "#D2A85A", "#F6F5FA"),
    PalettePreset("Blush Peony", "#6E3546", "#B78B4B", "#FBF8F3"),
    PalettePreset("Peacock Teal", "#0E4A52", "#D7A43E", "#F5F9F7")
)

private val ARTWORK_OPTIONS = listOf(
    "royal_indian" to "Palace Arch",
    "nikah_heritage" to "Mughal Lantern",
    "ivory_floral" to "Botanical Floral",
    "destination_sunset" to "Sunset Resort"
)

private val OPENING_OPTIONS = listOf(
    "doors" to "Royal Doors",
    "arch" to "Temple Arch",
    "envelope" to "Wax Envelope",
    "curtain" to "Velvet Curtain"
)

private val AMBIENT_OPTIONS = listOf(
    "petals" to "Rose Petals",
    "gold_dust" to "Gold Dust",
    "starlight" to "Starlight",
    "none" to "Minimal Clean"
)

private val FONT_OPTIONS = listOf(
    "cinzel" to "Cinzel Royal",
    "playfair" to "Playfair Serif",
    "great_vibes" to "Calligraphy Script",
    "cormorant" to "Editorial Couture"
)

@Composable
fun AdminStudioScreen(
    dynamicTemplates: List<WeddingTemplate>,
    isSaving: Boolean,
    onPublishPreset: (AdminTemplatePreset) -> Unit,
    onPublishAllPresets: () -> Unit,
    onPublishTemplate: (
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
        onPublished: () -> Unit
    ) -> Unit,
    onPreviewTemplate: (WeddingTemplate) -> Unit,
    onDeleteTemplate: (String) -> Unit
) {
    var name by remember { mutableStateOf("") }
    var subtitle by remember { mutableStateOf("") }
    var selectedCulture by remember { mutableStateOf(TemplateCulture.SACRED_TEMPLE) }
    var selectedTier by remember { mutableStateOf("free") }
    var selectedPalette by remember { mutableStateOf(ADMIN_PALETTES.first()) }
    var selectedArtwork by remember { mutableStateOf("royal_indian") }
    var selectedOpening by remember { mutableStateOf("doors") }
    var selectedAmbient by remember { mutableStateOf("petals") }
    var selectedFont by remember { mutableStateOf("cinzel") }
    var showPresetCatalog by remember { mutableStateOf(true) }

    val publishedIds = remember(dynamicTemplates) { dynamicTemplates.map { it.id }.toSet() }
    val presetPack = OvidSiAdminPresetPack.presets
    val livePresetCount = remember(publishedIds) { presetPack.count { it.docId in publishedIds } }
    val remainingPresetCount = presetPack.size - livePresetCount

    Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.TopCenter) {
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .widthIn(max = 720.dp),
            contentPadding = PaddingValues(horizontal = 16.dp, vertical = 14.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            item {
                Surface(
                    color = MaterialTheme.colorScheme.primaryContainer,
                    shape = RoundedCornerShape(24.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier.padding(18.dp)
                    ) {
                        Surface(
                            color = MaterialTheme.colorScheme.primary,
                            shape = RoundedCornerShape(16.dp),
                            modifier = Modifier.size(48.dp)
                        ) {
                            Box(contentAlignment = Alignment.Center) {
                                Icon(
                                    imageVector = Icons.Filled.AdminPanelSettings,
                                    contentDescription = null,
                                    tint = MaterialTheme.colorScheme.onPrimary
                                )
                            }
                        }
                        Spacer(modifier = Modifier.width(14.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "OvidSi Admin Template Studio",
                                style = MaterialTheme.typography.titleLarge,
                                color = MaterialTheme.colorScheme.onPrimaryContainer
                            )
                            Text(
                                text = "Publish full Indian & modern wedding collections to Firebase in one tap — every template auto-prefills user details.",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onPrimaryContainer.copy(alpha = 0.85f)
                            )
                        }
                    }
                }
            }

            // One-Tap Curated Indian & Modern Wedding Pack (16 Ready Cloud Templates)
            item {
                Card(
                    shape = RoundedCornerShape(24.dp),
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)
                ) {
                    Column(
                        verticalArrangement = Arrangement.spacedBy(12.dp),
                        modifier = Modifier.padding(18.dp)
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween,
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = "Curated Wedding Collection Pack",
                                    style = MaterialTheme.typography.headlineSmall,
                                    color = MaterialTheme.colorScheme.primary
                                )
                                Text(
                                    text = "$livePresetCount / ${presetPack.size} themes live in Firebase • Rajwadi, Haldi, Sangeet, Marathi, Bengali, Gujarati, Punjabi, South Indian, Beach, Floral & Minimal",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                            IconButton(
                                onClick = { showPresetCatalog = !showPresetCatalog },
                                modifier = Modifier.testTag("admin_toggle_presets_button")
                            ) {
                                Icon(
                                    imageVector = if (showPresetCatalog) Icons.Filled.ExpandLess else Icons.Filled.ExpandMore,
                                    contentDescription = if (showPresetCatalog) "Collapse presets" else "Expand presets"
                                )
                            }
                        }

                        Button(
                            onClick = onPublishAllPresets,
                            enabled = !isSaving && remainingPresetCount > 0,
                            shape = RoundedCornerShape(999.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(52.dp)
                                .testTag("admin_publish_all_presets_button")
                        ) {
                            if (isSaving) {
                                CircularProgressIndicator(
                                    modifier = Modifier.size(18.dp),
                                    strokeWidth = 2.dp,
                                    color = MaterialTheme.colorScheme.onPrimary
                                )
                                Spacer(modifier = Modifier.width(8.dp))
                                Text("Syncing to Firebase...")
                            } else if (remainingPresetCount == 0) {
                                Icon(Icons.Filled.CheckCircle, contentDescription = null, modifier = Modifier.size(18.dp))
                                Spacer(modifier = Modifier.width(8.dp))
                                Text("All ${presetPack.size} Curated Templates Live")
                            } else {
                                Icon(Icons.Filled.CloudUpload, contentDescription = null, modifier = Modifier.size(18.dp))
                                Spacer(modifier = Modifier.width(8.dp))
                                Text("Publish All $remainingPresetCount Templates to Firebase")
                            }
                        }

                        if (showPresetCatalog) {
                            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                                presetPack.forEach { preset ->
                                    val isLive = preset.docId in publishedIds
                                    val swatch = remember(preset.primaryHex) {
                                        runCatching { Color(android.graphics.Color.parseColor(preset.primaryHex)) }
                                            .getOrDefault(Color(0xFF5C1124))
                                    }
                                    val accent = remember(preset.accentHex) {
                                        runCatching { Color(android.graphics.Color.parseColor(preset.accentHex)) }
                                            .getOrDefault(Color(0xFFC6922E))
                                    }
                                    Surface(
                                        color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.45f),
                                        shape = RoundedCornerShape(18.dp),
                                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .testTag("admin_preset_${preset.docId}")
                                    ) {
                                        Row(
                                            verticalAlignment = Alignment.CenterVertically,
                                            modifier = Modifier.padding(12.dp)
                                        ) {
                                            Box(
                                                contentAlignment = Alignment.BottomEnd,
                                                modifier = Modifier
                                                    .size(42.dp)
                                                    .clip(RoundedCornerShape(12.dp))
                                                    .background(swatch)
                                            ) {
                                                Box(
                                                    modifier = Modifier
                                                        .padding(4.dp)
                                                        .size(10.dp)
                                                        .clip(CircleShape)
                                                        .background(accent)
                                                )
                                            }
                                            Spacer(modifier = Modifier.width(12.dp))
                                            Column(modifier = Modifier.weight(1f)) {
                                                Text(
                                                    text = preset.name,
                                                    style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.SemiBold),
                                                    fontFamily = templateDisplayFont(preset.fontStyle),
                                                    maxLines = 1,
                                                    overflow = TextOverflow.Ellipsis
                                                )
                                                Text(
                                                    text = "${preset.culture.label} • ${preset.tier.uppercase()} • ${preset.openingStyle}",
                                                    style = MaterialTheme.typography.labelSmall,
                                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                                    maxLines = 1,
                                                    overflow = TextOverflow.Ellipsis
                                                )
                                            }
                                            Spacer(modifier = Modifier.width(8.dp))
                                            if (isLive) {
                                                Surface(
                                                    color = MaterialTheme.colorScheme.tertiaryContainer,
                                                    shape = RoundedCornerShape(999.dp)
                                                ) {
                                                    Row(
                                                        verticalAlignment = Alignment.CenterVertically,
                                                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp)
                                                    ) {
                                                        Icon(
                                                            Icons.Filled.CheckCircle,
                                                            contentDescription = null,
                                                            tint = MaterialTheme.colorScheme.onTertiaryContainer,
                                                            modifier = Modifier.size(14.dp)
                                                        )
                                                        Spacer(modifier = Modifier.width(4.dp))
                                                        Text(
                                                            text = "Live",
                                                            style = MaterialTheme.typography.labelSmall,
                                                            color = MaterialTheme.colorScheme.onTertiaryContainer
                                                        )
                                                    }
                                                }
                                            } else {
                                                FilledTonalButton(
                                                    onClick = { onPublishPreset(preset) },
                                                    enabled = !isSaving,
                                                    shape = RoundedCornerShape(999.dp),
                                                    contentPadding = PaddingValues(horizontal = 14.dp, vertical = 6.dp),
                                                    modifier = Modifier.height(36.dp)
                                                ) {
                                                    Text("Publish", style = MaterialTheme.typography.labelSmall)
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }

            // Custom Cloud Template Builder
            item {
                Card(
                    shape = RoundedCornerShape(24.dp),
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)
                ) {
                    Column(
                        verticalArrangement = Arrangement.spacedBy(14.dp),
                        modifier = Modifier.padding(18.dp)
                    ) {
                        Text(
                            text = "Create Custom Cloud Template",
                            style = MaterialTheme.typography.headlineSmall,
                            color = MaterialTheme.colorScheme.primary
                        )

                        OutlinedTextField(
                            value = name,
                            onValueChange = { name = it },
                            label = { Text("Template Title") },
                            placeholder = { Text("e.g. Banaras Ghat Royale") },
                            singleLine = true,
                            shape = RoundedCornerShape(14.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .testTag("admin_template_name_input")
                        )

                        OutlinedTextField(
                            value = subtitle,
                            onValueChange = { subtitle = it },
                            label = { Text("Editorial Subtitle") },
                            placeholder = { Text("e.g. Gilded temple silhouettes with twilight diyas") },
                            singleLine = true,
                            shape = RoundedCornerShape(14.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .testTag("admin_template_subtitle_input")
                        )

                        Text("Category", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            items(TemplateCulture.entries.filter { it != TemplateCulture.ALL }) { culture ->
                                FilterChip(
                                    selected = selectedCulture == culture,
                                    onClick = { selectedCulture = culture },
                                    label = { Text(culture.label) }
                                )
                            }
                        }

                        Text("Tier", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            FilterChip(
                                selected = selectedTier == "free",
                                onClick = { selectedTier = "free" },
                                label = { Text("Free (Rewarded Ad)") }
                            )
                            FilterChip(
                                selected = selectedTier == "pro",
                                onClick = { selectedTier = "pro" },
                                label = { Text("OvidSi Pro") }
                            )
                        }

                        Text("Color Palette", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        LazyRow(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            items(ADMIN_PALETTES) { preset ->
                                val isSel = selectedPalette == preset
                                val pCol = Color(android.graphics.Color.parseColor(preset.primaryHex))
                                val aCol = Color(android.graphics.Color.parseColor(preset.accentHex))
                                Surface(
                                    shape = RoundedCornerShape(16.dp),
                                    color = if (isSel) MaterialTheme.colorScheme.primaryContainer else MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.5f),
                                    border = BorderStroke(
                                        width = if (isSel) 2.dp else 1.dp,
                                        color = if (isSel) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.outlineVariant
                                    ),
                                    modifier = Modifier.clickable { selectedPalette = preset }
                                ) {
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp)
                                    ) {
                                        Box(
                                            modifier = Modifier
                                                .size(16.dp)
                                                .clip(CircleShape)
                                                .background(pCol)
                                        )
                                        Spacer(modifier = Modifier.width(4.dp))
                                        Box(
                                            modifier = Modifier
                                                .size(12.dp)
                                                .clip(CircleShape)
                                                .background(aCol)
                                        )
                                        Spacer(modifier = Modifier.width(8.dp))
                                        Text(preset.label, style = MaterialTheme.typography.labelMedium)
                                    }
                                }
                            }
                        }

                        Text("Hero Artwork Style", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            items(ARTWORK_OPTIONS) { (key, label) ->
                                FilterChip(
                                    selected = selectedArtwork == key,
                                    onClick = { selectedArtwork = key },
                                    label = { Text(label) }
                                )
                            }
                        }

                        Text("Opening Animation", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            items(OPENING_OPTIONS) { (key, label) ->
                                FilterChip(
                                    selected = selectedOpening == key,
                                    onClick = { selectedOpening = key },
                                    label = { Text(label) }
                                )
                            }
                        }

                        Text("Ambient Motion", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            items(AMBIENT_OPTIONS) { (key, label) ->
                                FilterChip(
                                    selected = selectedAmbient == key,
                                    onClick = { selectedAmbient = key },
                                    label = { Text(label) }
                                )
                            }
                        }

                        Text("Display Font", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            items(FONT_OPTIONS) { (key, label) ->
                                FilterChip(
                                    selected = selectedFont == key,
                                    onClick = { selectedFont = key },
                                    label = {
                                        Text(
                                            text = label,
                                            fontFamily = templateDisplayFont(key)
                                        )
                                    }
                                )
                            }
                        }

                        Spacer(modifier = Modifier.height(4.dp))

                        OutlinedButton(
                            onClick = {
                                if (name.trim().length >= 2) {
                                    onPublishTemplate(
                                        name.trim(),
                                        subtitle.trim().ifBlank { "Bespoke OvidSi royal celebration design" },
                                        selectedCulture,
                                        selectedTier,
                                        selectedArtwork,
                                        selectedPalette.primaryHex,
                                        selectedPalette.accentHex,
                                        selectedPalette.surfaceHex,
                                        selectedOpening,
                                        selectedAmbient,
                                        selectedFont
                                    ) {
                                        name = ""
                                        subtitle = ""
                                    }
                                }
                            },
                            enabled = !isSaving && name.trim().length >= 2,
                            shape = RoundedCornerShape(999.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(50.dp)
                                .testTag("admin_publish_template_button")
                        ) {
                            Icon(Icons.Filled.AddCircle, contentDescription = null, modifier = Modifier.size(18.dp))
                            Spacer(modifier = Modifier.width(8.dp))
                            Text("Publish Custom Template")
                        }
                    }
                }
            }

            item {
                Text(
                    text = "Live Cloud Templates (${dynamicTemplates.size})",
                    style = MaterialTheme.typography.titleMedium,
                    color = MaterialTheme.colorScheme.onBackground
                )
            }

            if (dynamicTemplates.isEmpty()) {
                item {
                    Surface(
                        color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.5f),
                        shape = RoundedCornerShape(20.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier.padding(18.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Filled.AutoAwesome,
                                contentDescription = null,
                                tint = MaterialTheme.colorScheme.secondary
                            )
                            Spacer(modifier = Modifier.width(12.dp))
                            Text(
                                text = "Tap 'Publish All ${presetPack.size} Templates to Firebase' above to push the entire curated collection live for all OvidSi users.",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                }
            } else {
                items(dynamicTemplates, key = { it.id }) { tpl ->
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
                            val swatch = runCatching {
                                Color(android.graphics.Color.parseColor(tpl.primaryHex))
                            }.getOrDefault(MaterialTheme.colorScheme.primary)
                            Box(
                                modifier = Modifier
                                    .size(44.dp)
                                    .clip(RoundedCornerShape(14.dp))
                                    .background(swatch)
                            )
                            Spacer(modifier = Modifier.width(12.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = tpl.name,
                                    style = MaterialTheme.typography.titleMedium,
                                    fontFamily = templateDisplayFont(tpl.fontStyle)
                                )
                                Text(
                                    text = "${tpl.culture.label} • ${tpl.tier.uppercase()} • ${tpl.defaultOpeningStyle}",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                            IconButton(onClick = { onPreviewTemplate(tpl) }) {
                                Icon(Icons.Filled.Visibility, contentDescription = "Preview Template")
                            }
                            IconButton(onClick = { onDeleteTemplate(tpl.id) }) {
                                Icon(
                                    Icons.Filled.Delete,
                                    contentDescription = "Delete Template",
                                    tint = MaterialTheme.colorScheme.error
                                )
                            }
                        }
                    }
                }
            }

            item { Spacer(modifier = Modifier.height(24.dp)) }
        }
    }
}
