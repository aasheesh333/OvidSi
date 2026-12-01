package com.example.export

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Rect
import android.graphics.RectF
import android.graphics.Shader
import android.graphics.Typeface
import android.net.Uri
import android.text.Layout
import android.text.StaticLayout
import android.text.TextPaint
import androidx.core.content.FileProvider
import androidx.core.content.res.ResourcesCompat
import com.example.R
import com.example.data.OvidSiTemplateCatalog
import com.example.data.PublishedSite
import com.example.data.WeddingInvitation
import com.example.data.WeddingTemplate
import java.io.File
import java.io.FileOutputStream
import java.net.URLEncoder

enum class ExportFormat {
    DEPLOY_SUBDOMAIN,
    INTERACTIVE_HTML,
    WHATSAPP_PNG
}

object InvitationExportEngine {

    fun exportAndShare(
        context: Context,
        invitation: WeddingInvitation,
        template: WeddingTemplate = OvidSiTemplateCatalog.byId(invitation.templateId),
        format: ExportFormat,
        isWatermarkFreePro: Boolean
    ): Result<String> {
        return try {
            val (firstName, secondName) = invitation.displayCouplePair()
            val exportDir = File(context.cacheDir, "invitations").apply { mkdirs() }
            val safeSlug = WeddingInvitation.sanitizeSlug(
                invitation.slug.ifBlank { "${firstName}_${secondName}" }
            ).ifBlank { "celebration" }

            val file: File
            val mimeType: String
            val chooserTitle: String
            val shareCaption: String

            when (format) {
                ExportFormat.INTERACTIVE_HTML -> {
                    file = File(exportDir, "ovidsi_${safeSlug}_invitation.html")
                    val html = buildInteractiveHtml(invitation, template, isWatermarkFreePro)
                    file.writeText(html, Charsets.UTF_8)
                    mimeType = "text/html"
                    chooserTitle = "Share OvidSi Interactive Page"
                    shareCaption = "$firstName & $secondName — Wedding Invitation (${invitation.weddingDateLabel})"
                }
                ExportFormat.WHATSAPP_PNG -> {
                    file = File(exportDir, "ovidsi_${safeSlug}_card.png")
                    val bitmap = renderWhatsAppCardBitmap(context, invitation, template, isWatermarkFreePro)
                    FileOutputStream(file).use { out ->
                        bitmap.compress(Bitmap.CompressFormat.PNG, 96, out)
                    }
                    bitmap.recycle()
                    mimeType = "image/png"
                    chooserTitle = "Share Wedding Invitation Card"
                    shareCaption = "You are warmly invited to the wedding of $firstName & $secondName on ${invitation.weddingDateLabel} at ${invitation.primaryVenueName}."
                }
                ExportFormat.DEPLOY_SUBDOMAIN -> {
                    return Result.success("https://$safeSlug.ovidsi.com")
                }
            }

            val contentUri = FileProvider.getUriForFile(
                context,
                "${context.packageName}.fileprovider",
                file
            )

            val shareIntent = Intent(Intent.ACTION_SEND).apply {
                type = mimeType
                putExtra(Intent.EXTRA_STREAM, contentUri)
                putExtra(Intent.EXTRA_SUBJECT, "$firstName & $secondName Wedding Invitation")
                putExtra(Intent.EXTRA_TEXT, shareCaption)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }

            val chooser = Intent.createChooser(shareIntent, chooserTitle).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(chooser)
            Result.success(file.name)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    fun sharePublishedLiveUrl(context: Context, site: PublishedSite) {
        val message = buildString {
            append("You are warmly invited to the wedding celebration of ")
            append("${site.brideName} & ${site.groomName}")
            if (site.weddingDateLabel.isNotBlank()) {
                append(" on ${site.weddingDateLabel}")
            }
            if (site.primaryVenueName.isNotBlank()) {
                append(" at ${site.primaryVenueName}")
            }
            append(".\n\nOpen our interactive wedding invitation:\n${site.liveUrl}")
        }
        val intent = Intent(Intent.ACTION_SEND).apply {
            type = "text/plain"
            putExtra(Intent.EXTRA_SUBJECT, "${site.brideName} & ${site.groomName} — Wedding Invitation")
            putExtra(Intent.EXTRA_TEXT, message)
        }
        val chooser = Intent.createChooser(intent, "Share Wedding Page Link").apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(chooser)
    }

    fun copyToClipboard(context: Context, label: String, text: String) {
        val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
        clipboard?.setPrimaryClip(ClipData.newPlainText(label, text))
    }

    fun openVenueInMaps(context: Context, venueQuery: String) {
        val encoded = URLEncoder.encode(venueQuery.ifBlank { "Wedding Venue" }, "UTF-8")
        val uri = Uri.parse("https://www.google.com/maps/search/?api=1&query=$encoded")
        val intent = Intent(Intent.ACTION_VIEW, uri).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(intent)
    }

    fun openExternalUrl(context: Context, rawUrl: String) {
        val trimmed = rawUrl.trim()
        if (trimmed.isBlank()) return
        val normalized = if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
            trimmed
        } else {
            "https://$trimmed"
        }
        val parsed = runCatching { Uri.parse(normalized) }.getOrNull() ?: return
        if (parsed.scheme != "https" && parsed.scheme != "http") return
        val intent = Intent(Intent.ACTION_VIEW, parsed).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        runCatching { context.startActivity(intent) }
    }

    private fun resolveDisplayTypeface(context: Context, fontStyle: String): Typeface {
        val fontRes = when (fontStyle) {
            "cinzel" -> R.font.cinzel
            "great_vibes" -> R.font.great_vibes
            "cormorant" -> R.font.cormorant_garamond
            else -> R.font.playfair_display
        }
        return ResourcesCompat.getFont(context, fontRes) ?: Typeface.SERIF
    }

    private fun renderWhatsAppCardBitmap(
        context: Context,
        invitation: WeddingInvitation,
        template: WeddingTemplate,
        isWatermarkFreePro: Boolean
    ): Bitmap {
        val width = 1080
        val height = 1620
        val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)

        val primaryColor = parseHexSafe(template.primaryHex, 0xFF5C1124.toInt())
        val accentColor = parseHexSafe(template.accentHex, 0xFFB8862D.toInt())
        val surfaceColor = parseHexSafe(template.surfaceHex, 0xFFFAF6F0.toInt())

        canvas.drawColor(surfaceColor)

        val artwork = BitmapFactory.decodeResource(context.resources, template.artworkRes)
        if (artwork != null) {
            val srcRect = Rect(0, 0, artwork.width, artwork.height)
            val dstRect = Rect(0, 0, width, height)
            canvas.drawBitmap(artwork, srcRect, dstRect, Paint(Paint.FILTER_BITMAP_FLAG))
            artwork.recycle()
        }

        // Subtle atmospheric tint wash matching the template's bespoke palette
        val tintPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.argb(65, Color.red(primaryColor), Color.green(primaryColor), Color.blue(primaryColor))
        }
        canvas.drawRect(0f, 0f, width.toFloat(), height.toFloat(), tintPaint)

        val panelPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            shader = LinearGradient(
                0f, 150f, 0f, height - 150f,
                intArrayOf(
                    Color.argb(236, Color.red(surfaceColor), Color.green(surfaceColor), Color.blue(surfaceColor)),
                    Color.argb(246, Color.red(surfaceColor), Color.green(surfaceColor), Color.blue(surfaceColor)),
                    Color.argb(238, Color.red(surfaceColor), Color.green(surfaceColor), Color.blue(surfaceColor))
                ),
                floatArrayOf(0f, 0.5f, 1f),
                Shader.TileMode.CLAMP
            )
        }
        val cardRect = RectF(72f, 140f, width - 72f, height - 140f)
        canvas.drawRoundRect(cardRect, 44f, 44f, panelPaint)

        val borderPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            color = accentColor
            strokeWidth = 4f
        }
        canvas.drawRoundRect(cardRect, 44f, 44f, borderPaint)
        borderPaint.strokeWidth = 1.8f
        borderPaint.alpha = 170
        canvas.drawRoundRect(RectF(92f, 160f, width - 92f, height - 160f), 34f, 34f, borderPaint)

        val displayTypeface = resolveDisplayTypeface(context, template.fontStyle)
        val sansTypeface = ResourcesCompat.getFont(context, R.font.plus_jakarta_sans) ?: Typeface.SANS_SERIF
        val (firstName, secondName) = invitation.displayCouplePair()

        var y = 232f

        val blessingPaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
            color = accentColor
            textSize = 29f
            typeface = sansTypeface
            textAlign = Paint.Align.CENTER
        }
        y = drawCenteredMultiline(canvas, invitation.familyBlessing, blessingPaint, width / 2f, y, 820)
        y += 42f

        val couplePaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
            color = primaryColor
            textSize = if (template.fontStyle == "great_vibes") 116f else 94f
            typeface = if (template.fontStyle == "great_vibes") displayTypeface else Typeface.create(displayTypeface, Typeface.BOLD)
            textAlign = Paint.Align.CENTER
        }
        canvas.drawText(firstName, width / 2f, y + 84f, couplePaint)
        y += 120f

        val ampPaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
            color = accentColor
            textSize = 54f
            typeface = Typeface.create(displayTypeface, Typeface.ITALIC)
            textAlign = Paint.Align.CENTER
        }
        canvas.drawText("&", width / 2f, y + 40f, ampPaint)
        y += 78f

        canvas.drawText(secondName, width / 2f, y + 74f, couplePaint)
        y += 122f

        val dividerPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = accentColor
            strokeWidth = 3f
        }
        canvas.drawLine(width / 2f - 180f, y, width / 2f + 180f, y, dividerPaint)
        y += 54f

        val datePaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
            color = primaryColor
            textSize = 44f
            typeface = Typeface.create(displayTypeface, Typeface.BOLD)
            textAlign = Paint.Align.CENTER
        }
        canvas.drawText(invitation.weddingDateLabel, width / 2f, y + 36f, datePaint)
        y += 70f

        val venuePaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.parseColor("#3B2B30")
            textSize = 33f
            typeface = sansTypeface
            textAlign = Paint.Align.CENTER
        }
        y = drawCenteredMultiline(canvas, invitation.primaryVenueName, venuePaint, width / 2f, y, 800)
        y += 38f

        val bodyPaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.parseColor("#5A4A4F")
            textSize = 29f
            typeface = sansTypeface
            textAlign = Paint.Align.CENTER
        }
        y = drawCenteredMultiline(canvas, invitation.welcomeMessage, bodyPaint, width / 2f, y, 780)
        y += 46f

        if (invitation.events.isNotEmpty()) {
            val sectionPaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
                color = accentColor
                textSize = 27f
                typeface = Typeface.create(sansTypeface, Typeface.BOLD)
                textAlign = Paint.Align.CENTER
            }
            canvas.drawText("CELEBRATION SCHEDULE", width / 2f, y + 24f, sectionPaint)
            y += 56f

            val eventTitlePaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
                color = primaryColor
                textSize = 33f
                typeface = Typeface.create(displayTypeface, Typeface.BOLD)
                textAlign = Paint.Align.CENTER
            }
            val eventSubPaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.parseColor("#5A4A4F")
                textSize = 25f
                typeface = sansTypeface
                textAlign = Paint.Align.CENTER
            }
            invitation.events.take(3).forEach { ev ->
                if (y < height - 290f) {
                    canvas.drawText(ev.title, width / 2f, y + 26f, eventTitlePaint)
                    y += 40f
                    canvas.drawText("${ev.dateLabel} • ${ev.timeLabel} • ${ev.venue}", width / 2f, y + 22f, eventSubPaint)
                    y += 54f
                }
            }
        }

        val cleanSlug = WeddingInvitation.sanitizeSlug(invitation.slug)
        if (cleanSlug.length >= 3 && y < height - 235f) {
            val linkPaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
                color = primaryColor
                textSize = 25f
                typeface = Typeface.create(sansTypeface, Typeface.BOLD)
                textAlign = Paint.Align.CENTER
            }
            canvas.drawText("$cleanSlug.ovidsi.com", width / 2f, height - 236f, linkPaint)
        }

        if (!isWatermarkFreePro) {
            val watermarkPaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.argb(185, Color.red(primaryColor), Color.green(primaryColor), Color.blue(primaryColor))
                textSize = 24f
                typeface = sansTypeface
                textAlign = Paint.Align.CENTER
            }
            canvas.drawText("Crafted with OvidSi", width / 2f, height - 188f, watermarkPaint)
        }

        return bitmap
    }

    private fun drawCenteredMultiline(
        canvas: Canvas,
        text: String,
        paint: TextPaint,
        centerX: Float,
        startY: Float,
        maxWidth: Int
    ): Float {
        if (text.isBlank()) return startY
        val leftPaint = TextPaint(paint).apply { textAlign = Paint.Align.LEFT }
        val layout = StaticLayout.Builder
            .obtain(text, 0, text.length, leftPaint, maxWidth)
            .setAlignment(Layout.Alignment.ALIGN_CENTER)
            .setLineSpacing(6f, 1.1f)
            .build()
        canvas.save()
        canvas.translate(centerX - maxWidth / 2f, startY)
        layout.draw(canvas)
        canvas.restore()
        return startY + layout.height
    }

    private fun buildInteractiveHtml(
        invitation: WeddingInvitation,
        template: WeddingTemplate,
        isWatermarkFreePro: Boolean
    ): String {
        val (firstRaw, secondRaw) = invitation.displayCouplePair()
        val firstName = escapeHtml(firstRaw)
        val secondName = escapeHtml(secondRaw)
        val blessing = escapeHtml(invitation.familyBlessing).replace("\n", "<br/>")
        val dateLabel = escapeHtml(invitation.weddingDateLabel)
        val venue = escapeHtml(invitation.primaryVenueName)
        val welcome = escapeHtml(invitation.welcomeMessage)
        val wardrobe = escapeHtml(invitation.wardrobeGuide)
        val nearby = escapeHtml(invitation.nearbyPlaces)
        val videoHref = invitation.videoLink.trim().takeIf {
            it.startsWith("https://") || it.startsWith("http://")
        }
        val mapUrl = "https://www.google.com/maps/search/?api=1&query=${
            URLEncoder.encode(invitation.primaryVenueMapQuery.ifBlank { invitation.primaryVenueName }, "UTF-8")
        }"

        val eventsHtml = invitation.events.joinToString("\n") { ev ->
            val evMap = "https://www.google.com/maps/search/?api=1&query=${
                URLEncoder.encode(ev.mapQuery.ifBlank { ev.venue }, "UTF-8")
            }"
            """
            <div class="event-card">
              <div class="event-title">${escapeHtml(ev.title)}</div>
              <div class="event-meta">${escapeHtml(ev.dateLabel)} &bull; ${escapeHtml(ev.timeLabel)}</div>
              <div class="event-venue">${escapeHtml(ev.venue)}</div>
              ${if (ev.dressCode.isNotBlank()) "<div class=\"event-dress\">Attire: ${escapeHtml(ev.dressCode)}</div>" else ""}
              <a class="map-btn" href="$evMap" target="_blank" rel="noopener">Get Venue Directions</a>
            </div>
            """.trimIndent()
        }

        val revealLabel = when (invitation.openingStyle) {
            "envelope" -> "Tap Wax Seal to Open"
            "curtain" -> "Tap to Part Royal Curtains"
            "arch" -> "Tap Temple Arch to Enter"
            else -> "Tap Royal Doors to Enter"
        }

        val footerHtml = if (isWatermarkFreePro) {
            """<footer class="footer">With Love &bull; $firstName &amp; $secondName</footer>"""
        } else {
            """<footer class="footer">Crafted with <strong>OvidSi</strong> &mdash; Wedding Invitation Pages Maker</footer>"""
        }

        val wardrobeHtml = if (wardrobe.isNotBlank()) {
            """
            <div class="info-card">
              <div class="info-title">Wardrobe Guide</div>
              <div class="info-body">$wardrobe</div>
            </div>
            """.trimIndent()
        } else ""

        val nearbyHtml = if (nearby.isNotBlank()) {
            """
            <div class="info-card">
              <div class="info-title">Explore Nearby Places</div>
              <div class="info-body">$nearby</div>
            </div>
            """.trimIndent()
        } else ""

        val videoHtml = if (!videoHref.isNullOrBlank()) {
            """
            <div class="info-card" style="text-align:center;">
              <div class="info-title">Wedding Film &amp; Live Stream</div>
              <a class="map-btn" href="${escapeHtml(videoHref)}" target="_blank" rel="noopener">Watch Celebration Film</a>
            </div>
            """.trimIndent()
        } else ""

        return """
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>$firstName &amp; $secondName — Wedding Invitation</title>
<style>
  :root {
    --primary: ${template.primaryHex};
    --accent: ${template.accentHex};
    --surface: ${template.surfaceHex};
    --ink: #23171B;
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: Georgia, 'Times New Roman', serif;
    background: var(--surface);
    color: var(--ink);
    min-height: 100vh;
    overflow-x: hidden;
  }
  .curtain-overlay {
    position: fixed; inset: 0; z-index: 50;
    display: flex; cursor: pointer;
    transition: opacity 0.85s ease;
  }
  .curtain-overlay.opened { pointer-events: none; opacity: 0; }
  .door {
    flex: 1; background: linear-gradient(160deg, var(--primary), #1D060D);
    border: 3px solid var(--accent);
    transition: transform 1.15s cubic-bezier(0.22, 1, 0.36, 1);
  }
  .curtain-overlay.opened .door-left { transform: translateX(-105%); }
  .curtain-overlay.opened .door-right { transform: translateX(105%); }
  .seal {
    position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%);
    width: 152px; height: 152px; border-radius: 50%;
    background: radial-gradient(circle, #F5DA99, var(--accent));
    border: 4px solid #FFF7E2;
    color: var(--primary);
    display: flex; flex-direction: column; align-items: center; justify-content: center;
    text-align: center; padding: 12px;
    box-shadow: 0 18px 40px rgba(0,0,0,0.45);
  }
  .seal strong { font-size: 26px; letter-spacing: 2px; }
  .seal span { font-family: system-ui, sans-serif; font-size: 11px; margin-top: 6px; font-weight: 600; }
  .page {
    max-width: 680px; margin: 0 auto; padding: 36px 20px 64px;
    text-align: center;
  }
  .frame {
    background: #FFFFFF;
    border: 2px solid var(--accent);
    border-radius: 28px;
    padding: 36px 24px;
    box-shadow: 0 16px 40px rgba(92, 17, 36, 0.08);
  }
  .blessing {
    font-family: system-ui, sans-serif; font-size: 13px; letter-spacing: 0.8px;
    color: var(--accent); text-transform: uppercase; line-height: 1.6;
    margin-bottom: 18px;
  }
  h1 { font-size: 42px; color: var(--primary); line-height: 1.15; margin: 6px 0; }
  .amp { font-size: 28px; color: var(--accent); font-style: italic; margin: 4px 0; }
  .date-pill {
    display: inline-block; margin: 20px 0 10px; padding: 10px 24px;
    border-radius: 999px; background: var(--primary); color: #FFFDF9;
    font-family: system-ui, sans-serif; font-size: 14px; font-weight: 600;
  }
  .venue { font-size: 17px; color: var(--ink); margin-top: 6px; }
  .welcome {
    font-family: system-ui, sans-serif; font-size: 15px; color: #5C4A4F;
    line-height: 1.7; margin: 20px auto; max-width: 520px;
  }
  .countdown {
    display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px;
    margin: 24px 0;
  }
  .cd-box {
    background: var(--surface); border: 1px solid var(--accent);
    border-radius: 16px; padding: 12px 6px;
  }
  .cd-num { font-size: 24px; font-weight: bold; color: var(--primary); }
  .cd-lbl { font-family: system-ui, sans-serif; font-size: 11px; color: #6E5D62; text-transform: uppercase; }
  .scratch-card {
    margin: 22px 0; padding: 20px; border-radius: 20px;
    background: linear-gradient(135deg, var(--accent), #E4C37A);
    color: #FFFDF9; cursor: pointer;
    font-family: system-ui, sans-serif;
  }
  .scratch-card.revealed {
    background: var(--surface); color: var(--primary);
    border: 1.5px dashed var(--accent);
  }
  .section-title {
    margin: 30px 0 14px; font-size: 24px; color: var(--primary);
  }
  .event-card, .info-card {
    background: var(--surface); border: 1px solid #E5D6BC;
    border-radius: 18px; padding: 18px; margin-bottom: 14px; text-align: left;
  }
  .event-title, .info-title { font-size: 18px; color: var(--primary); font-weight: bold; }
  .event-meta, .event-venue, .event-dress, .info-body {
    font-family: system-ui, sans-serif; font-size: 13px; color: #5C4A4F; margin-top: 6px; line-height: 1.55;
  }
  .map-btn {
    display: inline-block; margin-top: 12px; padding: 10px 18px;
    border-radius: 999px; background: var(--primary); color: #FFFDF9;
    text-decoration: none; font-family: system-ui, sans-serif; font-size: 12px; font-weight: 600;
  }
  .rsvp-box {
    margin-top: 26px; padding: 22px; border-radius: 20px;
    background: var(--surface); border: 1px solid #E5D6BC; text-align: left;
    font-family: system-ui, sans-serif;
  }
  .rsvp-box input, .rsvp-box textarea {
    width: 100%; padding: 10px 12px; margin-top: 8px;
    border: 1px solid #D8C7AB; border-radius: 12px; font-size: 14px;
  }
  .rsvp-box button {
    margin-top: 12px; padding: 11px 22px; border: none; border-radius: 999px;
    background: var(--primary); color: #FFFDF9; font-weight: 600; cursor: pointer;
  }
  .footer {
    margin-top: 28px; font-family: system-ui, sans-serif; font-size: 12px; color: #7C6A6F;
  }
</style>
</head>
<body>
  <div class="curtain-overlay" id="overlay" onclick="openInvite()">
    <div class="door door-left"></div>
    <div class="door door-right"></div>
    <div class="seal">
      <strong>${escapeHtml(firstRaw.take(1).uppercase())} &amp; ${escapeHtml(secondRaw.take(1).uppercase())}</strong>
      <span>$revealLabel</span>
    </div>
  </div>

  <main class="page">
    <div class="frame">
      <div class="blessing">$blessing</div>
      <h1>$firstName</h1>
      <div class="amp">&amp;</div>
      <h1>$secondName</h1>
      <div class="date-pill">$dateLabel</div>
      <div class="venue">$venue</div>
      <p class="welcome">$welcome</p>
      <a class="map-btn" href="$mapUrl" target="_blank" rel="noopener">Open Main Venue in Google Maps</a>

      ${if (invitation.showCountdown) """
      <div class="countdown" id="countdown">
        <div class="cd-box"><div class="cd-num" id="d">--</div><div class="cd-lbl">Days</div></div>
        <div class="cd-box"><div class="cd-num" id="h">--</div><div class="cd-lbl">Hours</div></div>
        <div class="cd-box"><div class="cd-num" id="m">--</div><div class="cd-lbl">Mins</div></div>
        <div class="cd-box"><div class="cd-num" id="s">--</div><div class="cd-lbl">Secs</div></div>
      </div>
      """.trimIndent() else ""}

      ${if (invitation.showScratchDate) """
      <div class="scratch-card" id="scratch" onclick="revealDate()">
        <strong>Tap to Reveal Save-the-Date</strong>
      </div>
      """.trimIndent() else ""}

      <h2 class="section-title">Celebration Schedule</h2>
      $eventsHtml

      $wardrobeHtml
      $nearbyHtml
      $videoHtml

      ${if (invitation.showRsvpSection) """
      <div class="rsvp-box">
        <strong style="color:var(--primary);font-size:16px;">Send Your Wishes &amp; RSVP</strong>
        <input id="gName" placeholder="Your Name" />
        <textarea id="gMsg" rows="3" placeholder="Write a warm blessing for $firstName &amp; $secondName..."></textarea>
        <button onclick="submitWish()">Send Blessings</button>
        <p id="wishStatus" style="margin-top:8px;font-size:13px;color:var(--primary);"></p>
      </div>
      """.trimIndent() else ""}

      $footerHtml
    </div>
  </main>

<script>
  function openInvite() {
    document.getElementById('overlay').classList.add('opened');
  }
  function revealDate() {
    const el = document.getElementById('scratch');
    el.classList.add('revealed');
    el.innerHTML = '<strong>Save the Date: $dateLabel</strong><div style="margin-top:4px;font-size:13px;">$venue</div>';
  }
  function submitWish() {
    const n = document.getElementById('gName').value.trim();
    if (!n) return;
    document.getElementById('wishStatus').textContent = 'Thank you, ' + n + '! Your blessings have been recorded.';
    document.getElementById('gName').value = '';
    document.getElementById('gMsg').value = '';
  }
  const targetMs = ${invitation.weddingDateMillis};
  function tick() {
    const dEl = document.getElementById('d');
    if (!dEl) return;
    const diff = Math.max(0, targetMs - Date.now());
    const days = Math.floor(diff / 86400000);
    const hrs = Math.floor((diff % 86400000) / 3600000);
    const mins = Math.floor((diff % 3600000) / 60000);
    const secs = Math.floor((diff % 60000) / 1000);
    dEl.textContent = days;
    document.getElementById('h').textContent = hrs;
    document.getElementById('m').textContent = mins;
    document.getElementById('s').textContent = secs;
  }
  tick();
  setInterval(tick, 1000);
</script>
</body>
</html>
        """.trimIndent()
    }

    private fun parseHexSafe(hex: String, fallback: Int): Int =
        try { Color.parseColor(hex) } catch (_: Exception) { fallback }

    private fun escapeHtml(raw: String): String = raw
        .replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
        .replace("\"", "&quot;")
        .replace("'", "&#39;")
}
