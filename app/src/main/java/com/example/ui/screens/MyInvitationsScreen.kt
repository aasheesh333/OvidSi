package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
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
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.Language
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material.icons.rounded.Verified
import androidx.compose.material.icons.rounded.Visibility
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.data.PublishedSite
import com.example.data.WeddingInvitation
import com.example.data.WeddingTemplate
import com.example.ui.components.OvidSiOrnamentDivider
import com.example.ui.components.OvidSiOutlinedPillButton
import com.example.ui.components.OvidSiPrimaryPillButton
import com.example.ui.components.OvidSiTonalPillButton
import com.example.viewmodel.UiState

@Composable
fun MyInvitationsScreen(
    invitationsState: UiState<List<WeddingInvitation>>,
    publishedSitesState: UiState<List<PublishedSite>>,
    resolveTemplate: (String) -> WeddingTemplate,
    isWatermarkFree: (WeddingInvitation) -> Boolean,
    onCreateNew: () -> Unit,
    onPreview: (WeddingInvitation) -> Unit,
    onEdit: (WeddingInvitation) -> Unit,
    onExport: (WeddingInvitation) -> Unit,
    onDelete: (String) -> Unit,
    onCopyLiveUrl: (PublishedSite) -> Unit,
    onShareLiveUrl: (PublishedSite) -> Unit
) {
    val publishedSites = (publishedSitesState as? UiState.Success)?.data.orEmpty()

    Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.TopCenter) {
        when (invitationsState) {
            UiState.Loading -> {
                Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    CircularProgressIndicator(strokeWidth = 2.5.dp)
                }
            }
            is UiState.Error -> {
                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.Center,
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(24.dp)
                ) {
                    Text(
                        text = "Unable to sync your pages",
                        style = MaterialTheme.typography.headlineSmall
                    )
                    Spacer(modifier = Modifier.height(8.dp))
                    Text(
                        text = invitationsState.message,
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        textAlign = TextAlign.Center
                    )
                }
            }
            is UiState.Success -> {
                val itemsList = invitationsState.data
                if (itemsList.isEmpty() && publishedSites.isEmpty()) {
                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.Center,
                        modifier = Modifier
                            .fillMaxSize()
                            .widthIn(max = 420.dp)
                            .padding(28.dp)
                    ) {
                        Surface(
                            color = MaterialTheme.colorScheme.secondaryContainer,
                            shape = CircleShape,
                            modifier = Modifier.size(64.dp)
                        ) {
                            Box(contentAlignment = Alignment.Center) {
                                Icon(
                                    imageVector = Icons.Rounded.AutoAwesome,
                                    contentDescription = null,
                                    tint = MaterialTheme.colorScheme.onSecondaryContainer,
                                    modifier = Modifier.size(28.dp)
                                )
                            }
                        }
                        Spacer(modifier = Modifier.height(16.dp))
                        Text(
                            text = "No Wedding Pages Yet",
                            style = MaterialTheme.typography.headlineMedium,
                            color = MaterialTheme.colorScheme.onBackground,
                            textAlign = TextAlign.Center
                        )
                        Spacer(modifier = Modifier.height(8.dp))
                        Text(
                            text = "Pick any OvidSi theme, fill your details once, and publish live on your custom ovidsi.com subdomain.",
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            textAlign = TextAlign.Center
                        )
                        Spacer(modifier = Modifier.height(18.dp))
                        OvidSiOrnamentDivider(modifier = Modifier.padding(horizontal = 48.dp))
                        Spacer(modifier = Modifier.height(20.dp))
                        OvidSiPrimaryPillButton(
                            text = "Explore Designs",
                            icon = Icons.Rounded.Add,
                            onClick = onCreateNew,
                            height = 50.dp,
                            modifier = Modifier
                                .fillMaxWidth(0.75f)
                                .testTag("empty_create_invitation_button")
                        )
                    }
                } else {
                    LazyColumn(
                        modifier = Modifier
                            .fillMaxSize()
                            .widthIn(max = 720.dp),
                        contentPadding = PaddingValues(16.dp),
                        verticalArrangement = Arrangement.spacedBy(14.dp)
                    ) {
                        if (publishedSites.isNotEmpty()) {
                            item {
                                Column {
                                    Text(
                                        text = "LIVE SUBDOMAINS",
                                        style = MaterialTheme.typography.labelSmall.copy(letterSpacing = 1.6.sp),
                                        color = MaterialTheme.colorScheme.tertiary
                                    )
                                    Text(
                                        text = "Deployed Pages (${publishedSites.size})",
                                        style = MaterialTheme.typography.headlineMedium,
                                        color = MaterialTheme.colorScheme.onBackground
                                    )
                                }
                            }
                            items(publishedSites, key = { "site_${it.slug}" }) { site ->
                                DeployedSiteCard(
                                    site = site,
                                    onCopy = { onCopyLiveUrl(site) },
                                    onShare = { onShareLiveUrl(site) },
                                    modifier = Modifier.animateItem()
                                )
                            }
                        }

                        if (itemsList.isNotEmpty()) {
                            item {
                                Column(
                                    modifier = Modifier.padding(top = if (publishedSites.isNotEmpty()) 8.dp else 0.dp)
                                ) {
                                    Text(
                                        text = "CLOUD DRAFTS",
                                        style = MaterialTheme.typography.labelSmall.copy(letterSpacing = 1.6.sp),
                                        color = MaterialTheme.colorScheme.secondary
                                    )
                                    Text(
                                        text = "Saved Pages (${itemsList.size})",
                                        style = MaterialTheme.typography.headlineMedium,
                                        color = MaterialTheme.colorScheme.onBackground
                                    )
                                }
                            }
                            items(itemsList, key = { it.id }) { invitation ->
                                val template = resolveTemplate(invitation.templateId)
                                val proClean = isWatermarkFree(invitation)
                                val (firstName, secondName) = invitation.displayCouplePair()
                                val cleanSlug = WeddingInvitation.sanitizeSlug(
                                    invitation.slug.ifBlank { "$firstName-$secondName" }
                                )
                                Card(
                                    shape = MaterialTheme.shapes.large,
                                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .animateItem()
                                        .testTag("saved_invitation_card_${invitation.id}")
                                ) {
                                    Column(modifier = Modifier.padding(16.dp)) {
                                        Row(verticalAlignment = Alignment.CenterVertically) {
                                            Image(
                                                painter = painterResource(id = template.artworkRes),
                                                contentDescription = template.name,
                                                contentScale = ContentScale.Crop,
                                                modifier = Modifier
                                                    .size(68.dp)
                                                    .clip(MaterialTheme.shapes.small)
                                            )
                                            Spacer(modifier = Modifier.width(14.dp))
                                            Column(modifier = Modifier.weight(1f)) {
                                                Text(
                                                    text = "$firstName & $secondName",
                                                    style = MaterialTheme.typography.titleLarge,
                                                    color = MaterialTheme.colorScheme.onSurface,
                                                    maxLines = 1,
                                                    overflow = TextOverflow.Ellipsis
                                                )
                                                Text(
                                                    text = "${template.name} • ${invitation.weddingDateLabel}",
                                                    style = MaterialTheme.typography.bodySmall,
                                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                                    maxLines = 1,
                                                    overflow = TextOverflow.Ellipsis
                                                )
                                                if (cleanSlug.length >= 3) {
                                                    Text(
                                                        text = "$cleanSlug.ovidsi.com",
                                                        style = MaterialTheme.typography.labelSmall,
                                                        color = MaterialTheme.colorScheme.secondary,
                                                        maxLines = 1,
                                                        overflow = TextOverflow.Ellipsis
                                                    )
                                                }
                                                Spacer(modifier = Modifier.height(6.dp))
                                                Surface(
                                                    color = if (proClean) MaterialTheme.colorScheme.tertiaryContainer
                                                    else MaterialTheme.colorScheme.secondaryContainer,
                                                    shape = RoundedCornerShape(999.dp)
                                                ) {
                                                    Row(
                                                        verticalAlignment = Alignment.CenterVertically,
                                                        modifier = Modifier.padding(horizontal = 9.dp, vertical = 3.dp)
                                                    ) {
                                                        if (proClean) {
                                                            Icon(
                                                                Icons.Rounded.Verified,
                                                                contentDescription = null,
                                                                tint = MaterialTheme.colorScheme.onTertiaryContainer,
                                                                modifier = Modifier.size(13.dp)
                                                            )
                                                            Spacer(modifier = Modifier.width(4.dp))
                                                        }
                                                        Text(
                                                            text = if (proClean) "Pro Clean" else "Free Tier",
                                                            style = MaterialTheme.typography.labelSmall,
                                                            color = if (proClean) MaterialTheme.colorScheme.onTertiaryContainer
                                                            else MaterialTheme.colorScheme.onSecondaryContainer,
                                                            maxLines = 1,
                                                            softWrap = false
                                                        )
                                                    }
                                                }
                                            }
                                            IconButton(
                                                onClick = { onDelete(invitation.id) },
                                                modifier = Modifier.testTag("delete_invitation_${invitation.id}")
                                            ) {
                                                Icon(
                                                    Icons.Rounded.DeleteOutline,
                                                    contentDescription = "Delete invitation",
                                                    tint = MaterialTheme.colorScheme.error
                                                )
                                            }
                                        }

                                        Spacer(modifier = Modifier.height(14.dp))

                                        Row(
                                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                                            modifier = Modifier.fillMaxWidth()
                                        ) {
                                            OvidSiOutlinedPillButton(
                                                text = "View",
                                                icon = Icons.Rounded.Visibility,
                                                onClick = { onPreview(invitation) },
                                                height = 44.dp,
                                                modifier = Modifier.weight(1f)
                                            )
                                            OvidSiTonalPillButton(
                                                text = "Edit",
                                                icon = Icons.Rounded.Edit,
                                                onClick = { onEdit(invitation) },
                                                height = 44.dp,
                                                modifier = Modifier.weight(1f)
                                            )
                                            OvidSiPrimaryPillButton(
                                                text = "Deploy",
                                                icon = Icons.Rounded.Share,
                                                onClick = { onExport(invitation) },
                                                height = 44.dp,
                                                modifier = Modifier.weight(1f)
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
}

@Composable
private fun DeployedSiteCard(
    site: PublishedSite,
    onCopy: () -> Unit,
    onShare: () -> Unit,
    modifier: Modifier = Modifier
) {
    Surface(
        color = MaterialTheme.colorScheme.surface,
        shape = MaterialTheme.shapes.large,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.tertiary.copy(alpha = 0.35f)),
        modifier = modifier
            .fillMaxWidth()
            .testTag("deployed_site_card_${site.slug}")
    ) {
        Column(modifier = Modifier.padding(16.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Surface(
                    color = MaterialTheme.colorScheme.tertiaryContainer,
                    shape = CircleShape,
                    modifier = Modifier.size(40.dp)
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(
                            imageVector = Icons.Rounded.Language,
                            contentDescription = null,
                            tint = MaterialTheme.colorScheme.onTertiaryContainer,
                            modifier = Modifier.size(20.dp)
                        )
                    }
                }
                Spacer(modifier = Modifier.width(12.dp))
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = site.liveUrl,
                        style = MaterialTheme.typography.titleSmall,
                        color = MaterialTheme.colorScheme.tertiary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Text(
                        text = "${site.brideName} & ${site.groomName} • ${site.templateName}",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }
            Spacer(modifier = Modifier.height(8.dp))
            Text(
                text = if (site.watermarkEnabled) {
                    "Live • Free Tier (OvidSi signature)"
                } else {
                    "Live • Pro Watermark-Free Edition"
                },
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            Spacer(modifier = Modifier.height(12.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                OvidSiOutlinedPillButton(
                    text = "Copy Link",
                    icon = Icons.Rounded.ContentCopy,
                    onClick = onCopy,
                    height = 44.dp,
                    modifier = Modifier.weight(1f)
                )
                OvidSiPrimaryPillButton(
                    text = "Share URL",
                    icon = Icons.Rounded.Share,
                    onClick = onShare,
                    height = 44.dp,
                    modifier = Modifier.weight(1f)
                )
            }
        }
    }
}
