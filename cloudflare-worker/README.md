# OvidSi Cloudflare Wildcard Subdomain Hosting (`*.ovidsi.com`)

This Cloudflare Worker serves every wedding invitation deployed from the OvidSi Android app at `https://<slug>.ovidsi.com` using hardened Server-Side Rendering (SSR) with zero exposed Firebase keys or raw client JSON.

## 1. Cloudflare DNS Setup (One-Time)
In your Cloudflare Dashboard for `ovidsi.com` -> **DNS -> Records**:
- Add an **A** record: Name `*`, IPv4 `192.0.2.1`, Proxy status **Proxied (Orange Cloud)**.
- Add an **A** record: Name `@`, IPv4 `192.0.2.1`, Proxy status **Proxied (Orange Cloud)**.

## 2. Firebase Service Account Key
In Firebase Console -> **Project Settings -> Service Accounts -> Generate new private key**, copy:
- `client_email`
- `private_key`

## 3. Connect & Deploy with Cloudflare CLI (Wrangler)
```bash
cd cloudflare-worker
npm install
npx wrangler login
npx wrangler secret put FIREBASE_CLIENT_EMAIL
npx wrangler secret put FIREBASE_PRIVATE_KEY
npx wrangler deploy
```

## Optional: Automatic Deploy from GitHub Actions
Add `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` to your GitHub Repository Secrets, then run the **Deploy OvidSi Cloudflare Worker** workflow in GitHub Actions.
