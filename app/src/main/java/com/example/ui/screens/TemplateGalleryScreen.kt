package com.example.ui.screens

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.spring
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.snapping.rememberSnapFlingBehavior
import androidx.compose.foundation.interaction.MutableInteractionSource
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
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.ChevronRight
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.Tune
import androidx.compose.material.icons.rounded.Verified
import androidx.compose.material.icons.rounded.Visibility
import androidx.compose.material.icons.rounded.WorkspacePremium
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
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
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.data.TemplateCulture
import com.example.data.UserAccount
import com.example.data.WeddingInvitation
import com.example.data.WeddingTemplate
import com.example.ui.components.OvidSiOutlinedPillButton
import com.example.ui.components.OvidSiPrimaryPillButton
import com.example.ui.components.OvidSiTonalPillButton
import com.example.ui.components.SmoothEntrance
import com.example.ui.components.springPressScale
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
    var selectedTier by remember { mutableStateOf("all") }

    val featuredTemplates = remember(templates) {
        templates.filter {
            it.isAdminDynamic || it.collectionBadge == "Royale" || it.collectionBadge == "Signature"
        }.take(10)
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

    val carouselState = rememberLazyListState()
    val carouselSnap = rememberSnapFlingBehavior(lazyListState = carouselState)

    Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.TopCenter) {
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .widthIn(max = 760.dp),
            contentPadding = PaddingValues(top = 8.dp, bottom = 32.dp),
            verticalArrangement = Arrangement.spacedBy(18.dp)
        ) {
            // 1. Serene Editorial Header + Fill-Once Profile Bar
            item(key = "gallery_header") {
                SmoothEntrance(delayMillis = 0) {
                    Column(
                        verticalArrangement = Arrangement.spacedBy(14.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp)
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween,
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = "CURATED COLLECTION",
                                    style = MaterialTheme.typography.labelSmall.copy(letterSpacing = 1.8.sp),
                                    color = MaterialTheme.colorScheme.secondary,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Spacer(modifier = Modifier.height(2.dp))
                                Text(
                                    text = "Wedding Invitations",
                                    style = MaterialTheme.typography.headlineLarge,
                                    color = MaterialTheme.colorScheme.onBackground,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                            Spacer(modifier = Modifier.width(12.dp))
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
                                        imageVector = if (account.proActive) Icons.Rounded.Verified else Icons.Rounded.AutoAwesome,
                                        contentDescription = null,
                                        tint = if (account.proActive) MaterialTheme.colorScheme.onTertiaryContainer
                                        else MaterialTheme.colorScheme.onSecondaryContainer,
                                        modifier = Modifier.size(14.dp)
                                    )
                                    Spacer(modifier = Modifier.width(5.dp))
                                    Text(
                                        text = if (account.proActive) "Pro" else "${templates.size} Themes",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = if (account.proActive) MaterialTheme.colorScheme.onTertiaryContainer
                                        else MaterialTheme.colorScheme.onSecondaryContainer,
                                        maxLines = 1,
                                        softWrap = false
                                    )
                                }
                            }
                        }

                        // Fill-Once Profile Pill (Guaranteed Single-Line Ellipsis, Zero Overflow)
                        val bannerInteraction = remember { MutableInteractionSource() }
                        Surface(
                            color = MaterialTheme.colorScheme.surface,
                            shape = MaterialTheme.shapes.medium,
                            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                            modifier = Modifier
                                .fillMaxWidth()
                                .springPressScale(bannerInteraction, pressedScale = 0.985f)
                                .clip(MaterialTheme.shapes.medium)
                                .clickable(
                                    interactionSource = bannerInteraction,
                                    indication = androidx.compose.material3.ripple(),
                                    onClick = onEditWeddingProfileOnce
                                )
                                .testTag("fill_once_profile_banner")
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                modifier = Modifier.padding(horizontal = 14.dp, vertical = 12.dp)
                            ) {
                                Surface(
                                    color = MaterialTheme.colorScheme.secondaryContainer,
                                    shape = CircleShape,
                                    modifier = Modifier.size(40.dp)
                                ) {
                                    Box(contentAlignment = Alignment.Center) {
                                        Icon(
                                            imageVector = Icons.Rounded.Tune,
                                            contentDescription = null,
                                            tint = MaterialTheme.colorScheme.onSecondaryContainer,
                                            modifier = Modifier.size(19.dp)
                                        )
                                    }
                                }
                                Spacer(modifier = Modifier.width(12.dp))
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = if (hasCustomizedProfile) {
                                            "$firstCoupleName & $secondCoupleName"
                                        } else {
                                            "Fill Details Once for All Themes"
                                        },
                                        style = MaterialTheme.typography.titleSmall,
                                        color = MaterialTheme.colorScheme.onSurface,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Spacer(modifier = Modifier.height(1.dp))
                                    Text(
                                        text = "$cleanSlug.ovidsi.com • ${activeProfile.weddingDateLabel}",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }
                                Spacer(modifier = Modifier.width(8.dp))
                                Icon(
                                    imageVector = Icons.Rounded.ChevronRight,
                                    contentDescription = "Edit Wedding Details",
                                    tint = MaterialTheme.colorScheme.onSurfaceVariant,
                                    modifier = Modifier.size(20.dp)
                                )
                            }
                        }
                    }
                }
            }

            // 2. Snap-Scrolling Featured Showcase Carousel
            item(key = "featured_carousel") {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween,
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp)
                    ) {
                        Text(
                            text = "Signature Editions",
                            style = MaterialTheme.typography.titleLarge,
                            color = MaterialTheme.colorScheme.onBackground,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.weight(1f)
                        )
                        Text(
                            text = "Swipe →",
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            maxLines = 1
                        )
                    }
                    LazyRow(
                        state = carouselState,
                        flingBehavior = carouselSnap,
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

            // 3. Smooth Minimal Pill Filter Strip (Culture + Tier)
            item(key = "filters_strip") {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    LazyRow(
                        contentPadding = PaddingValues(horizontal = 16.dp),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        items(TemplateCulture.entries) { culture ->
                            SmoothFilterPill(
                                label = culture.label,
                                selected = selectedCulture == culture,
                                onClick = { selectedCulture = culture },
                                testTag = "filter_culture_${culture.name.lowercase()}"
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
                        listOf(
                            "all" to "All (${filteredTemplates.size})",
                            "free" to "Free",
                            "pro" to "Pro"
                        ).forEach { (key, label) ->
                            SmoothFilterPill(
                                label = label,
                                selected = selectedTier == key,
                                onClick = { selectedTier = key },
                                isSubtle = true,
                                testTag = "filter_tier_$key"
                            )
                        }
                    }
                }
            }

            // 4. Smoothly Animated Template Cards List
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
                    modifier = Modifier
                        .padding(horizontal = 16.dp)
                        .animateItem(
                            fadeInSpec = spring(stiffness = Spring.StiffnessMediumLow),
                            placementSpec = spring(
                                dampingRatio = Spring.DampingRatioNoBouncy,
                                stiffness = Spring.StiffnessMediumLow
                            )
                        )
                )
            }
        }
    }
}

@Composable
private fun SmoothFilterPill(
    label: String,
    selected: Boolean,
    onClick: () -> Unit,
    isSubtle: Boolean = false,
    testTag: String
) {
    val bgColor by animateColorAsState(
        targetValue = when {
            selected && !isSubtle -> MaterialTheme.colorScheme.primary
            selected && isSubtle -> MaterialTheme.colorScheme.secondaryContainer
            else -> MaterialTheme.colorScheme.surface
        },
        label = "pill_bg"
    )
    val contentColor by animateColorAsState(
        targetValue = when {
            selected && !isSubtle -> MaterialTheme.colorScheme.onPrimary
            selected && isSubtle -> MaterialTheme.colorScheme.onSecondaryContainer
            else -> MaterialTheme.colorScheme.onSurfaceVariant
        },
        label = "pill_content"
    )
    val borderColor by animateColorAsState(
        targetValue = if (selected) Color.Transparent else MaterialTheme.colorScheme.outline,
        label = "pill_border"
    )
    val interactionSource = remember { MutableInteractionSource() }

    Surface(
        color = bgColor,
        shape = RoundedCornerShape(999.dp),
        border = BorderStroke(1.dp, borderColor),
        modifier = Modifier
            .height(38.dp)
            .springPressScale(interactionSource, pressedScale = 0.96f)
            .clip(RoundedCornerShape(999.dp))
            .clickable(
                interactionSource = interactionSource,
                indication = androidx.compose.material3.ripple(),
                onClick = onClick
            )
            .testTag(testTag)
    ) {
        Box(
            contentAlignment = Alignment.Center,
            modifier = Modifier.padding(horizontal = 15.dp)
        ) {
            Text(
                text = label,
                style = MaterialTheme.typography.labelMedium,
                color = contentColor,
                maxLines = 1,
                softWrap = false,
                overflow = TextOverflow.Ellipsis
            )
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
            .getOrDefault(Color(0xFF2B1B22))
    }
    val accentTint = remember(template.accentHex) {
        runCatching { Color(android.graphics.Color.parseColor(template.accentHex)) }
            .getOrDefault(Color(0xFFB6894A))
    }
    val interactionSource = remember { MutableInteractionSource() }

    Card(
        shape = MaterialTheme.shapes.large,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
        elevation = CardDefaults.cardElevation(defaultElevation = 1.dp),
        modifier = Modifier
            .width(226.dp)
            .height(276.dp)
            .springPressScale(interactionSource, pressedScale = 0.97f)
            .clip(MaterialTheme.shapes.large)
            .clickable(
                interactionSource = interactionSource,
                indication = androidx.compose.material3.ripple(),
                onClick = onClick
            )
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
                                primaryTint.copy(alpha = 0.22f),
                                Color.Transparent,
                                primaryTint.copy(alpha = 0.88f)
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
                    color = Color(0xB8181115),
                    shape = RoundedCornerShape(999.dp)
                ) {
                    Text(
                        text = template.collectionBadge,
                        style = MaterialTheme.typography.labelSmall,
                        color = Color(0xFFF7E4BC),
                        maxLines = 1,
                        softWrap = false,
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
                                imageVector = Icons.Rounded.WorkspacePremium,
                                contentDescription = "Pro",
                                tint = Color(0xFF1F1206),
                                modifier = Modifier.size(15.dp)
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
                    color = Color(0xFFF5DFB8),
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Spacer(modifier = Modifier.height(2.dp))
                Text(
                    text = template.name,
                    style = MaterialTheme.typography.headlineSmall,
                    fontFamily = templateDisplayFont(template.fontStyle),
                    color = Color(0xFFFFFDF9),
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Spacer(modifier = Modifier.height(3.dp))
                Text(
                    text = template.culture.label,
                    style = MaterialTheme.typography.bodySmall,
                    color = Color(0xFFE6DCD6),
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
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
            .getOrDefault(Color(0xFF2B1B22))
    }
    val heroInteraction = remember { MutableInteractionSource() }

    Card(
        shape = MaterialTheme.shapes.large,
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
        elevation = CardDefaults.cardElevation(defaultElevation = 0.5.dp),
        modifier = modifier
            .fillMaxWidth()
            .testTag("template_card_${template.id}")
    ) {
        Column {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(196.dp)
                    .clickable(
                        interactionSource = heroInteraction,
                        indication = androidx.compose.material3.ripple(),
                        onClick = onPreview
                    )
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
                                    primaryTint.copy(alpha = 0.20f),
                                    Color.Transparent,
                                    primaryTint.copy(alpha = 0.86f)
                                )
                            )
                        )
                )

                // Clean Top Badges (No clutter, zero overflow)
                Row(
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(12.dp)
                        .align(Alignment.TopCenter)
                ) {
                    Surface(
                        color = Color(0xB3191215),
                        shape = RoundedCornerShape(999.dp)
                    ) {
                        Text(
                            text = "${template.culture.label} • ${template.collectionBadge}",
                            style = MaterialTheme.typography.labelSmall,
                            color = Color(0xFFFFFAF2),
                            maxLines = 1,
                            softWrap = false,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp)
                        )
                    }

                    Spacer(modifier = Modifier.width(8.dp))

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
                                    template.tier == "free" -> Icons.Rounded.AutoAwesome
                                    isUnlocked -> Icons.Rounded.Verified
                                    else -> Icons.Rounded.WorkspacePremium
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
                                    isUnlocked -> "Unlocked"
                                    else -> "Pro"
                                },
                                style = MaterialTheme.typography.labelSmall,
                                color = when {
                                    template.tier == "free" -> MaterialTheme.colorScheme.onTertiaryContainer
                                    isUnlocked -> MaterialTheme.colorScheme.onTertiary
                                    else -> MaterialTheme.colorScheme.onSecondaryContainer
                                },
                                maxLines = 1,
                                softWrap = false
                            )
                        }
                    }
                }

                // Hero Typography Preview
                Column(
                    modifier = Modifier
                        .align(Alignment.BottomStart)
                        .padding(16.dp)
                ) {
                    Text(
                        text = couplePreview,
                        style = MaterialTheme.typography.labelSmall,
                        color = Color(0xFFF5DFB8),
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Spacer(modifier = Modifier.height(2.dp))
                    Text(
                        text = template.name,
                        style = MaterialTheme.typography.headlineMedium,
                        fontFamily = templateDisplayFont(template.fontStyle),
                        color = Color(0xFFFFFDF9),
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }

            Column(
                verticalArrangement = Arrangement.spacedBy(12.dp),
                modifier = Modifier.padding(16.dp)
            ) {
                Text(
                    text = template.subtitle,
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )

                Row(
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    OvidSiOutlinedPillButton(
                        text = "Preview",
                        icon = Icons.Rounded.Visibility,
                        onClick = onPreview,
                        height = 48.dp,
                        modifier = Modifier
                            .weight(1f)
                            .testTag("preview_template_${template.id}")
                    )

                    if (isProLocked) {
                        OvidSiTonalPillButton(
                            text = "Pro Tier",
                            icon = Icons.Rounded.Lock,
                            onClick = onCustomize,
                            height = 48.dp,
                            modifier = Modifier
                                .weight(1f)
                                .testTag("customize_template_${template.id}")
                        )
                    } else {
                        OvidSiPrimaryPillButton(
                            text = "Customize",
                            icon = Icons.Rounded.Edit,
                            onClick = onCustomize,
                            height = 48.dp,
                            modifier = Modifier
                                .weight(1f)
                                .testTag("customize_template_${template.id}")
                        )
                    }
                }
            }
        }
    }
}
