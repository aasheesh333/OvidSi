package com.example.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Code
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.material.icons.rounded.Image
import androidx.compose.material.icons.rounded.Language
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.PlayCircle
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material.icons.rounded.Visibility
import androidx.compose.material.icons.rounded.WorkspacePremium
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.R
import com.example.ads.RewardedAdStatus
import com.example.data.PublishedSite
import com.example.data.WeddingInvitation
import com.example.data.WeddingTemplate
import com.example.export.ExportFormat

/**
 * Play Store Companion App Compliant Notice:
 * Strictly displays Pro status & account sync controls only.
 * Contains ZERO "Buy Now" buttons, ZERO pricing, ZERO external payment URLs,
 * and ZERO copy directing users to pay on an external website.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CompanionProNoticeSheet(
    template: WeddingTemplate,
    accountEmail: String,
    isRefreshing: Boolean,
    onPreviewDemo: () -> Unit,
    onRefreshStatus: () -> Unit,
    onDismiss: () -> Unit
) {
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        containerColor = MaterialTheme.colorScheme.surface,
        shape = RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp)
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 24.dp)
                .padding(bottom = 32.dp)
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.fillMaxWidth()
            ) {
                Image(
                    painter = painterResource(id = template.artworkRes),
                    contentDescription = template.name,
                    contentScale = ContentScale.Crop,
                    modifier = Modifier
                        .size(64.dp)
                        .clip(MaterialTheme.shapes.small)
                )
                Spacer(modifier = Modifier.width(14.dp))
                Column(modifier = Modifier.weight(1f)) {
                    Surface(
                        color = MaterialTheme.colorScheme.secondaryContainer,
                        shape = RoundedCornerShape(999.dp)
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.WorkspacePremium,
                                contentDescription = null,
                                tint = MaterialTheme.colorScheme.onSecondaryContainer,
                                modifier = Modifier.size(13.dp)
                            )
                            Spacer(modifier = Modifier.width(4.dp))
                            Text(
                                text = "OvidSi Pro • ${template.collectionBadge}",
                                style = MaterialTheme.typography.labelSmall,
                                color = MaterialTheme.colorScheme.onSecondaryContainer,
                                maxLines = 1,
                                softWrap = false
                            )
                        }
                    }
                    Spacer(modifier = Modifier.height(6.dp))
                    Text(
                        text = template.name,
                        style = MaterialTheme.typography.headlineSmall,
                        color = MaterialTheme.colorScheme.onSurface,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }

            Spacer(modifier = Modifier.height(14.dp))

            Text(
                text = stringResource(R.string.companion_pro_body),
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )

            Spacer(modifier = Modifier.height(14.dp))

            Surface(
                color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.65f),
                shape = MaterialTheme.shapes.medium,
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.padding(14.dp)
                ) {
                    Icon(
                        imageVector = Icons.Rounded.Lock,
                        contentDescription = null,
                        tint = MaterialTheme.colorScheme.primary,
                        modifier = Modifier.size(19.dp)
                    )
                    Spacer(modifier = Modifier.width(12.dp))
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "Signed-in Account",
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        Text(
                            text = accountEmail.ifBlank { "Google Account" },
                            style = MaterialTheme.typography.titleSmall,
                            color = MaterialTheme.colorScheme.onSurface,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        Text(
                            text = "Standard Account (Pro not active)",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(20.dp))

            OvidSiPrimaryPillButton(
                text = "Preview With Your Details",
                icon = Icons.Rounded.Visibility,
                onClick = onPreviewDemo,
                height = 50.dp,
                modifier = Modifier
                    .fillMaxWidth()
                    .testTag("pro_sheet_preview_button")
            )

            Spacer(modifier = Modifier.height(10.dp))

            OvidSiOutlinedPillButton(
                text = if (isRefreshing) "Checking Account..." else stringResource(R.string.action_refresh_status),
                icon = Icons.Rounded.Refresh,
                onClick = onRefreshStatus,
                enabled = !isRefreshing,
                height = 48.dp,
                modifier = Modifier
                    .fillMaxWidth()
                    .testTag("pro_sheet_refresh_button")
            )
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ExportInvitationDialog(
    invitation: WeddingInvitation,
    isWatermarkFreePro: Boolean,
    isDeploying: Boolean,
    adStatus: RewardedAdStatus,
    onRetryAdLoad: () -> Unit,
    onExportRequested: (ExportFormat) -> Unit,
    onDismiss: () -> Unit
) {
    val cleanSlug = WeddingInvitation.sanitizeSlug(
        invitation.slug.ifBlank { "${invitation.brideName}-${invitation.groomName}" }
    ).ifBlank { "celebration" }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        containerColor = MaterialTheme.colorScheme.surface,
        shape = RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp)
    ) {
        Column(
            verticalArrangement = Arrangement.spacedBy(12.dp),
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 24.dp)
                .padding(bottom = 32.dp)
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Surface(
                    color = MaterialTheme.colorScheme.secondaryContainer,
                    shape = CircleShape,
                    modifier = Modifier.size(44.dp)
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(
                            imageVector = if (isWatermarkFreePro) Icons.Rounded.WorkspacePremium else Icons.Rounded.PlayCircle,
                            contentDescription = null,
                            tint = MaterialTheme.colorScheme.onSecondaryContainer,
                            modifier = Modifier.size(21.dp)
                        )
                    }
                }
                Spacer(modifier = Modifier.width(12.dp))
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = if (isWatermarkFreePro) "Deploy & Export (Pro)" else stringResource(R.string.reward_ad_title),
                        style = MaterialTheme.typography.titleLarge,
                        color = MaterialTheme.colorScheme.onSurface,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Text(
                        text = if (isWatermarkFreePro) {
                            "Watermark-free instant publishing"
                        } else {
                            "Includes subtle OvidSi signature on Free tier"
                        },
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }

            if (!isWatermarkFreePro) {
                val statusLabel = when (adStatus) {
                    RewardedAdStatus.Ready -> "Rewarded ad ready — watch once to publish"
                    RewardedAdStatus.Loading -> "Loading rewarded ad..."
                    RewardedAdStatus.Idle -> "Preparing rewarded ad..."
                    is RewardedAdStatus.Failed -> "Ad unavailable: ${adStatus.message}"
                }
                Surface(
                    color = MaterialTheme.colorScheme.secondaryContainer,
                    shape = MaterialTheme.shapes.small,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween,
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp)
                    ) {
                        Text(
                            text = statusLabel,
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSecondaryContainer,
                            maxLines = 2,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.weight(1f)
                        )
                        if (adStatus is RewardedAdStatus.Failed) {
                            TextButton(onClick = onRetryAdLoad) {
                                Text("Retry")
                            }
                        }
                    }
                }
            }

            Surface(
                color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.65f),
                shape = MaterialTheme.shapes.medium,
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(
                            imageVector = Icons.Rounded.Language,
                            contentDescription = null,
                            tint = MaterialTheme.colorScheme.primary,
                            modifier = Modifier.size(18.dp)
                        )
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(
                            text = "https://$cleanSlug.ovidsi.com",
                            style = MaterialTheme.typography.titleSmall,
                            color = MaterialTheme.colorScheme.primary,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                    Spacer(modifier = Modifier.height(4.dp))
                    Text(
                        text = if (isWatermarkFreePro) {
                            "Publish live on your custom ovidsi.com subdomain with zero watermark."
                        } else {
                            "Publish live on your custom ovidsi.com subdomain after a short ad."
                        },
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Spacer(modifier = Modifier.height(12.dp))
                    OvidSiPrimaryPillButton(
                        text = when {
                            isDeploying -> "Deploying Live Page..."
                            isWatermarkFreePro -> "Deploy Live URL Now"
                            else -> "Watch Ad • Deploy Live URL"
                        },
                        icon = Icons.Rounded.Language,
                        onClick = { onExportRequested(ExportFormat.DEPLOY_SUBDOMAIN) },
                        enabled = !isDeploying,
                        height = 48.dp,
                        modifier = Modifier
                            .fillMaxWidth()
                            .testTag("deploy_subdomain_button")
                    )
                }
            }

            OvidSiTonalPillButton(
                text = if (isWatermarkFreePro) "Share Offline HTML Page" else "Watch Ad • Offline HTML",
                icon = Icons.Rounded.Code,
                onClick = { onExportRequested(ExportFormat.INTERACTIVE_HTML) },
                height = 48.dp,
                modifier = Modifier
                    .fillMaxWidth()
                    .testTag("export_html_button")
            )

            OvidSiOutlinedPillButton(
                text = if (isWatermarkFreePro) "Share WhatsApp Card (PNG)" else "Watch Ad • WhatsApp PNG",
                icon = Icons.Rounded.Image,
                onClick = { onExportRequested(ExportFormat.WHATSAPP_PNG) },
                height = 48.dp,
                modifier = Modifier
                    .fillMaxWidth()
                    .testTag("export_png_button")
            )
        }
    }
}

@Composable
fun LiveSiteDeployedDialog(
    site: PublishedSite,
    onCopyUrl: () -> Unit,
    onShareUrl: () -> Unit,
    onDismiss: () -> Unit
) {
    AlertDialog(
        onDismissRequest = onDismiss,
        icon = {
            Icon(
                imageVector = Icons.Rounded.CheckCircle,
                contentDescription = null,
                tint = MaterialTheme.colorScheme.tertiary,
                modifier = Modifier.size(34.dp)
            )
        },
        title = {
            Text(
                text = "Your Wedding Page is Live",
                style = MaterialTheme.typography.headlineSmall
            )
        },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Text(
                    text = "${site.brideName} & ${site.groomName}'s invitation is deployed on your OvidSi subdomain.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                Surface(
                    color = MaterialTheme.colorScheme.tertiaryContainer,
                    shape = MaterialTheme.shapes.small,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.padding(14.dp)) {
                        Text(
                            text = site.liveUrl,
                            style = MaterialTheme.typography.titleSmall,
                            color = MaterialTheme.colorScheme.onTertiaryContainer,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        Spacer(modifier = Modifier.height(3.dp))
                        Text(
                            text = if (site.watermarkEnabled) {
                                "Free Tier • OvidSi signature enabled"
                            } else {
                                "OvidSi Pro • Watermark-Free"
                            },
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onTertiaryContainer.copy(alpha = 0.85f),
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }
                Row(
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    OvidSiOutlinedPillButton(
                        text = "Copy",
                        icon = Icons.Rounded.ContentCopy,
                        onClick = onCopyUrl,
                        height = 46.dp,
                        modifier = Modifier
                            .weight(1f)
                            .testTag("deployed_copy_url_button")
                    )
                    OvidSiPrimaryPillButton(
                        text = "Share",
                        icon = Icons.Rounded.Share,
                        onClick = onShareUrl,
                        height = 46.dp,
                        modifier = Modifier
                            .weight(1f)
                            .testTag("deployed_share_url_button")
                    )
                }
            }
        },
        confirmButton = {
            TextButton(onClick = onDismiss) {
                Text("Done")
            }
        }
    )
}
