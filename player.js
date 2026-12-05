// Full-screen scrolling player: pace, countdown, landscape/portrait, screen wake lock, setlist navigation.
const Player = (() => {
  const $ = id => document.getElementById(id);
  const el = $('player'), scroller = $('scroller'), words = $('words');
  const S = {
    queue: [], index: 0, song: null, frac: 0, speed: 1, elapsed: 0,
    playing: false, ended: false, last: 0, raf: 0, cdTimer: 0, idleTimer: 0,
    orient: null, wake: null,
  };

  const isOpen = () => el.classList.contains('on');
  const orientation = () => (window.innerHeight > window.innerWidth ? 'portrait' : 'landscape');
  const fontKey = () => (S.orient === 'portrait' ? 'fontPortrait' : 'fontLandscape');
  const maxScroll = () => Math.max(1, scroller.scrollHeight - scroller.clientHeight);
  const fmt = sec => { sec = Math.max(0, Math.round(sec)); return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'); };

  // Pixels per second at 100%.
  function baseRate() {
    const p = S.song.pace;
    if (p.mode === 'speed') {
      const lineH = S.song[fontKey()] * 1.45;
      return lineH * p.speed * 0.08; // speed 5 ≈ 24 lines a minute
    }
    return maxScroll() / Math.max(5, p.duration);
  }

  // Puts the first line on the guide at the start and the last line on the guide at the end.
  // Keeps the same place in the song when the size or orientation changes.
  function layout() {
    const newOrient = orientation();
    if (newOrient !== S.orient) { S.orient = newOrient; words.style.fontSize = S.song[fontKey()] + 'px'; }
    const guideY = scroller.clientHeight * 0.33;
    words.style.paddingTop = guideY + 'px';
    words.style.paddingBottom = (scroller.clientHeight - guideY) + 'px';
    show();
  }

  function open(queue, index = 0) {
    S.queue = queue.filter(id => Store.data.songs[id]);
    if (!S.queue.length) return toast('No songs to play.');
    el.classList.add('on'); el.setAttribute('aria-hidden', 'false');
    lockScreen();
    load(Math.min(index, S.queue.length - 1));
  }

  function load(i) {
    pause();
    S.index = i; S.song = Store.data.songs[S.queue[i]];
    S.frac = 0; S.elapsed = 0; S.speed = 1; S.ended = false; S.orient = null;
    $('endCard').hidden = true;
    const sections = (S.song.text || '(no lyrics)').trim().split(/\n[ \t]*\n(?:[ \t]*\n)*/);
    words.replaceChildren();
    for (const text of sections) {
      const section = document.createElement('div');
      section.textContent = text;
      words.append(section);
    }
    $('nowTitle').textContent = S.song.title;
    $('setPos').textContent = S.queue.length > 1 ? `${i + 1} of ${S.queue.length}` : '';
    $('pPrev').disabled = i === 0; $('pNext').disabled = i >= S.queue.length - 1;
    scroller.scrollTop = 0;
    layout();
    countdown();
  }

  function countdown() {
    clearTimeout(S.cdTimer);
    let n = S.song.leadIn || 0;
    const tick = () => {
      if (!isOpen()) return;
      if (n <= 0) { $('countdown').textContent = ''; play(); return; }
      $('countdown').textContent = n--; S.cdTimer = setTimeout(tick, 1000);
    };
    tick();
  }

  function play() {
    if (S.ended) return;
    S.playing = true; S.last = performance.now();
    el.classList.add('playing'); bumpIdle();
    cancelAnimationFrame(S.raf); S.raf = requestAnimationFrame(frame);
    updateHud();
  }
  function pause() {
    clearTimeout(S.cdTimer); $('countdown').textContent = '';
    S.playing = false; cancelAnimationFrame(S.raf);
    el.classList.remove('playing', 'idle'); updateHud();
  }
  function toggle() {
    if (S.ended) { if (S.index < S.queue.length - 1) next(); return; }
    if ($('countdown').textContent) { pause(); return; }   // pressing during countdown cancels it
    S.playing ? pause() : play();
  }

  function frame(now) {
    if (!S.playing) return;
    const dt = Math.min(0.1, (now - S.last) / 1000); S.last = now;
    S.elapsed += dt;
    S.frac = Math.min(1, S.frac + baseRate() * S.speed * dt / maxScroll());
    show();
    if (S.frac >= 1) return finish();
    S.raf = requestAnimationFrame(frame);
  }

  function finish() {
    pause(); S.ended = true;
    const nextSong = Store.data.songs[S.queue[S.index + 1]];
    const card = $('endCard');
    card.innerHTML = '';
    if (nextSong) {
      card.append('Next up', document.createElement('br'));
      const b = document.createElement('b'); b.textContent = nextSong.title; card.append(b, document.createElement('br'));
      const s = document.createElement('span'); s.className = 'muted small'; s.textContent = 'Tap, Space or PgDn to start'; card.append(s);
    } else {
      card.append(S.queue.length > 1 ? 'End of setlist' : 'End of song');
    }
    card.hidden = false;
  }

  function restart() { pause(); S.frac = 0; S.elapsed = 0; S.ended = false; $('endCard').hidden = true; show(); countdown(); }
  function next() { if (S.index < S.queue.length - 1) load(S.index + 1); }
  function prev() { if (S.frac > 0.05 || S.index === 0) restart(); else load(S.index - 1); }
  function setSpeed(f) { S.speed = Math.min(3, Math.max(0.25, Math.round(f * 20) / 20)); updateHud(); }
  function nudge(px) {
    S.frac = Math.min(1, Math.max(0, S.frac + px / maxScroll()));
    if (S.ended && S.frac < 1) { S.ended = false; $('endCard').hidden = true; }
    show();
  }
  // Place in the song is kept as a fraction (0–1), so it survives rotation and text-size changes.
  function show() { scroller.scrollTop = S.frac * maxScroll(); updateHud(); }
  function nextSectionPosition() {
    const offset = scroller.scrollTop;
    const guide = words.firstElementChild.getBoundingClientRect().top + offset;
    for (const section of words.children) {
      const position = section.getBoundingClientRect().top + offset - guide;
      if (position > offset + 2) return position;
    }
    return null;
  }
  function setFont(delta) {
    const k = fontKey();
    S.song[k] = Math.min(200, Math.max(16, S.song[k] + delta)); Store.save();
    words.style.fontSize = S.song[k] + 'px'; layout();
    document.dispatchEvent(new CustomEvent('songchanged', { detail: S.song.id }));
  }

  function updateHud() {
    if (!S.song) return;
    const frac = S.frac;
    $('progress').firstElementChild.style.width = (frac * 100) + '%';
    $('speedLabel').textContent = Math.round(S.speed * 100) + '%';
    $('liveSpeed').value = Math.round(S.speed * 100);
    $('timeLabel').textContent = S.song.pace.mode === 'time'
      ? fmt(frac * S.song.pace.duration) + ' / ' + fmt(S.song.pace.duration)
      : fmt(S.elapsed);
    $('pToggle').textContent = S.playing ? '⏸' : '▶';
  }

  function close() {
    pause(); S.ended = false;
    el.classList.remove('on'); el.setAttribute('aria-hidden', 'true');
    releaseScreen();
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }

  // ---- keep the screen on while the player is open ----
  async function lockScreen() {
    try {
      if (!('wakeLock' in navigator) || S.wake) return;
      S.wake = await navigator.wakeLock.request('screen');
      $('wakeIcon').hidden = false;
      S.wake.addEventListener('release', () => { S.wake = null; $('wakeIcon').hidden = true; });
    } catch (e) { console.warn('Wake lock unavailable', e); }
  }
  function releaseScreen() { if (S.wake) S.wake.release().catch(() => {}); S.wake = null; $('wakeIcon').hidden = true; }
  // The browser drops the lock when the app is hidden; take it again on return.
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && isOpen()) lockScreen(); });

  function bumpIdle() {
    el.classList.remove('idle'); clearTimeout(S.idleTimer);
    S.idleTimer = setTimeout(() => el.classList.add('idle'), 2500);
  }

  // ---- controls ----
  $('pExit').onclick = close;
  $('pRestart').onclick = restart;
  $('pToggle').onclick = toggle;
  $('pNext').onclick = next;
  $('pPrev').onclick = prev;
  $('liveSpeed').oninput = e => { setSpeed(Number(e.target.value) / 100); bumpIdle(); };
  $('pSection').onclick = () => {
    const destination = nextSectionPosition();
    if (destination === null) return toast('Last section');
    nudge(destination - scroller.scrollTop);
  };
  // Some iPhones use the Home Screen app window for full-screen playback.
  $('pFull').hidden = !document.fullscreenEnabled;
  $('pFull').onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await el.requestFullscreen();
    } catch { toast('Full screen is unavailable in this window.'); }
  };
  scroller.addEventListener('click', toggle);
  el.addEventListener('pointermove', bumpIdle);
  el.addEventListener('wheel', e => { e.preventDefault(); nudge(e.deltaY); }, { passive: false });
  // Re-fit on rotation or any size change (ResizeObserver also catches cases where no resize event fires).
  window.addEventListener('resize', () => { if (isOpen()) layout(); });
  window.matchMedia('(orientation: portrait)').addEventListener('change', () => { if (isOpen()) layout(); });
  new ResizeObserver(() => { if (isOpen() && S.song) layout(); }).observe(scroller);

  document.addEventListener('keydown', e => {
    if (!isOpen()) return;
    if (e.target === $('liveSpeed') && e.key.startsWith('Arrow')) return;
    const k = e.key, h = scroller.clientHeight;
    if (k === ' ' || k === 'Enter') toggle();
    else if (k === 'ArrowUp') setSpeed(S.speed + 0.05);
    else if (k === 'ArrowDown') setSpeed(S.speed - 0.05);
    else if (k === 'ArrowLeft') nudge(-h * 0.15);
    else if (k === 'ArrowRight') nudge(h * 0.15);
    else if (k === '+' || k === '=') setFont(4);
    else if (k === '-' || k === '_') setFont(-4);
    else if (k === 'r' || k === 'R') restart();
    else if (k === 'PageDown' || k === 'n' || k === 'N') { if (S.ended || S.index < S.queue.length - 1) next(); }
    else if (k === 'PageUp' || k === 'p' || k === 'P') prev();
    else if (k === 'Escape') close();
    else return;
    e.preventDefault(); bumpIdle();
  });

  return { open, close, isOpen };
})();
