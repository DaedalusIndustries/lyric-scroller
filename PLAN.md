# Lyric Scroller: Plan

A web app for the Chromebook that reads song lyrics from one Google Drive folder, builds a song menu, and scrolls the lyrics at a set pace. It's hosted free on GitHub Pages and installed on the Chromebook as an app.

## Decisions so far
| Topic | Decision |
|---|---|
| Code location | `C:\Users\Alex T\VS Code\lyric-scroller` |
| Pace | Each song uses **either** a scroll time (e.g. 3:30) **or** a speed number (1–10); live speed adjustment while playing |
| Lyrics source | One Google Drive folder that mixes native Google Docs and Word (.docx) files |
| Drive access | Sign in with Google once and pick the folder once. The app remembers the folder and builds the song menu from it |
| Bands / projects | The connected top folder holds one subfolder per band; deeper folders allowed. The menu is grouped by band with a band filter; each setlist belongs to one band (or "Any band") |
| First-version extras | Setlists |
| Hosting | GitHub repository `lyric-scroller` + GitHub Pages |

## How Drive access works
- On first run: **Sign in with Google** → **Pick folder** (Google's own folder picker) → the app lists the folder's Google Docs and .docx files.
- Google Docs are read as plain text. Word files are downloaded and converted with mammoth.js.
- The app only asks for **read-only** access. It never changes anything in your Drive.
- Lyrics are **cached on the Chromebook**, so the app still works offline (e.g. at a venue with no Wi-Fi). A **Refresh** button re-reads the folder to pick up new or edited songs.
- Google sign-ins in browser apps last about an hour. When it expires, Refresh asks for one click to sign in again, with no need to pick the folder again. Cached songs keep working without signing in.
- Each song's pace settings are saved in the app, linked to the file in Drive, so a refresh never resets them.

## One-time Google setup (you do this, I'll guide you step by step)
1. Create a project at console.cloud.google.com.
2. Enable the **Google Drive API** and the **Google Picker API**.
3. Set up the OAuth consent screen: type External, status "Testing", and add your own Google account as a test user. No Google review is needed for personal use.
4. Create an **OAuth Client ID** (Web application). Allowed origins: `https://<github-username>.github.io` and `http://localhost:8765` (for testing on the PC).
5. Create an **API key** (used by the folder picker).
6. Paste the Client ID and API key into `config.js`. Both are safe to make public; they only work from the allowed origins.

## Features (version 1)
- **Song menu** built from the Drive folder, with search
- **Player**: full screen, big text, reading-guide line, countdown before start, tap or Space to pause, ↑/↓ for speed, +/− for text size, R to restart, Esc to exit
- **Pace per song**: scroll time *or* speed number
- **Setlists**: create, name and reorder; play through in order with "next song" (→ or tap at the end)
- **Landscape ↔ portrait**: the layout adjusts as soon as the screen rotates, and the scroll stays on the same line, so rotating mid-song doesn't lose your place or restart the timing. Text size is remembered separately for landscape and portrait, since portrait is narrower. The app doesn't lock the orientation.
- **Screen stays on**: while the player is open, the app uses the browser's Screen Wake Lock so the Chromebook doesn't dim or sleep, even when paused between songs or during a setlist. It turns back on automatically if you switch away and come back, and it stops when you leave the player, so the normal battery saving returns. A small ☀ icon shows when it's active. (This needs the site to be on https, which GitHub Pages provides.)
- Installable on the Chromebook (PWA), works offline

## Later ideas
- Highlight the current line
- Foot pedal / Bluetooth remote support
- Sync settings and setlists across devices (e.g. store them in a file in the same Drive folder)

## Build steps
1. `git init` in this folder and add a `.gitignore`.
2. Rebuild the draft `index.html` into: `index.html`, `app.js`, `drive.js`, `config.js`, `style.css`, plus a manifest and service worker for install and offline use.
3. Test locally at `http://localhost:8765` (Node is already installed on this PC).
4. You do the Google setup; then we test the Drive folder end to end.
5. Create the GitHub repository and push. GitHub CLI isn't installed, so either install it (`winget install GitHub.cli`) or create the repository on github.com and I'll push.
6. Turn on GitHub Pages, open the site on the Chromebook, and choose **Install app**.
