# Cloudflare + Render setup (free plan)

This puts a free CDN in front of the Next.js app so cached public pages load fast even when the Render service is waking up. No paid Cloudflare plan is required.

## 1. Add the site to Cloudflare

1. Create a free Cloudflare account → **Add a site** → `edualttech.com`.
2. Cloudflare scans existing DNS records. Keep the ones you need.
3. Change the domain's nameservers at your registrar to the two Cloudflare nameservers shown.
4. Wait for Cloudflare to report **Active**.

## 2. Point DNS at Render

In Render, open the **frontend** web service → **Settings → Custom Domains** → add:

- `www.edualttech.com`
- `edualttech.com` (optional redirect to `www`)

Render will show required DNS records. In Cloudflare **DNS → Records**, add them:

| Type | Name | Target |
| --- | --- | --- |
| CNAME | `www` | your-render-frontend.onrender.com |
| CNAME (or A records for root) | `@` | your-render-frontend.onrender.com |

- Set **Proxy status** to **Proxied** (orange cloud) once the Render custom domain is verified.
- If Render asks for an ACME/verification record, add it and leave that specific record **DNS only** until verification succeeds.

## 3. Enable free speed features

In Cloudflare → **Speed → Optimization**:

- **Brotli compression**: On
- **Auto Minify**: JavaScript, CSS, HTML — On
- **Polish**: **Lossy** (automatically serves WebP to supporting browsers)
- **Rocket Loader**: Off (it can break Next.js hydration)

## 4. Cache HTML without caching private pages

Go to **Caching → Cache Rules** and create:

**Rule 1 — Cache public HTML**

- Expression:
  ```
  (http.request.method eq "GET" and
   not (http.request.uri.path contains "/dashboard") and
   not (http.request.uri.path contains "/login") and
   not (http.request.uri.path contains "/signup") and
   not (http.request.uri.path contains "/auth") and
   not (http.request.uri.path contains "/checkout") and
   not (http.request.uri.path contains "/verify-email") and
   not (http.request.uri.path contains "/reactivate") and
   not (http.request.uri.path contains "/api"))
  ```
- Setting: **Eligible for cache**, **Edge TTL: Respect origin**, **Browser TTL: Respect origin**

The Next.js app now sends `Cache-Control: public, s-maxage=...` on public pages and uses the origin TTL, so Cloudflare caches them automatically. Auth/dashboard/checkout paths are excluded.

> Avoid a blanket **Cache Everything** page rule — it can cache signed-in pages and leak data between users.

## 5. Verify

```bash
curl -sI https://www.edualttech.com/ | grep -iE 'cf-cache-status|cache-control|content-encoding'
```

Expected on a cached public page:

```
cache-control: public, s-maxage=86400, stale-while-revalidate=604800
cf-cache-status: HIT
content-encoding: br
```

After the first `MISS`, a second request should be `HIT`.

## Notes

- Static image files under `/media/` and `/fonts/` already have 1-year immutable cache headers from `next.config.ts`.
- The three landing-page photos are pre-generated `.webp` files and served directly (`unoptimized`), so they never hit Render's image optimizer.
- `og-image.jpg` stays JPEG because some social crawlers do not support WebP for preview images.
