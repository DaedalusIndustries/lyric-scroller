// Main screen: Drive folder connection, band-grouped song menu, song settings, setlists.
(() => {
  const $ = id => document.getElementById(id);
  const D = Store.data;
  let view = { kind: null, id: null };   // { kind: 'song' | 'setlist', id }

  const fmt = sec => { sec = Math.max(0, Math.round(sec)); return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'); };
  function parseDur(s) {
    s = String(s).trim();
    if (/^\d+:\d{1,2}$/.test(s)) { const [m, x] = s.split(':').map(Number); return m * 60 + x; }
    const n = Number(s); return Number.isFinite(n) && n > 0 ? n : null;
  }
  const byText = (a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
  const songs = () => Object.values(D.songs);
  const bands = () => [...new Set(songs().map(s => s.band))].sort(byText);
  const paceLabel = s => (s.pace.mode === 'time' ? fmt(s.pace.duration) : 'speed ' + s.pace.speed);
  function li(cls, text) { const e = document.createElement('li'); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function opt(value, text) { const o = document.createElement('option'); o.value = value; o.textContent = text; return o; }

  // ---------- tabs ----------
  document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => showTab(b.dataset.tab));
  function showTab(name) {
    document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === name));
    $('tab-songs').hidden = name !== 'songs'; $('tab-setlists').hidden = name !== 'setlists';
  }

  // ---------- Google Drive ----------
  let shellReady = location.protocol === 'chrome-extension:';
  function renderReadiness() {
    const count = songs().length;
    const connection = navigator.onLine ? '' : 'Offline · ';
    const saved = Store.isSaved() && count > 0;
    $('offlineStatus').textContent = connection + (shellReady && saved
      ? count + (count === 1 ? ' song ready offline' : ' songs ready offline')
      : count && !Store.isSaved() ? 'Library changes could not be saved'
      : !shellReady ? 'Offline playback not confirmed' : 'Import songs for offline playback');
  }
  window.addEventListener('online', renderReadiness);
  window.addEventListener('offline', renderReadiness);
  function renderDrive() {
    renderReadiness();
    const f = D.folder;
    $('driveStatus').textContent = f
      ? `Drive folder: ${f.name}` + (D.lastSync ? ` · updated ${new Date(D.lastSync).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}` : '')
      : 'Not connected to Google Drive';
    $('connectBtn').hidden = !!f; $('refreshBtn').hidden = !f; $('changeFolderBtn').hidden = !f;
  }

  async function chooseFolder() {
    if (!Drive.configured()) return toast('Google access isn\'t set up yet. Add your Client ID and API key to config.js (see README).', 6000);
    try {
      const folder = await Drive.pickFolder();
      if (!folder) return;
      await sync(folder);
    } catch (e) { toast(e.message, 6000); }
  }

  let syncing = false;
  async function sync(folder = D.folder) {
    if (!folder || syncing) return;
    if (!Drive.configured()) return toast('Google access isn\'t set up yet (see README).');
    syncing = true; $('refreshBtn').disabled = true;
    try {
      const files = await Drive.listSongFiles(folder.id, where => toast('Reading ' + where + '…', 60000));
      const staged = {};
      let added = 0, updated = 0;
      for (const [i, f] of files.entries()) {
        const id = 'd_' + f.id;
        const band = f.path[0] || '(Top folder)', path = f.path.slice(1);
        const title = f.name.replace(/\.docx$/i, '');
        let s = D.songs[id];
        if (s && s.modifiedTime === f.modifiedTime) { staged[id] = { title, band, path }; continue; }
        toast(`Loading ${i + 1} of ${files.length}: ${title}`, 60000);
        const text = await Drive.getText(f);
        if (s) { staged[id] = { title, band, path, text, modifiedTime: f.modifiedTime, mimeType: f.mimeType }; updated++; }
        else { staged[id] = Store.newSong({ title, text, source: 'drive', driveId: f.id, mimeType: f.mimeType, modifiedTime: f.modifiedTime, band, path }); added++; }
      }
      // Songs deleted from Drive (or outside a newly chosen folder) are removed.
      let removed = 0;
      const nextSongs = { ...D.songs };
      for (const song of songs()) if (song.source === 'drive' && !staged[song.id]) { delete nextSongs[song.id]; removed++; }
      for (const [id, changes] of Object.entries(staged)) nextSongs[id] = { ...nextSongs[id], ...changes };
      Store.commit({ ...D, songs: nextSongs, folder, lastSync: Date.now() });
      toast(`${files.length} songs in Drive · ${added} new, ${updated} updated, ${removed} removed`);
    } catch (e) {
      console.error(e); toast(e.message, 7000);
    } finally {
      syncing = false; $('refreshBtn').disabled = false; renderAll();
    }
  }
  $('connectBtn').onclick = chooseFolder;
  $('changeFolderBtn').onclick = chooseFolder;
  $('refreshBtn').onclick = () => sync();

  // ---------- song menu, grouped by band ----------
  function renderBandFilter() {
    const sel = $('bandFilter'), list = bands();
    if (D.bandFilter && !list.includes(D.bandFilter)) D.bandFilter = '';
    sel.replaceChildren(opt('', 'All bands'), ...list.map(b => opt(b, b)));
    sel.value = D.bandFilter;
  }
  $('bandFilter').onchange = e => { D.bandFilter = e.target.value; Store.save(); renderSongList(); };
  $('search').oninput = renderSongList;

  function renderSongList() {
    const ul = $('songList'), q = $('search').value.trim().toLowerCase();
    ul.replaceChildren();
    const list = songs().filter(s => (!D.bandFilter || s.band === D.bandFilter) &&
      (!q || s.title.toLowerCase().includes(q) || s.text.toLowerCase().includes(q)));
    if (!list.length) { ul.append(li('empty', songs().length ? 'No matching songs.' : 'No songs yet.')); return; }
    const groups = {};
    list.forEach(s => (groups[s.band] ||= []).push(s));
    Object.keys(groups).sort(byText).forEach(band => {
      ul.append(li('group', band));
      groups[band].sort((a, b) => byText(a.path.join('/'), b.path.join('/')) || byText(a.title, b.title)).forEach(s => {
        const row = li(view.kind === 'song' && view.id === s.id ? 'active' : '');
        const name = document.createElement('span'); name.textContent = s.title;
        if (s.path.length) { const sub = document.createElement('span'); sub.className = 'sub'; sub.textContent = s.path.join(' › '); name.append(sub); }
        const meta = document.createElement('span'); meta.className = 'meta'; meta.textContent = paceLabel(s);
        row.append(name, meta); row.onclick = () => openSong(s.id);
        ul.append(row);
      });
    });
  }

  // ---------- song view ----------
  const cur = () => D.songs[view.id];
  function showMain(which) {
    $('welcome').hidden = which !== 'welcome'; $('songView').hidden = which !== 'song'; $('setlistView').hidden = which !== 'setlist';
  }
  function openSong(id) {
    view = { kind: 'song', id }; const s = cur();
    if (!s) { view = { kind: null }; showMain('welcome'); return renderSongList(); }
    showMain('song');
    $('songTitle').textContent = s.title;
    $('songSource').textContent = [s.band, ...s.path].join(' › ') + (s.source === 'drive' ? ' · Google Drive' : ' · imported file');
    $('paceMode').value = s.pace.mode; $('duration').value = fmt(s.pace.duration); $('speed').value = s.pace.speed;
    $('leadIn').value = s.leadIn; $('fontLandscape').value = s.fontLandscape; $('fontPortrait').value = s.fontPortrait;
    showPaceFields();
    $('lyrics').value = s.text; $('lyrics').readOnly = s.source === 'drive';
    $('lyricsNote').textContent = s.source === 'drive' ? 'To change the words, edit the file in Google Drive and press Refresh.' : 'Changes save automatically.';
    $('deleteSongBtn').hidden = s.source === 'drive';
    renderAddToSetlist(); renderSongList();
  }
  function showPaceFields() { const t = $('paceMode').value === 'time'; $('durationWrap').hidden = !t; $('speedWrap').hidden = t; }
  const saveSong = () => { Store.save(); renderSongList(); };
  $('paceMode').onchange = e => { cur().pace.mode = e.target.value; showPaceFields(); saveSong(); };
  $('duration').onchange = e => { const d = parseDur(e.target.value); if (d) cur().pace.duration = d; e.target.value = fmt(cur().pace.duration); saveSong(); };
  $('speed').onchange = e => { const v = Number(e.target.value); if (v > 0) cur().pace.speed = Math.min(10, Math.max(0.5, v)); e.target.value = cur().pace.speed; saveSong(); };
  $('leadIn').onchange = e => { cur().leadIn = Math.min(30, Math.max(0, Number(e.target.value) || 0)); e.target.value = cur().leadIn; saveSong(); };
  $('fontLandscape').onchange = e => { cur().fontLandscape = Math.min(200, Math.max(20, Number(e.target.value) || 56)); e.target.value = cur().fontLandscape; saveSong(); };
  $('fontPortrait').onchange = e => { cur().fontPortrait = Math.min(200, Math.max(16, Number(e.target.value) || 40)); e.target.value = cur().fontPortrait; saveSong(); };
  $('lyrics').oninput = e => { if (cur().source !== 'drive') { cur().text = e.target.value; Store.save(); } };
  $('playBtn').onclick = () => Player.open([view.id]);
  $('deleteSongBtn').onclick = () => {
    const s = cur(); if (!confirm(`Remove "${s.title}" from the app?`)) return;
    delete D.songs[s.id]; Store.save(); view = { kind: null }; showMain('welcome'); renderAll();
  };
  document.addEventListener('songchanged', e => { if (view.kind === 'song' && view.id === e.detail) openSong(view.id); });

  function renderAddToSetlist() {
    const sel = $('addToSetlist');
    sel.replaceChildren(opt('', 'Add to setlist…'), ...D.setlists.map(l => opt(l.id, l.name + (l.band ? ` (${l.band})` : ''))), opt('__new', '+ New setlist…'));
  }
  $('addToSetlist').onchange = e => {
    const v = e.target.value; e.target.value = ''; if (!v) return;
    const s = cur();
    const list = v === '__new' ? createSetlist(s.band) : D.setlists.find(l => l.id === v);
    if (!list) return;
    if (!list.songIds.includes(s.id)) list.songIds.push(s.id);
    Store.save(); renderSetlistList(); renderAddToSetlist(); toast(`Added to "${list.name}"`);
  };

  // ---------- import files from this device ----------
  $('importBtn').onclick = () => $('fileInput').click();
  $('fileInput').onchange = e => { importFiles(Array.from(e.target.files)); e.target.value = ''; };
  document.addEventListener('dragover', e => e.preventDefault());
  document.addEventListener('drop', e => { e.preventDefault(); if (!Player.isOpen()) importFiles(e.dataTransfer.files); });
  async function importFiles(fileList) {
    let last = null;
    for (const f of fileList) {
      if (!/\.(docx|txt)$/i.test(f.name)) { toast(`Skipped "${f.name}": only .docx and .txt files can be imported.`); continue; }
      try {
        const text = /\.docx$/i.test(f.name) ? await docxToText(await f.arrayBuffer()) : (await f.text()).replace(/\r/g, '').trim();
        const s = Store.newSong({ title: f.name.replace(/\.[^.]+$/, ''), text, source: 'local' });
        D.songs[s.id] = s; last = s;
      } catch (err) { toast(`Couldn't read "${f.name}": ${err.message}`, 6000); }
    }
    Store.save(); renderAll(); if (last) { showTab('songs'); openSong(last.id); }
  }

  // ---------- setlists ----------
  function createSetlist(band) {
    if (D.setlists.length && !window.Licence.allowMoreSetlists()) return null;
    const name = prompt('Setlist name:', 'New setlist'); if (!name) return null;
    const l = { id: Store.uid(), name, band: band || D.bandFilter || '', songIds: [] };
    D.setlists.push(l); Store.save(); return l;
  }
  $('newSetlistBtn').onclick = () => { const l = createSetlist(); if (l) { renderSetlistList(); openSetlist(l.id); } };

  function renderSetlistList() {
    const recent = D.setlists.find(list => list.id === D.lastPlayedSetlist && list.songIds.some(id => D.songs[id]));
    $('resumeSet').hidden = !recent;
    if (recent) {
      $('resumeSet').textContent = 'Play ' + recent.name;
      $('resumeSet').onclick = () => Player.open(recent.songIds);
    }
    const ul = $('setlistList'); ul.replaceChildren();
    if (!D.setlists.length) { ul.append(li('empty', 'No setlists yet.')); return; }
    [...D.setlists].sort((a, b) => byText(a.band || '', b.band || '') || byText(a.name, b.name)).forEach(l => {
      const row = li(view.kind === 'setlist' && view.id === l.id ? 'active' : '');
      const name = document.createElement('span'); name.textContent = l.name;
      const sub = document.createElement('span'); sub.className = 'sub'; sub.textContent = l.band || 'Any band'; name.append(sub);
      const meta = document.createElement('span'); meta.className = 'meta'; meta.textContent = l.songIds.filter(id => D.songs[id]).length + ' songs';
      row.append(name, meta); row.onclick = () => openSetlist(l.id); ul.append(row);
    });
  }

  const curList = () => D.setlists.find(l => l.id === view.id);
  function openSetlist(id) {
    view = { kind: 'setlist', id }; const l = curList();
    if (!l) { view = { kind: null }; showMain('welcome'); return; }
    showMain('setlist');
    $('setlistName').value = l.name;
    const bandSel = $('setlistBand'), all = bands();
    if (l.band && !all.includes(l.band)) all.push(l.band);
    bandSel.replaceChildren(opt('', 'Any band'), ...all.map(b => opt(b, b))); bandSel.value = l.band || '';
    renderSetlistSongs(); renderSetlistList();
  }
  function renderSetlistSongs() {
    const l = curList(), ol = $('setlistSongs'); ol.replaceChildren();
    l.songIds.forEach((sid, i) => {
      const s = D.songs[sid];
      const row = li();
      const name = document.createElement('span'); name.className = 'name';
      name.textContent = s ? s.title : '(song no longer in Drive)';
      const meta = document.createElement('span'); meta.className = 'meta'; meta.textContent = s ? paceLabel(s) : '';
      const btn = (t, title, fn, dis) => { const b = document.createElement('button'); b.textContent = t; b.title = title; b.disabled = !!dis; b.onclick = fn; return b; };
      row.append(name, meta,
        btn('▶', 'Play the setlist from here', () => Player.open(l.songIds, l.songIds.filter((x, j) => j < i && D.songs[x]).length), !s),
        btn('▲', 'Move up', () => move(i, -1), i === 0),
        btn('▼', 'Move down', () => move(i, 1), i === l.songIds.length - 1),
        btn('✕', 'Remove from setlist', () => { l.songIds.splice(i, 1); Store.save(); renderSetlistSongs(); renderSetlistList(); }));
      ol.append(row);
    });
    if (!l.songIds.length) ol.append(li('empty', 'No songs yet. Add some below.'));
    const add = $('setlistAdd');
    const choices = songs().filter(s => (!l.band || s.band === l.band) && !l.songIds.includes(s.id))
      .sort((a, b) => byText(a.band, b.band) || byText(a.title, b.title));
    add.replaceChildren(opt('', '+ Add a song…'), ...choices.map(s => opt(s.id, (l.band ? '' : s.band + ' · ') + s.title)));
  }
  function move(i, d) {
    const ids = curList().songIds; [ids[i], ids[i + d]] = [ids[i + d], ids[i]];
    Store.save(); renderSetlistSongs();
  }
  $('setlistAdd').onchange = e => { const id = e.target.value; if (!id) return; curList().songIds.push(id); Store.save(); renderSetlistSongs(); renderSetlistList(); };
  $('setlistName').oninput = e => { curList().name = e.target.value || 'Untitled setlist'; Store.save(); renderSetlistList(); };
  $('setlistBand').onchange = e => { curList().band = e.target.value; Store.save(); renderSetlistSongs(); renderSetlistList(); };
  $('playSetlistBtn').onclick = () => {
    D.lastPlayedSetlist = curList().id; Store.save(); renderSetlistList(); Player.open(curList().songIds);
  };
  $('deleteSetlistBtn').onclick = () => {
    const l = curList(); if (!confirm(`Delete setlist "${l.name}"? (The songs stay.)`)) return;
    D.setlists = D.setlists.filter(x => x.id !== l.id); Store.data.setlists = D.setlists;
    Store.save(); view = { kind: null }; showMain('welcome'); renderSetlistList();
  };

  // ---------- start ----------
  function renderAll() {
    renderDrive(); renderBandFilter(); renderSongList(); renderSetlistList();
    if (view.kind === 'song') openSong(view.id); else if (view.kind === 'setlist') openSetlist(view.id);
  }
  renderAll(); showMain('welcome');
  const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent);
  $('installHint').hidden = !iphone || !!navigator.standalone || matchMedia('(display-mode: standalone)').matches;

  // Install + offline support (needs http(s); skipped when opened as a plain file).
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(() => { shellReady = true; renderReadiness(); }).catch(e => console.warn('Offline support unavailable', e));
  }
})();
