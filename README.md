<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/2df23b57-d01c-4450-9611-b851b4fe84a0

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## Host the API on Netlify and the frontend on cPanel

The Netlify site deploys only the Express API as a function at `/api/*`; it does not build or publish the frontend. The Netlify site root shows an API-only 404 page. Host the frontend separately on cPanel.

1. Import this repository into Netlify from the repository root. Leave the base directory unset. The [netlify.toml](./netlify.toml) configuration installs the backend dependencies and deploys the API function; its publish directory contains only the API-only 404 page.
2. In Netlify site environment variables, set:
   - `MONGODB_URI` to the production MongoDB connection string.
   - `FRONTEND_URL` to the exact cPanel site origin, such as `https://example.com` (no path or trailing slash). Set `APP_URL` too if the site is also served from another origin such as `https://www.example.com`.
   - `FIREBASE_SERVICE_ACCOUNT_JSON` to the Firebase Admin service-account JSON. Keep this secret out of the repository; it must belong to the same Firebase project and have permission to send Cloud Messaging notifications and manage Firebase Authentication users.
   - `ADMIN_EMAIL` if the admin account differs from the configured default.

   The Firebase project ID is read from the service-account JSON. It is also embedded in the public Firebase client configuration, so `netlify.toml` excludes only `FIREBASE_PROJECT_ID` from secret scanning. Keep Netlify secret scanning enabled for all other values.
3. Ensure MongoDB Atlas permits connections from the Netlify Functions runtime. Netlify does not provide fixed outbound IPs on all plans; use a supported static-egress option if your database requires IP allowlisting. Use a least-privilege database user.
4. Build the cPanel frontend with `VITE_API_BASE_URL` set to the Netlify site origin, for example `https://your-api-site.netlify.app` (no trailing slash). The API health check is at `https://your-api-site.netlify.app/api/health`. In Windows PowerShell, run:
   ```powershell
   $env:VITE_API_BASE_URL = "https://your-api-site.netlify.app"
   npm run build --prefix frontend
   ```
   This is a Vite build-time value. Upload the contents of the generated `dist` directory to the cPanel document root, commonly `public_html`.
5. Add the cPanel domain to Firebase Authentication's **Authorized domains** list and enable the **Email/Password** and **Google** sign-in providers. Serve the cPanel site over HTTPS so sign-in, geolocation, and PWA installation work.

## Host the frontend and API on Vercel

Set Vercel's Root Directory to the repository root (not `frontend`). The [vercel.json](./vercel.json) configuration publishes the Vite frontend from `dist` and routes `/api/*` to the Express API function. The health endpoint is `https://<your-vercel-domain>/api/health`. Since the frontend and API share an origin, leave `VITE_API_BASE_URL` unset.

Set these Vercel environment variables:

- `MONGODB_URI` to the production MongoDB connection string.
- `FRONTEND_URL` to the Vercel site origin, such as `https://example.vercel.app` (no trailing slash).
- `FIREBASE_SERVICE_ACCOUNT_JSON` to the Firebase Admin service-account JSON for account management and push notifications.
- `ADMIN_EMAIL` if the admin account differs from the configured default.

Allow Vercel's runtime to connect to MongoDB Atlas using a supported static-egress option or your database's approved network access policy.

Admins can create and manage email/password user accounts, including Pandit/Purohit accounts, in the admin panel. Share the generated credentials securely with the account owner. Public Google registration remains available; public email/password registration is not enabled.

Netlify Functions are stateless and have execution limits; this REST API uses short requests and reconnects to MongoDB as needed. Persistent connections or long-running tasks should use a long-lived server instead.

## Map

The map uses MapLibre GL JS with the public OpenFreeMap style and OpenStreetMap-based place search. It does not require a Google Maps developer key. The public OpenFreeMap instance is free and open, but does not provide an SLA; its open-source stack can be self-hosted if you need long-term infrastructure control. Set `VITE_MAP_STYLE_URL` to use a self-hosted compatible style.

Place search is explicitly submitted by the user (not autocomplete), cached for the current page session, and rate-limited in the browser. The public Nominatim service allows at most one request per second for the whole application and is intended for moderate traffic. For higher volume or more control, set `VITE_NOMINATIM_SEARCH_URL` to a self-hosted Nominatim-compatible search endpoint.

## Install on Android

On Android, the app shows an **Install app** button when it is not already installed. In supported browsers, the button opens the native install confirmation. If the browser does not offer that prompt yet, open its menu and choose **Install app** or **Add to Home screen**. Deployment must use HTTPS for browser installation.

## Background push notifications

Background notifications use Firebase Cloud Messaging. To enable them:

1. In Firebase Console, open **Project settings → Cloud Messaging → Web configuration** and generate a Web Push certificate key pair.
2. Set the public key as `VITE_FIREBASE_VAPID_KEY` in the root `.env` file before starting or building the frontend.
3. Give the backend's Firebase Admin service account permission to send Firebase Cloud Messaging messages. Use Application Default Credentials in Google Cloud, set `FIREBASE_SERVICE_ACCOUNT_JSON` as a Netlify environment secret when deploying there, or set `GOOGLE_APPLICATION_CREDENTIALS` to a service-account JSON file kept outside source control.
4. Sign in, open Notifications, and choose **Enable background notifications**. Allow notifications when prompted.

The site must be served over HTTPS (localhost is also supported). Android browsers can show notifications while the site is closed. On iOS/iPadOS 16.4 or newer, add the site to the Home Screen and open it from there before enabling notifications. Push content is intentionally generic so booking details are not exposed on the lock screen.

The Firebase project configuration in `frontend/public/firebase-messaging-sw.js` must match `firebase-applet-config.json`.
