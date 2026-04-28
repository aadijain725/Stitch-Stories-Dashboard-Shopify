# OAuth Setup for stitch-stories-8967

Goal: Get an Admin API access token for `stitch-stories-8967.myshopify.com`
using the existing `Stitch Stories Data Hub` app (Client ID: `2dfcd14548ecdb580a9ae5d15a8e220d`).

---

## Step 1: Open PowerShell and prep the session

```powershell
$env:PATH = "C:\Users\bhavy\AppData\Roaming\npm;C:\Program Files\nodejs;" + $env:PATH
cd "C:\Users\bhavy\OneDrive\Desktop\StitchStories_Dashboard"
shopify version
```

You should see `3.94.2`.

---

## Step 2: Initialize a minimal local project linked to the existing app

```powershell
shopify app init --client-id 2dfcd14548ecdb580a9ae5d15a8e220d --template none --name stitchstories-link --package-manager npm
```

This will:
- Open your browser → log in to Shopify (use your Dev Dashboard org `76428197` account)
- Create folder `stitchstories-link/` linked to your existing app
- Generate `shopify.app.toml` with the app config

If prompted "Where to host your app?" → pick **Shopify** or skip if no prompt.

---

## Step 3: Move into the project and start the dev session

```powershell
cd stitchstories-link
shopify app dev --store stitch-stories-8967.myshopify.com
```

This will:
- Start a Cloudflare tunnel (handles redirect URLs automatically)
- Open your browser
- Prompt you to install/reinstall the app on `stitch-stories-8967`
- Confirm scopes: `read_customers`, `read_orders`, `read_products`
- Issue an access token

Leave it running. Don't close the terminal yet.

---

## Step 4: Find the access token

While `shopify app dev` is running, the access token is stored in:
- The Cloudflare tunnel session (in-memory)
- Shopify CLI's session cache: `%LOCALAPPDATA%\Shopify\Cli\sessions\`
- The CLI process's environment

To extract it, in a **second** PowerShell window, run:

```powershell
Get-ChildItem "$env:LOCALAPPDATA\Shopify" -Recurse -Filter "*.json" | Select-String "access_token"
```

If that doesn't work, the token will be visible in the dev server's verbose logs. Re-run with `--verbose`:

```powershell
shopify app dev --store stitch-stories-8967.myshopify.com --verbose
```

Look for `access_token` in the logs.

---

## Step 5: Paste the token here

Once you have it (starts with `shpua_` for Dev Dashboard apps, or `shpat_` for legacy), paste it back to me and I'll wire up the dashboard data fetcher.

---

## Troubleshooting

**"App not in this organization"** — The app is in Dev Dashboard org `76428197` but you're logged in to Partners org `4880327`. Run `shopify auth logout` then retry.

**Browser hangs / nothing happens** — Run `shopify auth logout` and try Step 2 again.

**"Cannot install on this store"** — The store may not be linked to your account. In that case, log in to `https://admin.shopify.com/store/stitch-stories-8967` in the same browser first.
