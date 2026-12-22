# DB Secure Authenticator (Web)

[![Add to HACS](https://my.home-assistant.io/badges/hacs.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=JuanmanDev&repository=db-secure-authenticator-web&category=plugin)

[![Open in Visual Studio Code](https://img.shields.io/badge/Open_in-VS_Code-0078d7?logo=visualstudiocode)](https://open.vscode.dev/JuanmanDev/db-secure-authenticator-web)

A web-based banking authenticator implementing the same core functionality as Deutsche Bank's mobile Secure Authenticator: device activation with single-use codes, PIN-protected TOTP tokens, push transaction approval with CRONTO visual verification, and challenge/response sign-in confirmation.

## Stack

- **Nuxt 4** (SPA mode) + **Vue 3.5** + **Pinia** + **@nuxt/ui**
- **Nitro** server routes as the "bank backend" (persistent via `data/db.json`)
- **WebCrypto** for all client-side crypto (HMAC-SHA1 TOTP, PBKDF2 + AES-256-GCM vault)
- **Node crypto** on the server (HMAC TOTP, PBKDF2 token derivation, OCRA-style responses, SSE push stream)

## Quick start

```bash
npm install
npm run dev
# open http://localhost:3000
```

Production with Bun / Docker:

```bash
bun install
bun run build:bun
bun run .output/server/index.mjs
```

Or via Docker (`oven/bun:1-alpine`):

```bash
docker build -t db-secure-authenticator-web .
docker run -p 3000:3000 -v db-data:/app/data db-secure-authenticator-web
```

## Installation via HACS

This repository is HACS-compatible (category: **plugin**).

1. Make sure [HACS](https://hacs.xyz) is installed on your Home Assistant instance.
2. Click the badge below (or add the repository manually — see alternative below):

   [![Add to HACS](https://my.home-assistant.io/badges/hacs.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=JuanmanDev&repository=db-secure-authenticator-web&category=plugin)

3. The repository appears in HACS → search for **DB Secure Authenticator** → download it.

<details>
<summary><strong>Manual addition (if the badge doesn't work)</strong></summary>

1. In HACS: ⋮ (top-right) → **Custom repositories**.
2. Repository: `JuanmanDev/db-secure-authenticator-web`
3. Category: **Plugin** → **Add**.
4. Search for "DB Secure Authenticator" in HACS and download it.

</details>

> **Note:** this is a full Nuxt 4 web application (with its own Node backend), not a Lovelace card. Via HACS it lands under `config/custom_components/` / the HACS download directory as a plugin entry; to actually run the authenticator, use it as a web app alongside Home Assistant (e.g. as a Panel or iframe add-on reference) and start it with `npm install && npm run build && node .output/server/index.mjs`.

## First activation (important)

The server ships with **one provisioned activation code: `60829329`**.

1. Open the app → accept the terms → *Add a device token*.
2. Enter the 8-digit code — the server assigns your serial + sequence number automatically.
3. Choose a PIN (min 5 digits). The token is sealed into an AES-256-GCM vault derived from your PIN (PBKDF2, 10k iterations) — it never exists in plaintext storage.
4. Unlock with the PIN → you get a live 30-second TOTP.

> **Rate limit (real, server-side):** a wrong code locks activation for **15 minutes**. The lock survives server restarts (persisted). Codes are single-use — a consumed code is removed from the database.

## Daily use

- **TOTP**: `/home` shows the rotating one-time password (30 s window).
- **Approvals**: send a transfer from `/banking` (Banking Portal), approve it in `/transaction` by matching the **CRONTO pattern + 4-digit number** (the pattern is derived deterministically from the transaction data via HMAC — a wrong number is rejected server-side).
- **Sign-in challenges**: the portal can push a challenge; answering produces an OCRA-style HMAC response.
- **Push delivery**: the authenticator subscribes via SSE (`/api/notifications/stream`) with 4-second polling fallback.
- **Settings**: rotate your push identifier, or delete the device token (requires a new activation code to re-register).

## Linking portal ↔ authenticator

The Banking Portal needs your **push identifier** (the web equivalent of an FCM token): copy it from the authenticator's *Settings* page and paste it into the portal's *Link device* field.

## Provisioning more activation codes

Codes come from the `AUTH_ACTIVATION_CODES` environment variable (comma-separated), consumed left-to-right:

```bash
# PowerShell
$env:AUTH_ACTIVATION_CODES = "60829329,71528364,94017382"; npm run dev
```

The first launch seeds the database with `60829329`. To reset everything, stop the server and delete `webauth/data/db.json`.

## Security model (what's real)

| Mechanism | Implementation |
|---|---|
| Token | TOTP (RFC 6238) HMAC-SHA1, 30 s / 6 digits, per-serial PBKDF2-derived seed |
| Vault | AES-256-GCM, key = PBKDF2(PIN, random salt, 10 000) — unseal only with the PIN |
| Activation codes | Single-use, server-persisted, 15-minute lockout after one failed attempt |
| CRONTO | HMAC-SHA256 pattern + number per transaction; approval requires the exact number |
| Challenge/response | OCRA-style double-HMAC (server salt + device key) |
| Push | SSE stream + polling, per-pushId delivery |

For demonstration/educational use — not affiliated with any bank, no real money involved.

---

## Sponsor

If this project helped you learn about MFA, TOTP, or authenticator architecture, consider **sponsoring the author** — every contribution keeps open-source security education alive.

<div align="center">

**[⭐ Star this repository](#) · [☕ Sponsor the author](https://github.com/sponsors)**

</div>

---

*This project was started using **GLM 5.3 Free** from **Token Router**.*
