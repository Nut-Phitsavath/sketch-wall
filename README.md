# sketch wall

Every sketch, taped up on one wall in the order it was drawn. Drop an image into a Google Drive folder and it shows up on the site within about an hour.

How it works: a GitHub Action runs every 15 minutes, reads the Drive folder, makes two sizes of each image, and uploads the finished site to Cloudflare Pages. Images are never stored in git.

## Adding art

1. Put the image in the **Sketch Wall** folder in Google Drive. JPG, PNG, WebP or iPhone HEIC photos, straight from the phone.
2. Naming is optional. Any name works: the date comes from when the photo was taken (or, failing that, the day you uploaded it). To set the date or a title yourself, start the name with the date drawn:
   `2026-03-02 two-minute gestures.jpg`
   Camera names like `IMG_5242.jpg` show as "untitled"; any other name shows as the title.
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

You need three things from Cloudflare: an empty **Pages project**, your **Account ID**, and an **API token**. Don't connect it to GitHub: the GitHub job uploads the finished site (with your images) itself.

**a. Create the Pages project**

1. Sign up / log in at <https://dash.cloudflare.com/>.
2. Left menu → **Workers & Pages** (under "Compute") → **Create application**.
3. Ignore the five big options ("Upload your static files" makes a *Worker*, not a Pages project). Click the small link at the bottom: **"Continue to Pages"**.
4. Choose **Upload assets** (not "Connect to Git").
5. Project name: `sketch-wall` → **Create project**. Your address will be `sketch-wall.pages.dev` (or a variant if the name is taken).
6. It asks for a first upload. Make a text file on your desktop called `hello.txt` with anything in it, drag it in, **Deploy**. This is only a placeholder; the GitHub job replaces it on its first run.

*No dashboard?* Same result from a terminal in this folder:
```powershell
npx wrangler login                                                  # opens the browser to sign in
npx wrangler pages project create sketch-wall --production-branch main
```

**b. Copy your Account ID**

7. Go back to **Workers & Pages**. The **Account ID** is in the right-hand column (or in the address bar: `dash.cloudflare.com/<this long id>/...`). Copy it somewhere.

**c. Make an API token**

8. Top-right profile icon → **Profile** → **API Tokens** → **Create Token**.
9. Scroll to "Custom token" → **Get started**.
10. Name: `sketch-wall deploy`. Under **Permissions** pick: `Account` · `Cloudflare Pages` · `Edit`. Leave the rest.
11. **Continue to summary** → **Create Token** → copy it now (Cloudflare shows it once).

If the project ended up with a name other than `sketch-wall`, add a GitHub repository **variable** (not secret) named `PAGES_PROJECT` with that name.

### 3. GitHub

1. Push this repo to GitHub with `main` as the default branch.
2. Repo → **Settings → Secrets and variables → Actions → New repository secret**, add four secrets:

   | Name | Value |
   |---|---|
   | `GDRIVE_KEY` | the whole contents of the `.json` key file |
   | `DRIVE_FOLDER_ID` | the folder ID from step 1.7 |
   | `CLOUDFLARE_API_TOKEN` | the token from step 2c |
   | `CLOUDFLARE_ACCOUNT_ID` | the account ID from step 2b |

3. **Actions** tab → **sync and deploy → Run workflow**. When it goes green, open your `*.pages.dev` address.

After that it runs on its own every 15 minutes (free, because the repo is public; keep it hourly if you make the repo private). Runs where nothing changed finish in under a minute and deploy nothing. GitHub often runs that schedule hours late, so also set up step 4. For an instant update by hand: **Actions → sync and deploy → Run workflow**.

### 4. Instant sync (recommended)

GitHub often delays the 15-minute schedule by hours. This small script runs in your own Google account, checks the folder every 5 minutes, and starts the sync only when something changed, so a new sketch shows up within about 5 minutes.

**a. A GitHub key that can only start this workflow**

1. GitHub → your picture → **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
2. Name `sketch-wall drive trigger`, expiration up to 1 year (put a reminder in your calendar).
3. **Repository access → Only select repositories →** `sketch-wall`.
4. **Permissions → Repository permissions → Actions → Read and write**. Leave everything else as "No access".
5. **Generate token** and copy it (it is shown once).

**b. The script**

1. Open [script.google.com](https://script.google.com) → **New project**, name it `sketch wall trigger`.
2. Delete what is in `Code.gs` and paste the contents of [`drive-trigger/Code.gs`](drive-trigger/Code.gs).
3. Left sidebar **⚙ Project Settings → Script properties → Add script property**, add two:

   | Property | Value |
   |---|---|
   | `DRIVE_FOLDER_ID` | the same folder ID as the GitHub secret |
   | `GITHUB_TOKEN` | the token from 4a |

4. Back in the editor, pick **setup** in the function list at the top and click **Run**. Google asks for permission (see your Drive files, connect to an external service, run on a timer): allow it. If it says "Google hasn't verified this app", click **Advanced → Go to sketch wall trigger**; it is your own script.
5. Done. **Executions** in the left sidebar lists each check; "Drive changed: sync started" means it started a run, and the Actions tab on GitHub shows it.

The 15-minute GitHub schedule stays on as a backup.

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

Specs and the approved prototype: `docs/superpowers/specs/` and `docs/prototype/sketch-wall.html`.
