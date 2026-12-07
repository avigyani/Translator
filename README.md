# Avigyani Translate — Kannada–English Translator

Free translator at **translate.avigyani.com** (Google Translate-style design).
Kannada ⇄ English, neural translation via Hugging Face (Helsinki-NLP opus-mt).

## Files
- `index.html` — the translator page (calls the Worker below)
- `worker.js` — Cloudflare Worker: proxies translation to Hugging Face, token stays secret
- `privacy.html`, `faq.html` — policy pages (AdSense)
- `CNAME` — `translate.avigyani.com` (GitHub Pages custom domain)

## Setup (his steps)
1. **GitHub Pages**: repo Settings → Pages → Branch `main`, folder `/ (root)` → Save.
   (Pages serves the site at avigyani.github.io/Translator/ until DNS is set.)
2. **DNS (BigRock)**: add CNAME record — Host `translate`, Value `avigyani.github.io`.
   Wait for DNS (minutes to a few hours), then translate.avigyani.com works.
3. **Hugging Face token**: huggingface.co → profile → Settings → Access Tokens →
   Create new token, type **Read**. Copy it (never paste it in chat or in this repo).
4. **Cloudflare Worker**: dash.cloudflare.com → Workers & Pages → Create →
   Create Worker → name it `avigyani-translate` → Deploy → Edit code → paste
   `worker.js` → Save and deploy. Then Settings → Variables → Add variable:
   type **Secret**, name `HF_TOKEN`, value = the token from step 3 → Save.
   Worker URL becomes `https://avigyani-translate.hospitalityabhi01.workers.dev`.
   (If the Worker name differs, update `WORKER_URL` in `index.html` and re-push.)
5. **AdSense**: add `translate.avigyani.com` in AdSense → Sites. The tag
   (`ca-pub-2089759388986732`) is already in `index.html`.

## How translation flows
Browser → Worker (workers.dev, CORS-locked to translate.avigyani.com)
→ Hugging Face Inference API (opus-mt-kn-en / opus-mt-en-kn) → back.
The HF token lives only as a Worker secret. Nothing secret is in this repo.
