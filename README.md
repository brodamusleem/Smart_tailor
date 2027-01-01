# Tailor Camera

A phone-friendly measurement helper for tailors. Customer records stay in the browser on the device. Photos are analyzed in the browser and cleared when the estimate is ready; they are not added to saved records.

Tailor Camera is also an installable Progressive Web App. On a phone, open its HTTPS website and choose **Install app** or **Add to Home Screen**. It opens in its own app window and keeps the app shell available offline.

## Run locally

```sh
npm install
npm run dev
```

Open the local Vite address. Browsers treat localhost as a secure context for camera access.

## Deploy

Serve the built `dist/` directory from an HTTPS site. Camera access and PWA installation require a secure context. The first estimate downloads the MediaPipe runtime and pose model to the browser; the service worker caches these model assets for later offline use. Photo files are processed locally and are not sent to the model host.

```sh
npm run build
```

Customer records use browser local storage. Use Export backup and keep the downloaded JSON somewhere safe before clearing browser data or changing devices. WhatsApp sharing opens a prefilled message using the customer's phone number.

Measurements are rough photo estimates and should be checked with a tape before tailoring.
