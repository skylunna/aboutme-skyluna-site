# Skyluna's Personal Site

A minimal personal website built with [Astro](https://astro.build) and [Tailwind CSS](https://tailwindcss.com).

## Tech Stack

- Astro
- Tailwind CSS v4
- TypeScript

## Getting Started

```bash
npm install
npm run dev
```

The dev server will start at `localhost:4321`.

## Build

```bash
npm run build
```

The production site will be generated in `./dist/`.

## Photos / Albums

Photos are stored in Alibaba Cloud OSS and referenced by URL — the site stays fully static and needs no credentials at build time.

### One-time OSS setup

1. Create a bucket in the [OSS console](https://oss.console.aliyun.com/):
   - **Name**: globally unique, e.g. `skyluna-photos`
   - **Region**: nearest to your visitors, e.g. `oss-cn-beijing`
   - **Access**: Public read (公共读) — photos are served as plain URLs
   - Optional: bind a custom domain / CDN and set it as `OSS_PUBLIC_BASE_URL`
2. Create a RAM user AccessKey with least-privilege permissions for this bucket (the `gallery/*` path must match your `OSS_PREFIX`):

   ```json
   {
     "Version": "1",
     "Statement": [
       { "Effect": "Allow", "Action": "oss:PutObject", "Resource": "acs:oss:*:*:<bucket>/gallery/*" },
       { "Effect": "Allow", "Action": "oss:ListObjects", "Resource": "acs:oss:*:*:<bucket>" }
     ]
   }
   ```

3. Copy `.env.example` to `.env` (already gitignored) and fill in the credentials. `OSS_PREFIX` sets the root folder inside the bucket (default `gallery`); photos live at `<prefix>/<album>/<filename>`.

### Adding / removing photos

- Register each album once in `src/data/gallery.ts` (`albums` array: slug, title, description, date).
- Upload a local folder to an album:

  ```bash
  npm run gallery:upload -- ./my-photos wander
  ```

  Files land under `gallery/wander/` in the bucket and `src/data/gallery.manifest.json` is refreshed automatically.
- Delete photos in the OSS console, then run `npm run gallery:sync` to refresh the manifest.
- Photos are ordered by filename — prefix with `01-`, `02-` … to control order; the first one becomes the album cover.
- Run `npm run build` afterwards. The build only reads the committed manifest, so CI needs no OSS credentials.

Thumbnails and lightbox images are resized and WebP-encoded on the fly through OSS image processing (`x-oss-process`).

Uploads made through `gallery:upload` tag each object with `Content-Disposition: attachment`, so download links save the original file with its proper filename (anonymous visitors cannot override response headers via URL on a public-read bucket). Photos uploaded manually through the console open inline instead of downloading.

The `wander/` and `moments/` folders currently in the bucket contain a few sample photos — delete them in the console (then `npm run gallery:sync`) once you upload your own.

### Private albums

An album registered with `private: true` in `src/data/gallery.ts` is hidden from the `/child` index and protected by a client-side password gate:

```ts
{ slug: 'private', title: 'Private', date: '2026', private: true, password: 'your-password' }
```

The page also carries `<meta name="robots" content="noindex, nofollow">` so search engines skip it. Upload to it like any other album (`npm run gallery:upload -- ./my-photos private`).

The photo list itself is encrypted at build time with a key derived from the album password (PBKDF2 + AES-256-GCM): the page source only contains ciphertext, and photos are decrypted in the browser after the correct password is entered. A wrong password simply fails to decrypt.

**Still a "keep honest people out" gate, not real security.** The password lives in this public repo, photo filenames appear in the committed manifest, and object URLs are publicly readable for anyone who knows them. Do not use it for truly sensitive photos. For real access control, put the bucket behind a serverless function that issues signed, expiring URLs after an auth check.
