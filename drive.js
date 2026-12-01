// Google Drive: sign in (read-only), pick the top lyrics folder, and read every song
// in it and its subfolders. Each first-level subfolder is a band/project.
const Drive = (() => {
  const SCOPE = 'https://www.googleapis.com/auth/drive.readonly';
  const FOLDER = 'application/vnd.google-apps.folder';
  const GDOC = 'application/vnd.google-apps.document';
  const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  const MAX_DEPTH = 6;

  let token = null, tokenExpires = 0, tokenClient = null;

  const cfg = () => window.CONFIG || {};
  function configured() { return !!(cfg().GOOGLE_CLIENT_ID && cfg().GOOGLE_API_KEY); }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      if (document.querySelector(`script[src="${src}"]`)) return resolve();
      const s = document.createElement('script');
      s.src = src; s.async = true; s.onload = resolve;
      s.onerror = () => reject(new Error('Could not load Google sign-in. Are you online?'));
      document.head.append(s);
    });
  }

  // Must be called from a click (Google opens a popup).
  async function getToken() {
    if (token && Date.now() < tokenExpires - 60000) return token;
    await loadScript('https://accounts.google.com/gsi/client');
    return new Promise((resolve, reject) => {
      if (!tokenClient) {
        tokenClient = google.accounts.oauth2.initTokenClient({
          client_id: cfg().GOOGLE_CLIENT_ID, scope: SCOPE, callback: () => {},
        });
      }
      tokenClient.callback = resp => {
        if (resp.error) return reject(new Error('Google sign-in failed: ' + resp.error));
        token = resp.access_token; tokenExpires = Date.now() + resp.expires_in * 1000;
        resolve(token);
      };
      tokenClient.error_callback = err => reject(new Error('Google sign-in was closed or blocked' + (err && err.type ? ` (${err.type})` : '')));
      tokenClient.requestAccessToken({ prompt: token ? '' : undefined });
    });
  }

  async function pickFolder() {
    const tok = await getToken();
    await loadScript('https://apis.google.com/js/api.js');
    await new Promise(r => gapi.load('picker', r));
    return new Promise(resolve => {
      const view = new google.picker.DocsView(google.picker.ViewId.FOLDERS)
        .setIncludeFolders(true).setSelectFolderEnabled(true).setMimeTypes(FOLDER);
      const b = new google.picker.PickerBuilder()
        .setTitle('Choose your top lyrics folder (the one that holds your band folders)')
        .addView(view).setOAuthToken(tok).setDeveloperKey(cfg().GOOGLE_API_KEY)
        .setCallback(d => {
          if (d.action === google.picker.Action.PICKED) resolve({ id: d.docs[0].id, name: d.docs[0].name });
          else if (d.action === google.picker.Action.CANCEL) resolve(null);
        });
      if (cfg().GOOGLE_APP_ID) b.setAppId(cfg().GOOGLE_APP_ID);
      b.build().setVisible(true);
    });
  }

  async function api(path, asBuffer) {
    const tok = await getToken();
    const res = await fetch('https://www.googleapis.com/drive/v3/' + path, { headers: { Authorization: 'Bearer ' + tok } });
    if (!res.ok) throw new Error(`Drive error ${res.status}: ${(await res.text()).slice(0, 200)}`);
    return asBuffer ? res.arrayBuffer() : (path.includes('/export') ? res.text() : res.json());
  }

  async function listChildren(folderId) {
    const q = encodeURIComponent(`'${folderId}' in parents and trashed=false and (mimeType='${FOLDER}' or mimeType='${GDOC}' or mimeType='${DOCX}')`);
    let out = [], page = '';
    do {
      const r = await api(`files?q=${q}&fields=nextPageToken,files(id,name,mimeType,modifiedTime)&pageSize=1000` +
        `&supportsAllDrives=true&includeItemsFromAllDrives=true${page ? '&pageToken=' + page : ''}`);
      out = out.concat(r.files); page = r.nextPageToken;
    } while (page);
    return out;
  }

  // Walk the folder tree. path = folder names below the top folder, e.g. ['Sci-fi Band', 'Album 2'].
  async function listSongFiles(rootId, onProgress) {
    const files = [];
    const queue = [{ id: rootId, path: [] }];
    while (queue.length) {
      const { id, path } = queue.shift();
      onProgress && onProgress(path.join(' › ') || 'top folder');
      for (const f of await listChildren(id)) {
        if (f.mimeType === FOLDER) { if (path.length < MAX_DEPTH) queue.push({ id: f.id, path: [...path, f.name] }); }
        else files.push({ ...f, path });
      }
    }
    return files;
  }

  async function getText(file) {
    if (file.mimeType === GDOC) {
      const t = await api(`files/${file.id}/export?mimeType=text/plain`);
      return t.replace(/^﻿/, '').replace(/\r/g, '').trim();
    }
    const buf = await api(`files/${file.id}?alt=media&supportsAllDrives=true`, true);
    return docxToText(buf);
  }

  return { configured, getToken, pickFolder, listSongFiles, getText, GDOC, DOCX };
})();

// Word (.docx) to plain text: one paragraph per lyric line, blank paragraphs kept as verse breaks.
async function docxToText(arrayBuffer) {
  if (!window.mammoth) throw new Error('The Word reader did not load. Check the internet connection.');
  const { value } = await mammoth.extractRawText({ arrayBuffer });
  return value.replace(/\r/g, '').replace(/\n\n/g, '\n').trim();
}
