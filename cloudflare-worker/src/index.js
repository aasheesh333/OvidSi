/**
 * OvidSi Wildcard Subdomain Edge Host (*.ovidsi.com)
 *
 * Security & Anti-Tampering Architecture:
 * - Runs 100% server-side at the Cloudflare edge.
 * - Authenticates to Firebase Firestore via short-lived RS256 Service Account OAuth2 JWT.
 * - Zero Firebase keys, zero Firestore REST endpoints, and zero template JSON are exposed to the browser.
 * - Renders hardened Server-Side HTML with strict CSP, X-Frame-Options, and X-Robots-Tag headers.
 */

let cachedToken = null;
let cachedTokenExpiryMs = 0;

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const rootDomain = (env.ROOT_DOMAIN || "ovidsi.com").toLowerCase();
    const host = url.hostname.toLowerCase();

    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method Not Allowed", { status: 405 });
    }

    // Root domain landing page
    if (host === rootDomain || host === `www.${rootDomain}`) {
      return htmlResponse(renderRootLandingHtml(rootDomain), 200, 300);
    }

    // Extract subdomain slug from <slug>.ovidsi.com (or ?slug=... on workers.dev preview)
    let slug = "";
    if (host.endsWith(`.${rootDomain}`)) {
      slug = host.slice(0, -(rootDomain.length + 1));
    } else if (url.searchParams.has("slug")) {
      slug = url.searchParams.get("slug") || "";
    }

    slug = slug.trim().toLowerCase();
    if (!/^[a-z0-9][a-z0-9\-]{1,46}[a-z0-9]$/.test(slug)) {
      return htmlResponse(renderNotFoundHtml(slug || "invitation", rootDomain), 404, 30);
    }

    // Edge cache lookup for fast global delivery
    const cache = caches.default;
    const cacheKey = new Request(`https://${slug}.${rootDomain}/`, { method: "GET" });
    const cached = await cache.match(cacheKey);
    if (cached) {
      return cached;
    }

    try {
      const siteData = await fetchPublishedSiteFromFirestore(slug, env);
      if (!siteData) {
        return htmlResponse(renderNotFoundHtml(slug, rootDomain), 404, 30);
      }

      const response = htmlResponse(renderWeddingInvitationHtml(siteData, rootDomain), 200, 120);
      ctx.waitUntil(cache.put(cacheKey, response.clone()));
      return response;
    } catch (err) {
      console.error("OvidSi edge render error:", err && err.message ? err.message : err);
      return htmlResponse(renderServiceNoticeHtml(rootDomain), 503, 10);
    }
  },
};

function htmlResponse(html, status = 200, maxAgeSeconds = 60) {
  return new Response(html, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": `public, max-age=${maxAgeSeconds}, s-maxage=${maxAgeSeconds}`,
      "X-Frame-Options": "DENY",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "X-Robots-Tag": "noindex, nofollow, noarchive",
      "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
      "Content-Security-Policy": [
        "default-src 'none'",
        "style-src 'unsafe-inline' https://fonts.googleapis.com",
        "font-src https://fonts.gstatic.com",
        "script-src 'unsafe-inline'",
        "img-src 'self' data:",
        "base-uri 'none'",
        "form-action 'none'",
        "frame-ancestors 'none'",
      ].join("; "),
    },
  });
}

async function fetchPublishedSiteFromFirestore(slug, env) {
  const projectId = env.FIREBASE_PROJECT_ID;
  const databaseId = env.FIRESTORE_DATABASE_ID;
  if (!projectId || !databaseId || !env.FIREBASE_CLIENT_EMAIL || !env.FIREBASE_PRIVATE_KEY) {
    throw new Error("Missing Firebase Service Account Worker secrets.");
  }

  const accessToken = await getGoogleAccessToken(env.FIREBASE_CLIENT_EMAIL, env.FIREBASE_PRIVATE_KEY);
  const endpoint = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(databaseId)}/documents/published_sites/${encodeURIComponent(slug)}`;

  const res = await fetch(endpoint, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/json",
    },
  });

  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(`Firestore REST error ${res.status}`);
  }

  const doc = await res.json();
  if (!doc || !doc.fields) return null;
  return decodeFirestoreFields(doc.fields);
}

async function getGoogleAccessToken(clientEmail, rawPrivateKey) {
  const now = Date.now();
  if (cachedToken && now < cachedTokenExpiryMs - 60_000) {
    return cachedToken;
  }

  const iat = Math.floor(now / 1000);
  const exp = iat + 3500;
  const header = base64UrlEncode(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = base64UrlEncode(
    JSON.stringify({
      iss: clientEmail,
      scope: "https://www.googleapis.com/auth/datastore",
      aud: "https://oauth2.googleapis.com/token",
      exp,
      iat,
    })
  );

  const unsignedJwt = `${header}.${claim}`;
  const pem = rawPrivateKey.replace(/\\n/g, "\n");
  const keyData = pemToArrayBuffer(pem);
  const cryptoKey = await crypto.subtle.importKey(
    "pkcs8",
    keyData,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"]
  );

  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    cryptoKey,
    new TextEncoder().encode(unsignedJwt)
  );
  const assertion = `${unsignedJwt}.${base64UrlEncodeBytes(new Uint8Array(signature))}`;

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: `grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=${encodeURIComponent(assertion)}`,
  });

  if (!tokenRes.ok) {
    throw new Error(`OAuth2 token exchange failed (${tokenRes.status})`);
  }

  const tokenJson = await tokenRes.json();
  cachedToken = tokenJson.access_token;
  cachedTokenExpiryMs = now + (tokenJson.expires_in || 3500) * 1000;
  return cachedToken;
}

function pemToArrayBuffer(pem) {
  const cleaned = pem
    .replace(/-----BEGIN PRIVATE KEY-----/g, "")
    .replace(/-----END PRIVATE KEY-----/g, "")
    .replace(/\s+/g, "");
  const binary = atob(cleaned);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

function base64UrlEncode(str) {
  return base64UrlEncodeBytes(new TextEncoder().encode(str));
}

function base64UrlEncodeBytes(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function decodeFirestoreValue(val) {
  if (!val || typeof val !== "object") return null;
  if ("stringValue" in val) return val.stringValue;
  if ("booleanValue" in val) return Boolean(val.booleanValue);
  if ("integerValue" in val) return Number(val.integerValue);
  if ("doubleValue" in val) return Number(val.doubleValue);
  if ("timestampValue" in val) return val.timestampValue;
  if ("nullValue" in val) return null;
  if ("arrayValue" in val) {
    return (val.arrayValue.values || []).map(decodeFirestoreValue);
  }
  if ("mapValue" in val) {
    return decodeFirestoreFields(val.mapValue.fields || {});
  }
  return null;
}

function decodeFirestoreFields(fields) {
  const out = {};
  for (const [k, v] of Object.entries(fields)) {
    out[k] = decodeFirestoreValue(v);
  }
  return out;
}

function escapeHtml(raw) {
  return String(raw ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeHex(hex, fallback) {
  return typeof hex === "string" && /^#[0-9A-Fa-f]{6}$/.test(hex) ? hex : fallback;
}

function safeExternalUrl(raw) {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return "";
}

function resolveFontConfig(fontStyle) {
  switch (fontStyle) {
    case "cinzel":
      return {
        googleQuery: "Cinzel:wght@500;700&family=Plus+Jakarta+Sans:wght@400;600",
        displayCss: "'Cinzel', Georgia, serif",
      };
    case "great_vibes":
      return {
        googleQuery: "Great+Vibes&family=Plus+Jakarta+Sans:wght@400;600",
        displayCss: "'Great Vibes', Georgia, cursive",
      };
    case "cormorant":
      return {
        googleQuery: "Cormorant+Garamond:wght@600;700&family=Plus+Jakarta+Sans:wght@400;600",
        displayCss: "'Cormorant Garamond', Georgia, serif",
      };
    default:
      return {
        googleQuery: "Playfair+Display:wght@600;700&family=Plus+Jakarta+Sans:wght@400;600",
        displayCss: "'Playfair Display', Georgia, serif",
      };
  }
}

function renderWeddingInvitationHtml(site, rootDomain) {
  const hostSide = site.hostSide === "groom" ? "groom" : "bride";
  const firstRaw = hostSide === "groom" ? (site.groomName || "Rohan") : (site.brideName || "Ananya");
  const secondRaw = hostSide === "groom" ? (site.brideName || "Ananya") : (site.groomName || "Rohan");

  const first = escapeHtml(firstRaw);
  const second = escapeHtml(secondRaw);
  const monogram = `${escapeHtml(firstRaw.slice(0, 1).toUpperCase())} &amp; ${escapeHtml(secondRaw.slice(0, 1).toUpperCase())}`;
  const blessing = escapeHtml(site.familyBlessing || "Together with their loving families").replace(/\n/g, "<br/>");
  const dateLabel = escapeHtml(site.weddingDateLabel || "");
  const venue = escapeHtml(site.primaryVenueName || "");
  const welcome = escapeHtml(site.welcomeMessage || "With joyful hearts, we invite you to celebrate our union.");
  const wardrobe = escapeHtml(site.wardrobeGuide || "");
  const nearby = escapeHtml(site.nearbyPlaces || "");
  const videoUrl = safeExternalUrl(site.videoLink);
  const mapQuery = encodeURIComponent(site.primaryVenueMapQuery || site.primaryVenueName || "Wedding Venue");
  const mapUrl = `https://www.google.com/maps/search/?api=1&query=${mapQuery}`;

  const primary = safeHex(site.primaryHex, "#5C1124");
  const accent = safeHex(site.accentHex, "#C6922E");
  const surface = safeHex(site.surfaceHex, "#FAF6F0");
  const openingStyle = site.openingStyle || "doors";
  const fontCfg = resolveFontConfig(site.fontStyle);
  const showCountdown = site.showCountdown !== false && Number(site.weddingDateMillis) > 0;
  const showScratch = site.showScratchDate !== false;
  const watermarkEnabled = site.watermarkEnabled !== false;
  const events = Array.isArray(site.events) ? site.events : [];

  const revealText =
    openingStyle === "envelope"
      ? "Tap Wax Seal to Open"
      : openingStyle === "curtain"
        ? "Tap to Part Velvet Curtains"
        : openingStyle === "arch"
          ? "Tap Temple Arch to Enter"
          : "Tap Royal Doors to Enter";

  const eventsHtml = events
    .map((ev) => {
      const evMap = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ev.mapQuery || ev.venue || "")}`;
      return `
        <article class="card">
          <h3>${escapeHtml(ev.title || "")}</h3>
          <p class="meta">${escapeHtml(ev.dateLabel || "")} &bull; ${escapeHtml(ev.timeLabel || "")}</p>
          <p class="sub">${escapeHtml(ev.venue || "")}</p>
          ${ev.dressCode ? `<p class="attire">Dress Code: ${escapeHtml(ev.dressCode)}</p>` : ""}
          <a class="pill-btn" href="${evMap}" target="_blank" rel="noopener noreferrer">Venue Directions</a>
        </article>`;
    })
    .join("");

  const footerHtml = watermarkEnabled
    ? `<footer class="footer">Crafted with <strong>OvidSi</strong> &mdash; ${escapeHtml(rootDomain)}</footer>`
    : `<footer class="footer">With Love &bull; ${first} &amp; ${second}</footer>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${first} &amp; ${second} &mdash; Wedding Invitation</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=${fontCfg.googleQuery}&display=swap" rel="stylesheet" />
  <style>
    :root { --primary:${primary}; --accent:${accent}; --surface:${surface}; --ink:#23171B; }
    * { box-sizing:border-box; margin:0; padding:0; }
    body {
      background: var(--surface); color: var(--ink);
      font-family: 'Plus Jakarta Sans', system-ui, sans-serif;
      min-height: 100vh; overflow-x: hidden; -webkit-user-select: none; user-select: none;
    }
    .overlay {
      position: fixed; inset: 0; z-index: 60; display: flex; cursor: pointer;
      transition: opacity 0.85s ease;
    }
    .overlay.opened { opacity: 0; pointer-events: none; }
    .panel {
      flex: 1; background: linear-gradient(165deg, var(--primary), #18050B);
      border: 2px solid var(--accent);
      transition: transform 1.15s cubic-bezier(0.22, 1, 0.36, 1);
    }
    .overlay.opened .panel-left { transform: translateX(-106%); }
    .overlay.opened .panel-right { transform: translateX(106%); }
    .overlay.arch.opened .panel-left, .overlay.arch.opened .panel-right { transform: translateY(-106%); }
    .seal {
      position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%);
      width: 160px; height: 160px; border-radius: 50%;
      background: radial-gradient(circle, #F7E1A8, var(--accent));
      border: 3px solid #FFF9E9; color: var(--primary);
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      text-align: center; padding: 14px; box-shadow: 0 20px 44px rgba(0,0,0,0.45);
    }
    .seal strong { font-family: ${fontCfg.displayCss}; font-size: 28px; letter-spacing: 2px; }
    .seal span { font-size: 11px; font-weight: 600; margin-top: 6px; color: #36131C; }
    main { max-width: 660px; margin: 0 auto; padding: 32px 16px 56px; text-align: center; }
    .hero {
      background: #FFFFFF; border: 1.5px solid var(--accent); border-radius: 28px;
      padding: 36px 24px; box-shadow: 0 18px 44px rgba(35, 23, 27, 0.08);
    }
    .blessing { font-size: 12px; letter-spacing: 1px; text-transform: uppercase; color: var(--accent); line-height: 1.6; }
    h1 { font-family: ${fontCfg.displayCss}; font-size: 46px; color: var(--primary); line-height: 1.12; margin: 8px 0; }
    .amp { font-family: ${fontCfg.displayCss}; font-size: 30px; color: var(--accent); font-style: italic; }
    .date-pill {
      display: inline-block; margin: 18px 0 10px; padding: 10px 24px; border-radius: 999px;
      background: var(--primary); color: #FFFDF9; font-size: 14px; font-weight: 600;
    }
    .venue { font-size: 16px; font-weight: 600; color: var(--ink); margin-top: 4px; }
    .welcome { font-size: 14px; color: #5D4C51; line-height: 1.7; margin: 16px auto 20px; max-width: 480px; }
    .pill-btn {
      display: inline-block; margin-top: 10px; padding: 11px 22px; border-radius: 999px;
      background: var(--primary); color: #FFFDF9; text-decoration: none; font-size: 13px; font-weight: 600;
    }
    .countdown { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin: 22px 0; }
    .cd { background: #FFFFFF; border: 1px solid var(--accent); border-radius: 18px; padding: 12px 6px; }
    .cd b { font-size: 24px; color: var(--primary); display: block; }
    .cd span { font-size: 11px; color: #6B5A5F; text-transform: uppercase; }
    .scratch {
      margin: 20px 0; padding: 22px 18px; border-radius: 22px; cursor: pointer;
      background: linear-gradient(135deg, var(--accent), #E9CA82, var(--accent));
      color: #FFFDF9; font-weight: 600; border: 1.5px solid var(--accent);
    }
    .scratch.revealed { background: #FFFFFF; color: var(--primary); border-style: dashed; }
    .section-title { font-family: ${fontCfg.displayCss}; font-size: 26px; color: var(--primary); margin: 28px 0 14px; }
    .card {
      background: #FFFFFF; border: 1px solid rgba(198,146,46,0.45); border-radius: 22px;
      padding: 20px; margin-bottom: 14px; text-align: left;
    }
    .card h3 { font-family: ${fontCfg.displayCss}; font-size: 21px; color: var(--primary); }
    .card .meta { font-size: 13px; font-weight: 600; color: var(--accent); margin-top: 4px; }
    .card .sub, .card .attire { font-size: 13px; color: #5D4C51; margin-top: 4px; line-height: 1.55; }
    .footer { margin-top: 28px; font-size: 12px; color: #6F5D62; }
  </style>
</head>
<body oncontextmenu="return false">
  <div class="overlay ${openingStyle === "arch" ? "arch" : ""}" id="ov" onclick="document.getElementById('ov').classList.add('opened')">
    <div class="panel panel-left"></div>
    <div class="panel panel-right"></div>
    <div class="seal">
      <strong>${monogram}</strong>
      <span>${revealText}</span>
    </div>
  </div>

  <main>
    <section class="hero">
      <div class="blessing">${blessing}</div>
      <h1>${first}</h1>
      <div class="amp">&amp;</div>
      <h1>${second}</h1>
      ${dateLabel ? `<div class="date-pill">${dateLabel}</div>` : ""}
      ${venue ? `<div class="venue">${venue}</div>` : ""}
      <p class="welcome">${welcome}</p>
      <a class="pill-btn" href="${mapUrl}" target="_blank" rel="noopener noreferrer">Open Venue in Google Maps</a>
    </section>

    ${showCountdown ? `
    <section class="countdown" aria-label="Wedding Countdown">
      <div class="cd"><b id="d">--</b><span>Days</span></div>
      <div class="cd"><b id="h">--</b><span>Hours</span></div>
      <div class="cd"><b id="m">--</b><span>Mins</span></div>
      <div class="cd"><b id="s">--</b><span>Secs</span></div>
    </section>` : ""}

    ${showScratch ? `
    <section class="scratch" id="sc" onclick="revealSaveDate()">
      Tap Gold Foil to Reveal Save-the-Date
    </section>` : ""}

    ${eventsHtml ? `<h2 class="section-title">Celebration Schedule</h2>${eventsHtml}` : ""}

    ${wardrobe ? `<section class="card"><h3>Wardrobe Guide</h3><p class="sub">${wardrobe}</p></section>` : ""}
    ${nearby ? `<section class="card"><h3>Explore Nearby Places</h3><p class="sub">${nearby}</p></section>` : ""}
    ${videoUrl ? `<section class="card" style="text-align:center;"><h3>Wedding Film &amp; Live Stream</h3><a class="pill-btn" href="${escapeHtml(videoUrl)}" target="_blank" rel="noopener noreferrer">Watch Celebration Video</a></section>` : ""}

    ${footerHtml}
  </main>

  <script>
    function revealSaveDate() {
      var el = document.getElementById('sc');
      if (!el) return;
      el.classList.add('revealed');
      el.innerHTML = '<div style="font-size:11px;letter-spacing:1.4px;color:var(--accent);">SAVE THE DATE</div><div style="font-size:22px;margin-top:4px;">${dateLabel}</div><div style="font-size:13px;color:#5D4C51;margin-top:4px;">${venue}</div>';
    }
    var targetMs = ${Number(site.weddingDateMillis) || 0};
    if (targetMs > 0) {
      function tick() {
        var dEl = document.getElementById('d');
        if (!dEl) return;
        var diff = Math.max(0, targetMs - Date.now());
        dEl.textContent = Math.floor(diff / 86400000);
        document.getElementById('h').textContent = Math.floor((diff % 86400000) / 3600000);
        document.getElementById('m').textContent = Math.floor((diff % 3600000) / 60000);
        document.getElementById('s').textContent = Math.floor((diff % 60000) / 1000);
      }
      tick();
      setInterval(tick, 1000);
    }
  </script>
</body>
</html>`;
}

function renderRootLandingHtml(rootDomain) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>OvidSi &mdash; Wedding Invitation Pages Maker</title>
  <style>
    body { margin:0; font-family: Georgia, serif; background:#FAF6F0; color:#23171B; display:grid; place-items:center; min-height:100vh; padding:24px; text-align:center; }
    .box { max-width:520px; background:#FFF; border:1.5px solid #C6922E; border-radius:28px; padding:40px 28px; box-shadow:0 16px 40px rgba(92,17,36,0.08); }
    h1 { color:#5C1124; font-size:40px; margin-bottom:8px; }
    p { font-family: system-ui, sans-serif; color:#5D4C51; line-height:1.6; font-size:15px; }
  </style>
</head>
<body>
  <div class="box">
    <h1>OvidSi</h1>
    <p>Bespoke interactive wedding invitation pages hosted at <strong>your-names.${escapeHtml(rootDomain)}</strong>. Create and publish your personalized celebration link inside the OvidSi Android app.</p>
  </div>
</body>
</html>`;
}

function renderNotFoundHtml(slug, rootDomain) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Invitation Not Found &mdash; OvidSi</title>
  <style>
    body { margin:0; font-family: system-ui, sans-serif; background:#FAF6F0; color:#23171B; display:grid; place-items:center; min-height:100vh; padding:24px; text-align:center; }
    .box { max-width:460px; background:#FFF; border:1px solid #DFD2BC; border-radius:24px; padding:34px 24px; }
    h1 { font-family: Georgia, serif; color:#5C1124; font-size:28px; margin-bottom:10px; }
    p { color:#5D4C51; font-size:14px; line-height:1.6; }
  </style>
</head>
<body>
  <div class="box">
    <h1>Invitation Not Published Yet</h1>
    <p><strong>${escapeHtml(slug)}.${escapeHtml(rootDomain)}</strong> is currently available or has not been deployed yet from the OvidSi app.</p>
  </div>
</body>
</html>`;
}

function renderServiceNoticeHtml(rootDomain) {
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /><title>OvidSi</title></head>
<body style="font-family:system-ui,sans-serif;text-align:center;padding:48px;background:#FAF6F0;color:#5C1124;">
  <h2>OvidSi Hosting Setup Pending</h2>
  <p>Configure your Cloudflare Worker secrets (FIREBASE_CLIENT_EMAIL &amp; FIREBASE_PRIVATE_KEY) to activate ${escapeHtml(rootDomain)} pages.</p>
</body>
</html>`;
}
