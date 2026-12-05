# Selling Lyric Scroller through Gumroad

Use one digital product and a one-time price for both editions. Add a **License key** block in the product content. Include links for the website installation page and the Chrome listing. Gumroad emails a receipt with the key. Choose the price in Gumroad and disclose the paid activation in the store listing.

Deploy `license-worker.mjs` as a Cloudflare module Worker. Use HTTPS. Set the Worker variable `PRODUCT_ID` to the ID in Gumroad's licence block and `ALLOWED_ORIGINS` to a comma-separated list containing your website origin and the stable extension origin (`chrome-extension://YOUR_STORE_ID`). Apply a per-IP rate limit at the hosting provider for the activation endpoint.

Generate a P-256 signing pair locally in a private directory outside the website and repository. In that directory run:

```sh
node -e "const c=require('node:crypto'),f=require('node:fs'),k=c.generateKeyPairSync('ec',{namedCurve:'prime256v1'});for(const n of ['privateKey','publicKey'])f.writeFileSync(n+'.json',JSON.stringify(k[n].export({format:'jwk'})),{flag:'wx',mode:384})"
```

Put the entire privateKey.json value into the Worker's secret named `SIGNING_JWK`. Keep a secure backup. Put the publicKey.json object into `LICENSE_PUBLIC_KEY` in config.js. Set `LICENSE_ENDPOINT` to the HTTPS Worker URL and `PURCHASE_URL` to the product page. Use the same values in both editions and rebuild the extension after configuring them. Website servers with a content security policy must allow the endpoint in connect-src.

Free includes imports, Drive access where configured, offline playback and one setlist. Premium unlocks unlimited setlist creation. Existing setlists stay playable. Empty payment settings leave Free available. Each installation of the paid build needs internet once to verify a purchase. A signed receipt remains on that installation and supports indefinite offline use. Reinstalling or clearing storage requires activation again. A later refund blocks fresh activation but cannot revoke an existing offline receipt. The implementation supports one-time purchases without a seat limit. It does not implement subscription renewals or tamper-proof DRM.

Before release, test a genuine purchase in both editions and reopen each fully offline. For local verification run `node --test license-worker.test.mjs`.

[Gumroad licence setup and verification](https://gumroad.com/help/article/76-license-keys)
