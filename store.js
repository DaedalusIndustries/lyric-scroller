// Saves songs, setlists and settings in this browser (works offline).
const Store = (() => {
  const KEY = 'lyricScroller.v2';
  // setlists: [{ id, name, band, songIds: [] }]
  let data = { songs: {}, setlists: [], folder: null, lastSync: null, bandFilter: '' };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved) data = Object.assign(data, saved);
  } catch { /* storage unavailable: start empty */ }

  // Move songs over from the first draft version, if any.
  try {
    const old = JSON.parse(localStorage.getItem('lyricScroller.songs.v1'));
    if (Array.isArray(old) && old.length && !Object.keys(data.songs).length) {
      old.forEach(o => {
        const s = newSong({ title: o.title, text: o.text, source: 'local' });
        s.pace.duration = o.duration || 180; s.leadIn = o.leadIn ?? 3; s.fontLandscape = o.fontSize || 56;
        data.songs[s.id] = s;
      });
      localStorage.removeItem('lyricScroller.songs.v1');
    }
  } catch { }

  let saved = true;
  function commit(next) {
    localStorage.setItem(KEY, JSON.stringify(next));
    Object.assign(data, next);
    saved = true;
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(data)); saved = true; }
    catch (e) { saved = false; console.warn('Could not save', e); toast('Could not save. Browser storage may be full or blocked.'); }
  }

  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  // band = first-level folder under the top Drive folder; path = any deeper folders.
  function newSong({ title, text, source, driveId, mimeType, modifiedTime, band, path }) {
    return {
      id: driveId ? 'd_' + driveId : uid(),
      title: title || 'Untitled', text: text || '',
      band: band || (source === 'drive' ? '(Top folder)' : 'Imported'), path: path || [],
      source, driveId: driveId || null, mimeType: mimeType || null, modifiedTime: modifiedTime || null,
      pace: { mode: 'time', duration: 180, speed: 5 },
      leadIn: 3, fontLandscape: 56, fontPortrait: 40,
    };
  }

  return { data, save, commit, isSaved: () => saved, uid, newSong };
})();

function toast(msg, ms = 3500) {
  const t = document.getElementById('toast');
  if (!t) return;
  t.textContent = msg; t.hidden = false;
  clearTimeout(toast.timer); toast.timer = setTimeout(() => { t.hidden = true; }, ms);
}
