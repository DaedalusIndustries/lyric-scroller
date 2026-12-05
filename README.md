# Lyric Scroller

## Release the website and Chrome extension together

Run `powershell -ExecutionPolicy Bypass -File build-release.ps1` to create both ZIP files in `release/`. To enable Drive in the extension, add `-GoogleClientId YOUR_CHROME_EXTENSION_OAUTH_CLIENT_ID` to that command. Register the Chrome client for the stable Web Store extension ID. The website uses its own web client and needs its HTTPS origin authorised in Google Cloud. Public use of the current Drive permission requires Google verification unless an exception applies.

Unzip the web package into a directory on your HTTPS website. On iPhone, open it in Safari and use Share → Add to Home Screen. Open from that icon, import your songs and check offline playback before a gig. The Chrome ZIP is the package to submit for Web Store review. Select deferred publishing so you can publish the approved extension alongside the website. Bump the cache version in sw.js on subsequent website releases.

For paid access configure [Gumroad activation](GUMROAD.md) before building both packages. Blank licence settings give a free build. Test a real activation, then close and reopen both editions offline. Each installation keeps its own setlists, scrolling settings and downloaded lyrics.

During playback, drag **Speed** to change pace, touch **Start** to repeat the song from its countdown, or touch **Next section** to jump to the next blank-line-separated verse or chorus. The next-song button advances the setlist.

Scrolls song lyrics full screen at a set pace, for performing. It reads lyrics from a Google Drive folder (Google Docs and Word files), groups songs by band/project, and has setlists. It runs in Chrome and installs on a Chromebook as an app.

## How your Drive folder should look
```
Lyrics/                  ← the folder you connect
├── Nebula Riot/         ← each subfolder = a band/project
│   ├── Orbit Decay      (Google Doc)
│   └── Album 2/         ← deeper folders are fine; shown next to the song name
│       └── Event Horizon.docx
├── Folk Project/
└── Bar Band/
```
Write one lyric line per line. Leave a blank line between verses.

## Using it
- **Connect Drive folder** once. After that, use **Refresh** to pick up new or edited songs. Songs are saved on the device, so they still play offline.
- Click a song to set its pace: either a **scroll time** (e.g. 3:30, the whole song scrolls in that time) or a **speed number** (1–10). Also set the countdown and the text size for landscape and portrait.
- **Setlists** tab: make a setlist for a band, add songs, reorder them, and press ▶ Play setlist.
- While playing: **Space** or tap pauses · **↑/↓** faster/slower · **←/→** jump back/forward · **+/−** text size · **R** restart · **PgDn/N** next song · **PgUp/P** previous · **Esc** exit. Bluetooth page-turner pedals usually send PgDn/PgUp, so they work too.
- The screen stays on while the player is open (☀ shows at the top right).

## Run it on this PC (for testing)
```powershell
node serve.js
```
Then open http://localhost:8765 in Chrome.

## One-time Google setup (so the app can read your Drive folder)
1. Go to https://console.cloud.google.com and create a project (e.g. "Lyric Scroller").
2. **APIs & Services → Library**: enable **Google Drive API** and **Google Picker API**.
3. **APIs & Services → OAuth consent screen**: choose *External*, fill in the app name and your email, and leave the publishing status as **Testing**. Under **Test users**, add your own Google account. On the data access/scopes step, add `.../auth/drive.readonly`.
4. **APIs & Services → Credentials → Create credentials → OAuth client ID**: type *Web application*. Under **Authorized JavaScript origins**, add:
   - `http://localhost:8765`
   - `https://YOUR-GITHUB-USERNAME.github.io`
5. **Create credentials → API key**. Optionally restrict it to the Picker API and to the same two websites.
6. Copy the **Client ID** and the **API key** into `config.js`. Optionally also add the **project number** (shown on the project's dashboard) as `GOOGLE_APP_ID`.

When you first sign in, Google will warn you that the app isn't verified. That's expected for a personal app in Testing mode. Click *Continue*.

## Put it on GitHub and the Chromebook
1. On github.com, create a new **empty** repository called `lyric-scroller` (no README).
2. In this folder:
   ```powershell
   git add -A
   git commit -m "Lyric Scroller"
   git remote add origin https://github.com/YOUR-GITHUB-USERNAME/lyric-scroller.git
   git push -u origin main
   ```
3. On GitHub: **Settings → Pages → Build and deployment → Deploy from a branch → main / (root) → Save**. After a minute the site is live at `https://YOUR-GITHUB-USERNAME.github.io/lyric-scroller/`.
4. On the Chromebook, open that address in Chrome, then use the **Install** icon in the address bar (or ⋮ → Cast, save and share → Install page as app).

To publish changes later: `git add -A`, `git commit -m "what changed"`, then `git push`. The installed app picks up the update the next time it opens while online.

## Files
| File | What it does |
|---|---|
| `index.html`, `style.css` | Layout and look |
| `app.js` | Song menu, bands, song settings, setlists |
| `player.js` | Full-screen scrolling, pace, rotation, keeping the screen on |
| `drive.js` | Google sign-in, folder picker, reading Docs and Word files |
| `store.js` | Saves everything on the device |
| `config.js` | Your Google Client ID and API key |
| `sw.js`, `manifest.webmanifest`, `icon.svg` | Installing as an app and working offline |
| `serve.js` | Local test server |
