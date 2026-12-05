  function configured() { return Boolean(chrome.runtime.getManifest().oauth2); }
  async function getToken() {
    return (await chrome.identity.getAuthToken({ interactive: true })).token;
  }
  async function pickFolder() {
    const input = prompt('Paste your Google Drive lyrics folder link');
    if (!input) return null;
    const match = input.trim().match(/^https:\/\/drive\.google\.com\/(?:drive\/(?:u\/\d+\/)?)?folders\/([\w-]+)(?:[/?#].*)?$/);
    if (!match) throw new Error('Copy the folder link from Google Drive and try again.');
    const folder = await api('files/' + match[1] + '?fields=id,name,mimeType&supportsAllDrives=true');
    if (folder.mimeType !== FOLDER) throw new Error('Choose a Google Drive folder.');
    return folder;
  }