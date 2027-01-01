package com.example.ui.screens

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.expandVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.shrinkVertically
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
import androidx.compose.material.icons.rounded.AddCircleOutline
import androidx.compose.material.icons.rounded.AdminPanelSettings
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.CloudUpload
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.ExpandLess
import androidx.compose.material.icons.rounded.ExpandMore
import androidx.compose.material.icons.rounded.Visibility
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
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
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.data.AdminTemplatePreset
import com.example.data.OvidSiAdminPresetPack
import com.example.data.TemplateCulture
import com.example.data.WeddingTemplate
import com.example.ui.components.OvidSiOutlinedPillButton
import com.example.ui.components.OvidSiPrimaryPillButton
import com.example.ui.theme.templateDisplayFont

private data class PalettePreset(
    val label: String,
    val primaryHex: String,
    val accentHex: String,
    val surfaceHex: String
)

private val ADMIN_PALETTES = listOf(
    PalettePreset("Obsidian Plum", "#2B1B22", "#C6922E", "#FAF8F5"),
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
    "envelope" to "Wax Seal",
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
    "great_vibes" to "Calligraphy",
    "cormorant" to "Editorial"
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
                    color = MaterialTheme.colorScheme.surface,
                    shape = MaterialTheme.shapes.large,
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier.padding(16.dp)
                    ) {
                        Surface(
                            color = MaterialTheme.colorScheme.secondaryContainer,
                            shape = CircleShape,
                            modifier = Modifier.size(46.dp)
                        ) {
                            Box(contentAlignment = Alignment.Center) {
                                Icon(
                                    imageVector = Icons.Rounded.AdminPanelSettings,
                                    contentDescription = null,
                                    tint = MaterialTheme.colorScheme.onSecondaryContainer,
                                    modifier = Modifier.size(22.dp)
                                )
                            }
                        }
                        Spacer(modifier = Modifier.width(12.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "ADMIN STUDIO",
                                style = MaterialTheme.typography.labelSmall.copy(letterSpacing = 1.6.sp),
                                color = MaterialTheme.colorScheme.secondary
                            )
                            Text(
                                text = "Cloud Template Publisher",
                                style = MaterialTheme.typography.titleLarge,
                                color = MaterialTheme.colorScheme.onSurface,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                text = "Syncs live via Firebase with Fill-Once prefill.",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                    }
                }
            }

            // One-Tap Curated Indian & Modern Wedding Pack
            item {
                Card(
                    shape = MaterialTheme.shapes.large,
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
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
                                    text = "Curated Collection Pack",
                                    style = MaterialTheme.typography.titleLarge,
                                    color = MaterialTheme.colorScheme.onSurface,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Text(
                                    text = "$livePresetCount of ${presetPack.size} themes live in Firebase",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                            IconButton(
                                onClick = { showPresetCatalog = !showPresetCatalog },
                                modifier = Modifier.testTag("admin_toggle_presets_button")
                            ) {
                                Icon(
                                    imageVector = if (showPresetCatalog) Icons.Rounded.ExpandLess else Icons.Rounded.ExpandMore,
                                    contentDescription = if (showPresetCatalog) "Collapse" else "Expand"
                                )
                            }
                        }

                        OvidSiPrimaryPillButton(
                            text = when {
                                isSaving -> "Syncing to Firebase..."
                                remainingPresetCount == 0 -> "All ${presetPack.size} Templates Live"
                                else -> "Publish All $remainingPresetCount Templates"
                            },
                            icon = if (remainingPresetCount == 0) Icons.Rounded.CheckCircle else Icons.Rounded.CloudUpload,
                            onClick = onPublishAllPresets,
                            enabled = !isSaving && remainingPresetCount > 0,
                            height = 50.dp,
                            modifier = Modifier
                                .fillMaxWidth()
                                .testTag("admin_publish_all_presets_button")
                        )

                        AnimatedVisibility(
                            visible = showPresetCatalog,
                            enter = fadeIn() + expandVertically(),
                            exit = fadeOut() + shrinkVertically()
                        ) {
                            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                                presetPack.forEach { preset ->
                                    val isLive = preset.docId in publishedIds
                                    val swatch = remember(preset.primaryHex) {
                                        runCatching { Color(android.graphics.Color.parseColor(preset.primaryHex)) }
                                            .getOrDefault(Color(0xFF2B1B22))
                                    }
                                    val accent = remember(preset.accentHex) {
                                        runCatching { Color(android.graphics.Color.parseColor(preset.accentHex)) }
                                            .getOrDefault(Color(0xFFB6894A))
                                    }
                                    Surface(
                                        color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.55f),
                                        shape = MaterialTheme.shapes.medium,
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
                                                    .size(40.dp)
                                                    .clip(MaterialTheme.shapes.small)
                                                    .background(swatch)
                                            ) {
                                                Box(
                                                    modifier = Modifier
                                                        .padding(4.dp)
                                                        .size(9.dp)
                                                        .clip(CircleShape)
                                                        .background(accent)
                                                )
                                            }
                                            Spacer(modifier = Modifier.width(12.dp))
                                            Column(modifier = Modifier.weight(1f)) {
                                                Text(
                                                    text = preset.name,
                                                    style = MaterialTheme.typography.titleSmall,
                                                    fontFamily = templateDisplayFont(preset.fontStyle),
                                                    maxLines = 1,
                                                    overflow = TextOverflow.Ellipsis
                                                )
                                                Text(
                                                    text = "${preset.culture.label} • ${preset.tier.uppercase()}",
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
                                                            Icons.Rounded.CheckCircle,
                                                            contentDescription = null,
                                                            tint = MaterialTheme.colorScheme.onTertiaryContainer,
                                                            modifier = Modifier.size(13.dp)
                                                        )
                                                        Spacer(modifier = Modifier.width(4.dp))
                                                        Text(
                                                            text = "Live",
                                                            style = MaterialTheme.typography.labelSmall,
                                                            color = MaterialTheme.colorScheme.onTertiaryContainer,
                                                            maxLines = 1,
                                                            softWrap = false
                                                        )
                                                    }
                                                }
                                            } else {
                                                FilledTonalButton(
                                                    onClick = { onPublishPreset(preset) },
                                                    enabled = !isSaving,
                                                    shape = RoundedCornerShape(999.dp),
                                                    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 0.dp),
                                                    modifier = Modifier.height(34.dp)
                                                ) {
                                                    Text(
                                                        text = "Publish",
                                                        style = MaterialTheme.typography.labelSmall,
                                                        maxLines = 1,
                                                        softWrap = false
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
            }

            // Custom Cloud Template Builder
            item {
                Card(
                    shape = MaterialTheme.shapes.large,
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
                ) {
                    Column(
                        verticalArrangement = Arrangement.spacedBy(12.dp),
                        modifier = Modifier.padding(18.dp)
                    ) {
                        Text(
                            text = "Custom Cloud Template",
                            style = MaterialTheme.typography.titleLarge,
                            color = MaterialTheme.colorScheme.onSurface
                        )

                        OutlinedTextField(
                            value = name,
                            onValueChange = { name = it },
                            label = { Text("Template Title") },
                            placeholder = { Text("e.g. Banaras Ghat Royale") },
                            singleLine = true,
                            shape = MaterialTheme.shapes.small,
                            modifier = Modifier
                                .fillMaxWidth()
                                .testTag("admin_template_name_input")
                        )

                        OutlinedTextField(
                            value = subtitle,
                            onValueChange = { subtitle = it },
                            label = { Text("Subtitle") },
                            placeholder = { Text("e.g. Gilded temple arch with evening glow") },
                            singleLine = true,
                            shape = MaterialTheme.shapes.small,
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
                                    shape = RoundedCornerShape(999.dp),
                                    label = { Text(culture.label, maxLines = 1, softWrap = false) }
                                )
                            }
                        }

                        Text("Tier", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            FilterChip(
                                selected = selectedTier == "free",
                                onClick = { selectedTier = "free" },
                                shape = RoundedCornerShape(999.dp),
                                label = { Text("Free", maxLines = 1, softWrap = false) }
                            )
                            FilterChip(
                                selected = selectedTier == "pro",
                                onClick = { selectedTier = "pro" },
                                shape = RoundedCornerShape(999.dp),
                                label = { Text("OvidSi Pro", maxLines = 1, softWrap = false) }
                            )
                        }

                        Text("Palette", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            items(ADMIN_PALETTES) { preset ->
                                val isSel = selectedPalette == preset
                                val pCol = Color(android.graphics.Color.parseColor(preset.primaryHex))
                                val aCol = Color(android.graphics.Color.parseColor(preset.accentHex))
                                Surface(
                                    shape = RoundedCornerShape(999.dp),
                                    color = if (isSel) MaterialTheme.colorScheme.primaryContainer else MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.5f),
                                    border = BorderStroke(
                                        width = if (isSel) 1.5.dp else 1.dp,
                                        color = if (isSel) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.outline
                                    ),
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(999.dp))
                                        .clickable { selectedPalette = preset }
                                ) {
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp)
                                    ) {
                                        Box(modifier = Modifier.size(14.dp).clip(CircleShape).background(pCol))
                                        Spacer(modifier = Modifier.width(4.dp))
                                        Box(modifier = Modifier.size(10.dp).clip(CircleShape).background(aCol))
                                        Spacer(modifier = Modifier.width(6.dp))
                                        Text(preset.label, style = MaterialTheme.typography.labelSmall, maxLines = 1, softWrap = false)
                                    }
                                }
                            }
                        }

                        Text("Artwork Style", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            items(ARTWORK_OPTIONS) { (key, label) ->
                                FilterChip(
                                    selected = selectedArtwork == key,
                                    onClick = { selectedArtwork = key },
                                    shape = RoundedCornerShape(999.dp),
                                    label = { Text(label, maxLines = 1, softWrap = false) }
                                )
                            }
                        }

                        Text("Entrance Style", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            items(OPENING_OPTIONS) { (key, label) ->
                                FilterChip(
                                    selected = selectedOpening == key,
                                    onClick = { selectedOpening = key },
                                    shape = RoundedCornerShape(999.dp),
                                    label = { Text(label, maxLines = 1, softWrap = false) }
                                )
                            }
                        }

                        Text("Ambient Motion", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            items(AMBIENT_OPTIONS) { (key, label) ->
                                FilterChip(
                                    selected = selectedAmbient == key,
                                    onClick = { selectedAmbient = key },
                                    shape = RoundedCornerShape(999.dp),
                                    label = { Text(label, maxLines = 1, softWrap = false) }
                                )
                            }
                        }

                        Text("Display Font", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            items(FONT_OPTIONS) { (key, label) ->
                                FilterChip(
                                    selected = selectedFont == key,
                                    onClick = { selectedFont = key },
                                    shape = RoundedCornerShape(999.dp),
                                    label = {
                                        Text(
                                            text = label,
                                            fontFamily = templateDisplayFont(key),
                                            maxLines = 1,
                                            softWrap = false
                                        )
                                    }
                                )
                            }
                        }

                        Spacer(modifier = Modifier.height(4.dp))

                        OvidSiOutlinedPillButton(
                            text = "Publish Custom Template",
                            icon = Icons.Rounded.AddCircleOutline,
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
                            height = 48.dp,
                            modifier = Modifier
                                .fillMaxWidth()
                                .testTag("admin_publish_template_button")
                        )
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
                        color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.55f),
                        shape = MaterialTheme.shapes.medium,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier.padding(16.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.AutoAwesome,
                                contentDescription = null,
                                tint = MaterialTheme.colorScheme.secondary
                            )
                            Spacer(modifier = Modifier.width(12.dp))
                            Text(
                                text = "Tap 'Publish All ${presetPack.size} Templates' above to push the curated pack live to all users.",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                }
            } else {
                items(dynamicTemplates, key = { it.id }) { tpl ->
                    Card(
                        shape = MaterialTheme.shapes.medium,
                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                        modifier = Modifier.animateItem()
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(12.dp)
                        ) {
                            val swatch = runCatching {
                                Color(android.graphics.Color.parseColor(tpl.primaryHex))
                            }.getOrDefault(MaterialTheme.colorScheme.primary)
                            Box(
                                modifier = Modifier
                                    .size(40.dp)
                                    .clip(MaterialTheme.shapes.small)
                                    .background(swatch)
                            )
                            Spacer(modifier = Modifier.width(12.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = tpl.name,
                                    style = MaterialTheme.typography.titleSmall,
                                    fontFamily = templateDisplayFont(tpl.fontStyle),
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Text(
                                    text = "${tpl.culture.label} • ${tpl.tier.uppercase()}",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                            IconButton(onClick = { onPreviewTemplate(tpl) }) {
                                Icon(Icons.Rounded.Visibility, contentDescription = "Preview Template")
                            }
                            IconButton(onClick = { onDeleteTemplate(tpl.id) }) {
                                Icon(
                                    Icons.Rounded.DeleteOutline,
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
