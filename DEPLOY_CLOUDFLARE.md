# AIFitCheck — Cloudflare Pages Deployment Guide

## 1. Connect GitHub Repository to Cloudflare Pages (Zero-Cost Static Hosting)
1. Open the [Cloudflare Dashboard](https://dash.cloudflare.com) → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
2. Select **`imaro0523-byte/aifitcheck`** and configure these exact build settings:

| Setting | Value |
| --- | --- |
| **Production branch** | `main` |
| **Framework preset** | `Next.js (Static HTML Export)` (or `None`) |
| **Build command** | `npm run build` |
| **Build output directory** | `out` |
| **Node.js version** | Auto-detected from `.node-version` (`20`) |

3. Click **Save and Deploy**. Cloudflare Pages builds ~458 static HTML files into `out/` and serves them globally with `$0` bandwidth & `0` Workers invocations.

---

## 2. Environment Variables (Phase 1 → Phase 2 Domain Switch)
`src/lib/site-config.ts` controls every canonical URL, sitemap entry, `robots.txt`, JSON-LD tag, and PNG spec card watermark from **one** environment variable:

| Phase | Variable | Value |
| --- | --- | --- |
| **Phase 1 (Launch)** | `NEXT_PUBLIC_SITE_URL` | `https://aifitcheck.pages.dev` *(default if unset)* |
| **Phase 2 (Custom Domain)** | `NEXT_PUBLIC_SITE_URL` | `https://aifitcheck.com` |
| **Optional Issue Link Override** | `NEXT_PUBLIC_REPORT_URL` | `https://github.com/imaro0523-byte/aifitcheck/issues/new` *(default)* |

> After updating `NEXT_PUBLIC_SITE_URL` in Cloudflare Pages → **Settings → Environment variables**, trigger a fresh deployment so `sitemap.xml`, `robots.txt`, and canonical URLs update automatically.

---

## 3. Enable Weekly Automated AI Data Sync PRs (GitHub Actions)
- Workflow: `.github/workflows/weekly-ai-sync.yml` (runs every Monday `04:00 UTC` + manual `workflow_dispatch`).
- **Required Repository Settings:**
  1. Go to GitHub Repo → **Settings → Actions → General → Workflow permissions**.
  2. Ensure **Allow GitHub Actions to create and approve pull requests** is enabled.
- **Optional Free Gemini API Summaries:**
  1. Go to GitHub Repo → **Settings → Secrets and variables → Actions**.
  2. Add repository secret `GEMINI_API_KEY` (the script runs cleanly even without it).

---

## 4. Google AdSense Launch Checklist
- Replace the placeholder comment in `public/ads.txt` with your live publisher line:
  `google.com, pub-XXXXXXXXXXXXXXXX, DIRECT, f08c47fec0942fa0`
- All `<AdSlot />` components already reserve fixed minimum heights (`100px` / `250px`) for `CLS = 0.00`.
- All 4 mandatory trust pages (`/about/`, `/privacy/`, `/disclaimer/`, `/contact/`) are live across `en`, `ko`, `ja`, and `es`.

---

## 5. Optional Direct CLI Deploy (Wrangler)
Because `wrangler.jsonc` is pre-configured, you can also deploy `out/` directly from any local terminal:
```bash
npm run build
npx wrangler pages deploy out --project-name=aifitcheck
```
