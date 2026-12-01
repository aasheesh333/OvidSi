package com.example.ui.screens

import androidx.compose.animation.animateContentSize
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.spring
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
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
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Tune
import androidx.compose.material.icons.filled.Verified
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material.icons.filled.WorkspacePremium
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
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
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.data.TemplateCulture
import com.example.data.UserAccount
import com.example.data.WeddingInvitation
import com.example.data.WeddingTemplate
import com.example.ui.theme.templateDisplayFont

@Composable
fun TemplateGalleryScreen(
    templates: List<WeddingTemplate>,
    activeProfile: WeddingInvitation,
    hasCustomizedProfile: Boolean,
    account: UserAccount,
    isTemplateUnlocked: (WeddingTemplate) -> Boolean,
    onEditWeddingProfileOnce: () -> Unit,
    onPreviewTemplate: (WeddingTemplate) -> Unit,
    onCustomizeTemplate: (WeddingTemplate) -> Unit,
    onLockedTemplateClick: (WeddingTemplate) -> Unit
) {
    var selectedCulture by remember { mutableStateOf(TemplateCulture.ALL) }
    var selectedTier by remember { mutableStateOf("all") } // "all", "free", "pro"

    val featuredTemplates = remember(templates) {
        templates.filter { it.isAdminDynamic || it.collectionBadge == "Royale" || it.collectionBadge == "Signature" }.take(8)
    }

    val filteredTemplates = remember(templates, selectedCulture, selectedTier) {
        templates.filter { tpl ->
            val cultureMatch = selectedCulture == TemplateCulture.ALL || tpl.culture == selectedCulture
            val tierMatch = selectedTier == "all" || tpl.tier == selectedTier
            cultureMatch && tierMatch
        }
    }

    val (firstCoupleName, secondCoupleName) = activeProfile.displayCouplePair()
    val cleanSlug = WeddingInvitation.sanitizeSlug(
        activeProfile.slug.ifBlank { "$firstCoupleName-$secondCoupleName" }
    ).ifBlank { "ananya-rohan" }

    Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.TopCenter) {
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .widthIn(max = 760.dp)
                .animateContentSize(animationSpec = spring(stiffness = Spring.StiffnessLow)),
            contentPadding = PaddingValues(bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            // Editorial Header & Account Tier Indicator
            item {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp)
                        .padding(top = 6.dp)
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "OVIDSI ATELIER",
                                style = MaterialTheme.typography.labelSmall.copy(letterSpacing = 2.sp),
                                color = MaterialTheme.colorScheme.secondary
                            )
                            Spacer(modifier = Modifier.height(2.dp))
                            Text(
                                text = "Wedding Page Designs",
                                style = MaterialTheme.typography.headlineLarge,
                                color = MaterialTheme.colorScheme.onBackground
                            )
                        }
                        Surface(
                            color = if (account.proActive) MaterialTheme.colorScheme.tertiaryContainer
                            else MaterialTheme.colorScheme.secondaryContainer,
                            shape = RoundedCornerShape(999.dp)
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp)
                            ) {
                                Icon(
                                    imageVector = if (account.proActive) Icons.Filled.Verified else Icons.Filled.AutoAwesome,
                                    contentDescription = null,
                                    tint = if (account.proActive) MaterialTheme.colorScheme.onTertiaryContainer
                                    else MaterialTheme.colorScheme.onSecondaryContainer,
                                    modifier = Modifier.size(14.dp)
                                )
                                Spacer(modifier = Modifier.width(6.dp))
                                Text(
                                    text = if (account.proActive) "Pro Active" else "${templates.size} Themes",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = if (account.proActive) MaterialTheme.colorScheme.onTertiaryContainer
                                    else MaterialTheme.colorScheme.onSecondaryContainer
                                )
                            }
                        }
                    }

                    Spacer(modifier = Modifier.height(14.dp))

                    // Fill-Once Auto-Prefill Quick Profile Card
                    Surface(
                        color = MaterialTheme.colorScheme.surface,
                        shape = RoundedCornerShape(22.dp),
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                        tonalElevation = 1.dp,
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(22.dp))
                            .clickable(onClick = onEditWeddingProfileOnce)
                            .testTag("fill_once_profile_banner")
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier.padding(horizontal = 16.dp, vertical = 14.dp)
                        ) {
                            Surface(
                                color = MaterialTheme.colorScheme.primaryContainer,
                                shape = CircleShape,
                                modifier = Modifier.size(44.dp)
                            ) {
                                Box(contentAlignment = Alignment.Center) {
                                    Icon(
                                        imageVector = Icons.Filled.Tune,
                                        contentDescription = null,
                                        tint = MaterialTheme.colorScheme.primary,
                                        modifier = Modifier.size(20.dp)
                                    )
                                }
                            }
                            Spacer(modifier = Modifier.width(12.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = if (hasCustomizedProfile) {
                                        "$firstCoupleName & $secondCoupleName • Auto-Prefill Active"
                                    } else {
                                        "Fill Details Once — Prefills Every Template"
                                    },
                                    style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.SemiBold),
                                    color = MaterialTheme.colorScheme.onSurface,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Text(
                                    text = "$cleanSlug.ovidsi.com • ${activeProfile.weddingDateLabel}",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                            Surface(
                                color = MaterialTheme.colorScheme.primary,
                                shape = RoundedCornerShape(999.dp)
                            ) {
                                Text(
                                    text = if (hasCustomizedProfile) "Edit" else "Setup",
                                    style = MaterialTheme.typography.labelMedium,
                                    color = MaterialTheme.colorScheme.onPrimary,
                                    modifier = Modifier.padding(horizontal = 14.dp, vertical = 8.dp)
                                )
                            }
                        }
                    }
                }
            }

            // Featured Editorial Horizontal Showcase
            item {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween,
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp)
                    ) {
                        Text(
                            text = "Signature Collections",
                            style = MaterialTheme.typography.titleLarge,
                            color = MaterialTheme.colorScheme.onBackground
                        )
                        Text(
                            text = "Swipe to explore",
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                    LazyRow(
                        contentPadding = PaddingValues(horizontal = 16.dp),
                        horizontalArrangement = Arrangement.spacedBy(14.dp)
                    ) {
                        items(featuredTemplates, key = { "feat_${it.id}" }) { tpl ->
                            FeaturedTemplateCard(
                                template = tpl,
                                couplePreview = "$firstCoupleName & $secondCoupleName",
                                isUnlocked = isTemplateUnlocked(tpl),
                                onClick = { onPreviewTemplate(tpl) }
                            )
                        }
                    }
                }
            }

            // Culture Filter Pills
            item {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    LazyRow(
                        contentPadding = PaddingValues(horizontal = 16.dp),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        items(TemplateCulture.entries) { culture ->
                            FilterChip(
                                selected = selectedCulture == culture,
                                onClick = { selectedCulture = culture },
                                shape = RoundedCornerShape(999.dp),
                                label = { Text(culture.label) },
                                colors = FilterChipDefaults.filterChipColors(
                                    selectedContainerColor = MaterialTheme.colorScheme.primary,
                                    selectedLabelColor = MaterialTheme.colorScheme.onPrimary
                                ),
                                modifier = Modifier.testTag("filter_culture_${culture.name.lowercase()}")
                            )
                        }
                    }

                    Row(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp)
                    ) {
                        listOf("all" to "All (${filteredTemplates.size})", "free" to "Free", "pro" to "Pro").forEach { (key, label) ->
                            FilterChip(
                                selected = selectedTier == key,
                                onClick = { selectedTier = key },
                                shape = RoundedCornerShape(999.dp),
                                label = { Text(label) },
                                modifier = Modifier.testTag("filter_tier_$key")
                            )
                        }
                    }
                }
            }

            // Template Cards List
            items(filteredTemplates, key = { it.id }) { template ->
                val unlocked = isTemplateUnlocked(template)
                TemplateShowcaseCard(
                    template = template,
                    couplePreview = "$firstCoupleName & $secondCoupleName",
                    isUnlocked = unlocked,
                    onPreview = { onPreviewTemplate(template) },
                    onCustomize = {
                        if (unlocked) onCustomizeTemplate(template)
                        else onLockedTemplateClick(template)
                    },
                    modifier = Modifier.padding(horizontal = 16.dp)
                )
            }
        }
    }
}

@Composable
private fun FeaturedTemplateCard(
    template: WeddingTemplate,
    couplePreview: String,
    isUnlocked: Boolean,
    onClick: () -> Unit
) {
    val primaryTint = remember(template.primaryHex) {
        runCatching { Color(android.graphics.Color.parseColor(template.primaryHex)) }
            .getOrDefault(Color(0xFF5C1124))
    }
    val accentTint = remember(template.accentHex) {
        runCatching { Color(android.graphics.Color.parseColor(template.accentHex)) }
            .getOrDefault(Color(0xFFC6922E))
    }

    Card(
        shape = RoundedCornerShape(26.dp),
        border = BorderStroke(1.dp, accentTint.copy(alpha = 0.45f)),
        elevation = CardDefaults.cardElevation(defaultElevation = 2.dp),
        modifier = Modifier
            .width(232.dp)
            .height(286.dp)
            .clip(RoundedCornerShape(26.dp))
            .clickable(onClick = onClick)
            .testTag("featured_card_${template.id}")
    ) {
        Box(modifier = Modifier.fillMaxSize()) {
            Image(
                painter = painterResource(id = template.artworkRes),
                contentDescription = template.name,
                contentScale = ContentScale.Crop,
                modifier = Modifier.fillMaxSize()
            )
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(
                        Brush.verticalGradient(
                            colors = listOf(
                                primaryTint.copy(alpha = 0.35f),
                                primaryTint.copy(alpha = 0.15f),
                                primaryTint.copy(alpha = 0.90f)
                            )
                        )
                    )
            )
            Row(
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(12.dp)
                    .align(Alignment.TopCenter)
            ) {
                Surface(
                    color = Color(0xCC18080D),
                    shape = RoundedCornerShape(999.dp)
                ) {
                    Text(
                        text = template.collectionBadge,
                        style = MaterialTheme.typography.labelSmall,
                        color = Color(0xFFF6DFAB),
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
                    )
                }
                if (template.tier == "pro" && !isUnlocked) {
                    Surface(
                        color = accentTint,
                        shape = CircleShape,
                        modifier = Modifier.size(28.dp)
                    ) {
                        Box(contentAlignment = Alignment.Center) {
                            Icon(
                                imageVector = Icons.Filled.WorkspacePremium,
                                contentDescription = "Pro",
                                tint = Color(0xFF1F0C05),
                                modifier = Modifier.size(16.dp)
                            )
                        }
                    }
                }
            }

            Column(
                modifier = Modifier
                    .align(Alignment.BottomStart)
                    .padding(16.dp)
            ) {
                Text(
                    text = couplePreview,
                    style = MaterialTheme.typography.labelSmall,
                    color = Color(0xFFF6DFAB),
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Spacer(modifier = Modifier.height(2.dp))
                Text(
                    text = template.name,
                    style = MaterialTheme.typography.headlineSmall,
                    fontFamily = templateDisplayFont(template.fontStyle),
                    color = Color(0xFFFFFBF4),
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = template.culture.label,
                    style = MaterialTheme.typography.bodySmall,
                    color = Color(0xFFEBDCD3)
                )
            }
        }
    }
}

@Composable
private fun TemplateShowcaseCard(
    template: WeddingTemplate,
    couplePreview: String,
    isUnlocked: Boolean,
    onPreview: () -> Unit,
    onCustomize: () -> Unit,
    modifier: Modifier = Modifier
) {
    val isProLocked = template.tier == "pro" && !isUnlocked
    val primaryTint = remember(template.primaryHex) {
        runCatching { Color(android.graphics.Color.parseColor(template.primaryHex)) }
            .getOrDefault(Color(0xFF5C1124))
    }
    val accentTint = remember(template.accentHex) {
        runCatching { Color(android.graphics.Color.parseColor(template.accentHex)) }
            .getOrDefault(Color(0xFFC6922E))
    }

    Card(
        shape = RoundedCornerShape(26.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
        elevation = CardDefaults.cardElevation(defaultElevation = 1.dp),
        modifier = modifier
            .fillMaxWidth()
            .testTag("template_card_${template.id}")
    ) {
        Column {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(206.dp)
                    .clickable(onClick = onPreview)
            ) {
                Image(
                    painter = painterResource(id = template.artworkRes),
                    contentDescription = template.name,
                    contentScale = ContentScale.Crop,
                    modifier = Modifier.fillMaxSize()
                )
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(
                            Brush.verticalGradient(
                                colors = listOf(
                                    primaryTint.copy(alpha = 0.28f),
                                    primaryTint.copy(alpha = 0.14f),
                                    primaryTint.copy(alpha = 0.86f)
                                )
                            )
                        )
                )

                // Top badges
                Row(
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(14.dp)
                        .align(Alignment.TopCenter)
                ) {
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        Surface(
                            color = Color(0xB818080D),
                            shape = RoundedCornerShape(999.dp)
                        ) {
                            Text(
                                text = template.culture.label,
                                style = MaterialTheme.typography.labelSmall,
                                color = Color(0xFFFFF8EE),
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp)
                            )
                        }
                        Surface(
                            color = Color(0xCC241016),
                            shape = RoundedCornerShape(999.dp),
                            border = BorderStroke(0.75.dp, accentTint.copy(alpha = 0.6f))
                        ) {
                            Text(
                                text = template.collectionBadge,
                                style = MaterialTheme.typography.labelSmall,
                                color = Color(0xFFF6DFAB),
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp)
                            )
                        }
                    }

                    Surface(
                        color = when {
                            template.tier == "free" -> MaterialTheme.colorScheme.tertiaryContainer
                            isUnlocked -> MaterialTheme.colorScheme.tertiary
                            else -> MaterialTheme.colorScheme.secondaryContainer
                        },
                        shape = RoundedCornerShape(999.dp)
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp)
                        ) {
                            Icon(
                                imageVector = when {
                                    template.tier == "free" -> Icons.Filled.AutoAwesome
                                    isUnlocked -> Icons.Filled.Verified
                                    else -> Icons.Filled.WorkspacePremium
                                },
                                contentDescription = null,
                                tint = when {
                                    template.tier == "free" -> MaterialTheme.colorScheme.onTertiaryContainer
                                    isUnlocked -> MaterialTheme.colorScheme.onTertiary
                                    else -> MaterialTheme.colorScheme.onSecondaryContainer
                                },
                                modifier = Modifier.size(13.dp)
                            )
                            Spacer(modifier = Modifier.width(4.dp))
                            Text(
                                text = when {
                                    template.tier == "free" -> "Free"
                                    isUnlocked -> "Pro Unlocked"
                                    else -> "Pro"
                                },
                                style = MaterialTheme.typography.labelSmall,
                                color = when {
                                    template.tier == "free" -> MaterialTheme.colorScheme.onTertiaryContainer
                                    isUnlocked -> MaterialTheme.colorScheme.onTertiary
                                    else -> MaterialTheme.colorScheme.onSecondaryContainer
                                }
                            )
                        }
                    }
                }

                // Bottom Typography Preview Overlay
                Column(
                    modifier = Modifier
                        .align(Alignment.BottomStart)
                        .padding(16.dp)
                ) {
                    Text(
                        text = couplePreview,
                        style = MaterialTheme.typography.labelMedium,
                        color = Color(0xFFF6DFAB)
                    )
                    Text(
                        text = template.name,
                        style = MaterialTheme.typography.headlineMedium,
                        fontFamily = templateDisplayFont(template.fontStyle),
                        color = Color(0xFFFFFDF9)
                    )
                }
            }

            Column(modifier = Modifier.padding(16.dp)) {
                Text(
                    text = template.subtitle,
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )

                Spacer(modifier = Modifier.height(10.dp))

                Row(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    val openingChip = when (template.defaultOpeningStyle) {
                        "envelope" -> "Wax Envelope"
                        "curtain" -> "Velvet Curtain"
                        "arch" -> "Temple Arch"
                        else -> "Royal Doors"
                    }
                    val particleChip = when (template.ambientEffect) {
                        "petals" -> "Floating Petals"
                        "gold_dust" -> "Gold Shimmer"
                        "starlight" -> "Starlight Glow"
                        else -> "Minimal Editorial"
                    }
                    MiniMetaBadge(openingChip)
                    MiniMetaBadge(particleChip)
                }

                Spacer(modifier = Modifier.height(14.dp))

                Row(
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    OutlinedButton(
                        onClick = onPreview,
                        shape = RoundedCornerShape(999.dp),
                        modifier = Modifier
                            .weight(1f)
                            .height(48.dp)
                            .testTag("preview_template_${template.id}")
                    ) {
                        Icon(Icons.Filled.Visibility, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("Live Preview")
                    }

                    if (isProLocked) {
                        FilledTonalButton(
                            onClick = onCustomize,
                            shape = RoundedCornerShape(999.dp),
                            modifier = Modifier
                                .weight(1f)
                                .height(48.dp)
                                .testTag("customize_template_${template.id}")
                        ) {
                            Icon(Icons.Filled.Lock, contentDescription = null, modifier = Modifier.size(17.dp))
                            Spacer(modifier = Modifier.width(6.dp))
                            Text("Pro Account")
                        }
                    } else {
                        Button(
                            onClick = onCustomize,
                            shape = RoundedCornerShape(999.dp),
                            modifier = Modifier
                                .weight(1f)
                                .height(48.dp)
                                .testTag("customize_template_${template.id}")
                        ) {
                            Icon(Icons.Filled.Edit, contentDescription = null, modifier = Modifier.size(17.dp))
                            Spacer(modifier = Modifier.width(6.dp))
                            Text("Customize")
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun MiniMetaBadge(text: String) {
    Surface(
        color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.75f),
        shape = RoundedCornerShape(999.dp)
    ) {
        Text(
            text = text,
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
        )
    }
}
