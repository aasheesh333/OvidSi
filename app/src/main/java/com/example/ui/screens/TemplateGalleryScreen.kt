package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.LockOpen
import androidx.compose.material.icons.filled.PlayCircle
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material.icons.filled.WorkspacePremium
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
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
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.R
import com.example.data.OvidSiTemplateCatalog
import com.example.data.TemplateCulture
import com.example.data.UserAccount
import com.example.data.WeddingTemplate
import com.example.ui.theme.AntiqueGold
import com.example.ui.theme.BurgundyDark
import com.example.ui.theme.BurgundyPrimary

@Composable
fun TemplateGalleryScreen(
    account: UserAccount,
    isTemplateUnlocked: (WeddingTemplate) -> Boolean,
    onPreviewTemplate: (WeddingTemplate) -> Unit,
    onCustomizeTemplate: (WeddingTemplate) -> Unit,
    onLockedTemplateClick: (WeddingTemplate) -> Unit,
    modifier: Modifier = Modifier
) {
    var selectedCulture by remember { mutableStateOf(TemplateCulture.ALL) }
    var tierFilter by remember { mutableStateOf("all") }

    val filteredTemplates = remember(selectedCulture, tierFilter) {
        OvidSiTemplateCatalog.templates.filter { tpl ->
            val cultureOk = selectedCulture == TemplateCulture.ALL || tpl.culture == selectedCulture
            val tierOk = tierFilter == "all" || tpl.tier == tierFilter
            cultureOk && tierOk
        }
    }

    LazyVerticalGrid(
        columns = GridCells.Adaptive(minSize = 300.dp),
        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 14.dp),
        horizontalArrangement = Arrangement.spacedBy(14.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
        modifier = modifier.fillMaxSize()
    ) {
        // Editorial Hero Header Banner
        item(span = { GridItemSpan(maxLineSpan) }) {
            HeroAtelierBanner(account = account)
        }

        // Culture Filter Strip
        item(span = { GridItemSpan(maxLineSpan) }) {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    items(TemplateCulture.entries) { culture ->
                        FilterChip(
                            selected = selectedCulture == culture,
                            onClick = { selectedCulture = culture },
                            label = { Text(culture.label) },
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = MaterialTheme.colorScheme.primary,
                                selectedLabelColor = MaterialTheme.colorScheme.onPrimary
                            ),
                            modifier = Modifier.testTag("filter_culture_${culture.name.lowercase()}")
                        )
                    }
                }

                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    listOf("all" to "All Tiers", "free" to "Free • Ad", "pro" to "OvidSi Pro").forEach { (key, label) ->
                        FilterChip(
                            selected = tierFilter == key,
                            onClick = { tierFilter = key },
                            label = { Text(label) },
                            leadingIcon = if (key == "pro") {
                                { Icon(Icons.Filled.WorkspacePremium, contentDescription = null, modifier = Modifier.size(16.dp)) }
                            } else null,
                            modifier = Modifier.testTag("filter_tier_$key")
                        )
                    }
                }
            }
        }

        // Template Cards
        items(filteredTemplates, key = { it.id }) { template ->
            val unlocked = isTemplateUnlocked(template)
            WeddingTemplateCard(
                template = template,
                isUnlocked = unlocked,
                onPreview = { onPreviewTemplate(template) },
                onPrimaryAction = {
                    if (unlocked) onCustomizeTemplate(template)
                    else onLockedTemplateClick(template)
                }
            )
        }

        item(span = { GridItemSpan(maxLineSpan) }) {
            Spacer(modifier = Modifier.height(16.dp))
        }
    }
}

@Composable
private fun HeroAtelierBanner(account: UserAccount) {
    Card(
        shape = MaterialTheme.shapes.large,
        border = BorderStroke(1.dp, AntiqueGold.copy(alpha = 0.65f)),
        modifier = Modifier.fillMaxWidth()
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .background(
                    Brush.horizontalGradient(
                        colors = listOf(BurgundyDark, BurgundyPrimary, Color(0xFF7B1F35))
                    )
                )
                .padding(20.dp)
        ) {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(
                            imageVector = Icons.Filled.AutoAwesome,
                            contentDescription = null,
                            tint = Color(0xFFF3D58E),
                            modifier = Modifier.size(18.dp)
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(
                            text = "OVIDSI WEDDING ATELIER",
                            style = MaterialTheme.typography.labelMedium,
                            color = Color(0xFFF3D58E)
                        )
                    }

                    Surface(
                        color = if (account.proActive) Color(0xFFF3D58E) else Color.White.copy(alpha = 0.16f),
                        shape = RoundedCornerShape(999.dp)
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
                        ) {
                            Icon(
                                imageVector = if (account.proActive) Icons.Filled.WorkspacePremium else Icons.Filled.PlayCircle,
                                contentDescription = null,
                                tint = if (account.proActive) BurgundyDark else Color.White,
                                modifier = Modifier.size(14.dp)
                            )
                            Spacer(modifier = Modifier.width(4.dp))
                            Text(
                                text = if (account.proActive) "Pro Active" else "Standard",
                                style = MaterialTheme.typography.labelSmall,
                                color = if (account.proActive) BurgundyDark else Color.White
                            )
                        }
                    }
                }

                Text(
                    text = "Craft Your Interactive Wedding Page",
                    style = MaterialTheme.typography.headlineMedium,
                    color = Color(0xFFFFFAF2)
                )

                Text(
                    text = "Animated royal doors, live countdowns, ceremony timelines, and venue maps—ready to share across WhatsApp & Email.",
                    style = MaterialTheme.typography.bodySmall,
                    color = Color(0xFFF5E6E9)
                )
            }
        }
    }
}

@Composable
private fun WeddingTemplateCard(
    template: WeddingTemplate,
    isUnlocked: Boolean,
    onPreview: () -> Unit,
    onPrimaryAction: () -> Unit
) {
    Card(
        shape = MaterialTheme.shapes.large,
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
        elevation = CardDefaults.cardElevation(defaultElevation = 3.dp),
        modifier = Modifier
            .fillMaxWidth()
            .testTag("template_card_${template.id}")
    ) {
        Column {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .aspectRatio(4f / 3.4f)
                    .clip(RoundedCornerShape(topStart = 24.dp, topEnd = 24.dp))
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
                                listOf(Color(0x5518060B), Color.Transparent, Color(0xCC240710))
                            )
                        )
                )

                // Tier Status Badge
                val badgeBg = when {
                    template.tier == "free" -> Color(0xFF14533C)
                    isUnlocked -> Color(0xFFC99A3B)
                    else -> Color(0xFF3E0A19)
                }
                val badgeText = when {
                    template.tier == "free" -> "Free • Watch Ad"
                    isUnlocked -> "Pro Unlocked"
                    else -> "OvidSi Pro"
                }
                val badgeIcon = when {
                    template.tier == "free" -> Icons.Filled.PlayCircle
                    isUnlocked -> Icons.Filled.LockOpen
                    else -> Icons.Filled.Lock
                }

                Surface(
                    color = badgeBg.copy(alpha = 0.94f),
                    shape = RoundedCornerShape(999.dp),
                    border = BorderStroke(1.dp, Color(0x88F3D58E)),
                    modifier = Modifier
                        .align(Alignment.TopEnd)
                        .padding(12.dp)
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp)
                    ) {
                        Icon(
                            imageVector = badgeIcon,
                            contentDescription = null,
                            tint = Color.White,
                            modifier = Modifier.size(14.dp)
                        )
                        Spacer(modifier = Modifier.width(5.dp))
                        Text(
                            text = badgeText,
                            style = MaterialTheme.typography.labelSmall,
                            color = Color.White
                        )
                    }
                }

                // Bottom Overlay Title
                Column(
                    modifier = Modifier
                        .align(Alignment.BottomStart)
                        .padding(14.dp)
                ) {
                    Text(
                        text = template.culture.label.uppercase(),
                        style = MaterialTheme.typography.labelSmall,
                        color = Color(0xFFF3D58E)
                    )
                    Text(
                        text = template.name,
                        style = MaterialTheme.typography.headlineSmall,
                        color = Color.White,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }

            Column(
                modifier = Modifier.padding(14.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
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
                    OutlinedButton(
                        onClick = onPreview,
                        modifier = Modifier
                            .weight(1f)
                            .height(48.dp)
                            .testTag("preview_template_${template.id}")
                    ) {
                        Icon(
                            imageVector = Icons.Filled.Visibility,
                            contentDescription = null,
                            modifier = Modifier.size(16.dp)
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(stringResource(R.string.action_preview), maxLines = 1)
                    }

                    Button(
                        onClick = onPrimaryAction,
                        colors = ButtonDefaults.buttonColors(
                            containerColor = if (isUnlocked) {
                                MaterialTheme.colorScheme.primary
                            } else {
                                MaterialTheme.colorScheme.secondary
                            }
                        ),
                        modifier = Modifier
                            .weight(1f)
                            .height(48.dp)
                            .testTag("customize_template_${template.id}")
                    ) {
                        Icon(
                            imageVector = if (isUnlocked) Icons.Filled.Edit else Icons.Filled.WorkspacePremium,
                            contentDescription = null,
                            modifier = Modifier.size(16.dp)
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(
                            text = if (isUnlocked) stringResource(R.string.action_customize) else "Pro Info",
                            maxLines = 1
                        )
                    }
                }
            }
        }
    }
}
