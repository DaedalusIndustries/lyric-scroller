// An empty configuration leaves the development build freely usable.
(async () => {
  const config = window.CONFIG || {};
  let premium = false;
  const tierButton = document.getElementById('tierButton');
  window.Licence = { allowMoreSetlists() {
    if (premium) return true;
    tierButton.click();
    return false;
  }};
  function unlock() {
    premium = true;
    tierButton.textContent = 'Premium active';
    tierButton.disabled = true;
    dialog.remove();
  }
  const dialog = document.createElement('dialog');
  dialog.innerHTML = '<form><h2>Lyric Scroller Premium</h2><p>Free includes the full player and one setlist. Premium unlocks unlimited setlists with a one-time purchase.</p><label>Licence key <input required maxlength="256" autocomplete="off" spellcheck="false"></label><p><button type="submit">Activate</button> <a target="_blank" rel="noopener noreferrer">Buy a licence</a> <button type="button">Close</button></p><p role="status"></p></form>';
  document.body.append(dialog);
  tierButton.onclick = () => dialog.showModal();
  dialog.querySelector('[type=button]').onclick = () => dialog.close();
  const status = dialog.querySelector('[role=status]');
  const input = dialog.querySelector('input');
  const link = dialog.querySelector('a');
  const form = dialog.querySelector('form');
  const button = dialog.querySelector('button');
  try {
    if (!config.LICENSE_PUBLIC_KEY || !config.LICENSE_ENDPOINT || !config.PURCHASE_URL) throw Error();
    link.href = config.PURCHASE_URL;
    const verificationKey = await crypto.subtle.importKey('jwk', config.LICENSE_PUBLIC_KEY,
      { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    const device = localStorage.getItem('licence.device') || crypto.randomUUID();
    localStorage.setItem('licence.device', device);
    async function valid(receipt) {
      try {
        const claims = JSON.parse(receipt.payload);
        return claims.app === 'lyric-scroller' && claims.device === device &&
          await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, verificationKey,
            Uint8Array.from(atob(receipt.signature), c => c.charCodeAt(0)), new TextEncoder().encode(receipt.payload));
      } catch { return false; }
    }
    let previous;
    try { previous = JSON.parse(localStorage.getItem('licence.receipt')); } catch {}
    if (await valid(previous)) { unlock(); return; }
    form.onsubmit = async event => {
      event.preventDefault();
      button.disabled = true;
      status.textContent = 'Checking your purchase…';
      try {
        const response = await fetch(config.LICENSE_ENDPOINT, { method: 'POST',
          headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: input.value.trim(), device }),
          signal: AbortSignal.timeout(20000) });
        if (response.status === 403) throw Error('Check the licence key on your Gumroad receipt.');
        if (!response.ok) throw Error();
        const receipt = await response.json();
        if (!await valid(receipt)) throw Error();
        localStorage.setItem('licence.receipt', JSON.stringify(receipt));
        input.value = '';
        unlock();
      } catch (e) {
        status.textContent = e.message.startsWith('Check the licence') ? e.message : 'Activation unavailable. Check your connection and try again.';
      } finally { button.disabled = false; }
    };
  } catch {
    form.onsubmit = event => event.preventDefault();
    button.disabled = true;
    link.hidden = !config.PURCHASE_URL;
    status.textContent = 'Premium activation is currently unavailable. You can continue using Free.';
  }
})();
