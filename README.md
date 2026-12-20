# StyleLoop AI

HackTheFashion Global ’26 · Styling & Wardrobe

Start with an occasion and the clothes you own. Studio suggests a rewear, a different combination or a missing piece. Open a garment to compare it in the fitting room, rate a saved look or log what you wore.

## Local setup

Use Node 22.12+ or Node 24. Run from the project root.

```sh
npm --prefix client ci
npm --prefix client run build
npm --prefix server ci
npm --prefix server start
```

Open [StyleLoop](http://localhost:4000). Express serves the React production build, images, fonts and API. Rebuild the client after editing it. Alternatively run `npm --prefix client run dev` alongside Express for Vite hot reload. Use port 4000 for Google sign-in.

## Demo

1. Open the profile icon and enter preferred colors, styles, sizes, comfort notes, common occasions and a USD price range.
2. Wardrobe starts with ten samples. Remove the samples for a personal closet or keep them for the demo. Upload JPEG or PNG garment photos up to 4 MB and review the suggested tags. Use the pencil to edit or delete. The rail is a fixed sample collection.
3. In Studio, select Interview for Rewear, Dinner party for Restyle and Wedding for Purchase. Set the maximum to $90 to see the less expensive wedding example. Traditional wedding looks remain styling examples with estimated pricing and similar-item searches. Shop products link to their individual retailer pages.
4. Select any garment in an outfit to compare it with a second garment. The AI styling example is static. With Clothsy configured, select your own full-length adult photo and confirm consent. Comparison makes one job per uncached garment. Fit, color and drape can vary.
5. Save and rate an outfit or select Wear today. The same look counts once per local day. Wear counts and feedback affect ranking. Impact only includes savings the user explicitly confirms.
6. Planner supports sample events, manual entry, future .ics events and optional Google Calendar. Imported ICS files use the listed start times without expanding recurrence rules. Routine reminders begin 24 hours before the event, weddings and wardrobe gaps 14 days before. In-app reminders and opt-in browser alerts run while the app is open.

## Optional connections

Copy server/.env.example to server/.env if absent, fill in the desired credentials and restart Express. Secret values remain server-side.

- CLOTHSY_API_KEY enables personal try-ons. The app uses [image uploads](https://clothsyai.fabricvton.com/docs/api/endpoints/upload-image), [idempotent creation](https://clothsyai.fabricvton.com/docs/api/endpoints/create-try-on) and [status polling](https://clothsyai.fabricvton.com/docs/api/endpoints/get-try-on). One portrait upload is shared between jobs. Memory-only try-on inputs and one-hour in-tab result caching avoid public local portrait files. Anyone with a provider result URL can view it for 24 hours. Only consenting adults may use their own solo photos. Ensure rights to all images.
- GEMINI_API_KEY enables [Gemini image analysis](https://ai.google.dev/gemini-api/docs/image-understanding) for garment uploads and sends styling requests, profile and closet metadata for occasion and outfit ranking. Override GEMINI_MODEL if needed. Without a key, file name hints and editable tags support local rules.
- Enable Google Calendar API and configure a [web OAuth client](https://developers.google.com/identity/protocols/oauth2/web-server). Register http://localhost:4000/api/studio/callback exactly, then set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and GOOGLE_REDIRECT_URI. Sign in from Planner to fetch up to 100 [upcoming primary calendar events](https://developers.google.com/workspace/calendar/api/v3/reference/events/list) with calendar.readonly. Sync runs every 15 minutes while open. Tokens stay in server memory for up to a day. Disconnect clears that session and local Google events. Revoke the OAuth grant separately in Google account settings if needed.

## Implementation and tests

The original repository contained an Express prototype. This version adds a React, Vite and Tailwind client, an IndexedDB personal wardrobe and planner, feedback-aware decisions, impact logging, a Google session proxy, optional Gemini assistance, and an updated Clothsy flow. Data stays in the current browser except for the enabled provider requests above. The existing legacy shared-state routes remain for development. Add authentication, tenant isolation, rate controls and protection for legacy routes before public deployment.

```sh
npm --prefix client test
npm --prefix server test
# With the server running on port 4000 and Chrome installed
npm --prefix server run smoke
```

Provider tests use stand-ins. No live generation or Google login is required for these tests. Sample sources include [Fake Store API](https://fakestoreapi.com/products), original AI-generated fashion art, Lucide, DM Sans and Instrument Serif.


## Shop and saved previews

Shop contains a curated snapshot of 17 listings from [American Giant](https://www.american-giant.com/), [Everlane](https://www.everlane.com/) and [Taylor Stitch](https://www.taylorstitch.com/). Each record in client/products.json contains the original product URL, image source, listed USD price and sizes from the public storefront. Product photographs belong to the retailers. Verify reuse permissions and refresh the snapshot before public distribution. No inventory reservation or payment takes place in StyleLoop.

Use Shop to filter by category, brand, size or profile budget. Open a product to see a suggested pairing and visit the retailer. Heart a product to add it to the wishlist in Saved.

Open Before & after in Studio to try the slider on an explicitly labeled AI sample. With a connected Clothsy account, select a result to compare it with the original. The range supports touch, pointer and arrow keys. Use Save to gallery to store a copy of only the result in IndexedDB, or Download to keep a file. The gallery belongs to the current browser profile. Anyone who can access that profile can view saved results. Deleting an entry removes the local gallery copy, not files downloaded separately or temporary provider links.

## Local Clothsy key setup on Windows

Use `npm --prefix server run clothsy:setup` to enter or replace a key in the masked desktop window. Sign in to [Clothsy](https://app.clothsyai.fabricvton.com/login) and create the key in Developer API. The helper checks the [account balance](https://clothsyai.fabricvton.com/docs/api/endpoints/account) before saving to the ignored server/.env file. Run `npm --prefix server run clothsy:check` to check the account without creating an image. Neither command prints the key. A process-level CLOTHSY_API_KEY overrides the file. When using the file, refresh the browser after setup.

The customer experience checks credit availability without exposing the balance. A single new preview uses one credit and two new previews use two. The server checks availability before uploading photos. Use the protected local environment for testing. Configure authentication and per-customer usage limits before opening this server to the public.
