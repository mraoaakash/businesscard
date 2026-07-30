# FolioCard

A privacy-first virtual business card generator. Editing, image processing, QR creation and ZIP export happen entirely in the browser. No contact data is transmitted to a server.

FolioCard sends one empty anonymous signal after the first successful export of each distinct card on a device. The signal updates a public aggregate counter. Configuration hashing and duplicate prevention happen locally; no card content, hash, cookie or persistent identifier is sent to the counter.

## Local development

Requires Node.js 22.13 or newer.

```bash
npm install
npm run dev
```

Open the local URL shown in the terminal. Drafts are saved to `localStorage`.

## Production build

```bash
npm run test
npm run build
```

The production build is written to `dist/client/`. The app uses relative/static-safe assets and works under a GitHub repository subpath.

## Deploy the generator to GitHub Pages

The included `.github/workflows/deploy.yml` builds and deploys on every push to `main`.

1. Push the repository to GitHub.
2. In **Settings → Pages**, choose **GitHub Actions** as the source.
3. Push to `main` or run the workflow manually.

For a custom domain, enter it in **Settings → Pages**, add the DNS records GitHub provides, and optionally add a `CNAME` file to `public/`.

For manual deployment, run `npm run build` and publish the contents of `dist/client/` with any static hosting service.

## Card configuration

Use **Export JSON** to download a portable configuration. Use **Import JSON** in the editor to restore it. Images are embedded as processed data URLs, so configuration files can be large.

A public URL is optional. When present, FolioCard uses it for link sharing, the QR code, canonical metadata and the vCard website field. Without one, the QR encodes the contact directly and users can share a self-contained HTML card or `.vcf` contact file through any compatible messaging app.

## Publish an exported card

1. Choose **Export site** in FolioCard.
2. Extract the ZIP.
3. Create a separate GitHub repository and upload every extracted file.
4. In **Settings → Pages**, select **Deploy from a branch**, then `main` and `/ (root)`.

The archive includes `index.html`, `card.json`, `.nojekyll`, deployment instructions and an optional GitHub Actions workflow. It has no runtime dependencies and also opens directly from the filesystem.

After deployment, all exported details become publicly accessible. FolioCard adds no behavioral analytics or tracking.
