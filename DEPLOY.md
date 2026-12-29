# Deploying `outrajas.tech`

This folder is a zero-build, zero-dependency static site (`index.html`, `styles.css`, `script.js`, `resume.pdf`, `favicon.svg`, `CNAME`, `robots.txt`, `sitemap.xml`, `404.html`).

## Option A — GitHub Pages (Free, Recommended)
1. Create a public repo `Outrajas/outrajas.tech` (or `Outrajas/Outrajas.github.io`) and push the contents of this `portfolio/` folder to `main`.
2. In repo **Settings → Pages**:
   - Source: `Deploy from a branch` → `main` / `/ (root)`
   - Custom domain: `outrajas.tech` (reads `CNAME` automatically)
   - Enable **Enforce HTTPS** once DNS propagates.
3. Add these DNS records at your registrar (do **NOT** touch existing `MX`/`TXT` records for `ojas@outrajas.tech` email!):
   - `A` `@` → `185.199.108.153`
   - `A` `@` → `185.199.109.153`
   - `A` `@` → `185.199.110.153`
   - `A` `@` → `185.199.111.153`
   - `CNAME` `www` → `outrajas.github.io.`

## Option B — Cloudflare Pages (Free, Fast Global Edge)
1. Push `portfolio/` to a GitHub repo and connect it in **Cloudflare Dashboard → Workers & Pages → Create → Pages**.
2. Leave build command **empty** and set build output directory to `/`.
3. Under **Custom domains**, add `outrajas.tech` (and optionally `www.outrajas.tech`). Existing email `MX` records stay untouched.

## Option C — Local Preview
```powershell
python -m http.server 8080 -d portfolio
```
Open `http://127.0.0.1:8080`.
