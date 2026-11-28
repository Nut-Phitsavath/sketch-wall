# sketch wall

Every sketch, taped up on one wall in the order it was drawn. Drop an image into a Google Drive folder and it shows up on the site within about an hour.

How it works: a GitHub Action runs every hour, reads the Drive folder, makes two sizes of each image, and uploads the finished site to Cloudflare Pages. Images are never stored in git.

## Adding art

1. Put the image in the **Sketch Wall** folder in Google Drive. JPG, PNG or WebP. (iPhone HEIC photos are skipped: export them as JPG first.)
2. Name it with the date you drew it, a space, then the title:
   `2026-03-02 two-minute gestures.jpg`
   A file without a valid date at the start is skipped and listed in the Action log.
3. Optional note: right-click the file in Drive → **File information → Details**, and type into **Description** (for example `2B graphite, 20 min`). It shows under the sketch.

Renaming a file updates its title and date. Deleting it removes it from the site at the next run. Links to a sketch keep working when you add or rename other sketches.

## One-time setup

You need three free accounts: Google (you have one), GitHub and Cloudflare. None of them needs a card.

### 1. A robot login for Google Drive (service account)

1. Go to <https://console.cloud.google.com/>, sign in, and create a project (top bar → project picker → **New project**, name it `sketch-wall`).
2. In the search bar type **Google Drive API**, open it, click **Enable**.
3. Menu → **IAM & Admin → Service Accounts → Create service account**. Name: `sketch-wall-reader`. Click **Done** (no roles needed).
4. Click the new account → **Keys → Add key → Create new key → JSON**. A `.json` file downloads. Keep it private; never commit it.
5. Copy the account's email (looks like `sketch-wall-reader@sketch-wall-123.iam.gserviceaccount.com`).
6. In Google Drive, right-click your **Sketch Wall** folder → **Share**, paste that email, set it to **Viewer**, untick "Notify", **Share**. The folder stays private.
7. Open the folder in Drive. Its ID is the last part of the address bar: `drive.google.com/drive/folders/`**`1AbC...xyz`**.

### 2. Cloudflare Pages

1. Sign up at <https://dash.cloudflare.com/>.
2. **Workers & Pages → Create → Pages → Upload assets**. Project name: `sketch-wall` (your site will be `sketch-wall.pages.dev`, or a variant if taken). Upload any small file to create it; the Action replaces it.
3. Your **Account ID** is on the right side of the Workers & Pages overview page. Copy it.
4. Profile icon → **My Profile → API Tokens → Create Token → Create Custom Token**. Permission: **Account · Cloudflare Pages · Edit**. Create, then copy the token (shown once).

If Cloudflare gave the project a different name than `sketch-wall`, add a repository **variable** (not secret) named `PAGES_PROJECT` with that name.

### 3. GitHub

1. Push this repo to GitHub with `main` as the default branch.
2. Repo → **Settings → Secrets and variables → Actions → New repository secret**, add four secrets:

   | Name | Value |
   |---|---|
   | `GDRIVE_KEY` | the whole contents of the `.json` key file |
   | `DRIVE_FOLDER_ID` | the folder ID from step 1.7 |
   | `CLOUDFLARE_API_TOKEN` | the token from step 2.4 |
   | `CLOUDFLARE_ACCOUNT_ID` | the account ID from step 2.3 |

3. **Actions** tab → **sync and deploy → Run workflow**. When it goes green, open your `*.pages.dev` address.

After that it runs on its own at 17 minutes past every hour. Runs where nothing changed finish in under a minute and deploy nothing.

### If it stops updating

GitHub pauses scheduled Actions after 60 days without any commits. While you keep drawing, the Action commits `public/manifest.json` itself, which keeps it awake. After a long break: **Actions → sync and deploy →** click **Enable workflow** if shown, then **Run workflow**.

If a run fails, open it in the Actions tab; skipped files and errors are listed in the **Sync from Google Drive** step. A failed run never replaces the live site.

## Local development

```sh
npm install
npm run fixture   # makes ~40 sample sketches in fixture-public/ (no Drive needed)
npm run dev       # http://localhost:5173
npm test          # unit tests
npm run e2e       # browser tests (uses your installed Chrome)
```

The About text and social links live in `src/ui/about.ts`.

Specs and the approved prototype: `docs/superpowers/specs/` and `docs/prototype/sketch-wall.html`.
