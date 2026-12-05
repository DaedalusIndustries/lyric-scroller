// Google settings: fill these in after the one-time Google Cloud setup (see README.md).
// Both values are safe to publish: they only work from the web addresses you allow
// in Google Cloud, and the app only asks for read-only access to Drive.
window.CONFIG = {
  GOOGLE_CLIENT_ID: '934720743147-22g19dgo5lis6boc112khd86cd77kj8j.apps.googleusercontent.com',
  // Restricted to the Google Picker API, and only from daedalusindustries.github.io and localhost:8765
  GOOGLE_API_KEY: 'AIzaSyBCFv-n7igaW757M6lDoMVv7yvxfP0vBOk',
  // Google Cloud project number (makes the folder picker work more reliably)
  GOOGLE_APP_ID: '934720743147',
};

// Set all three values to enable a paid build.
Object.assign(window.CONFIG, { PURCHASE_URL: '', LICENSE_ENDPOINT: '', LICENSE_PUBLIC_KEY: null });
