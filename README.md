# StyleLoop AI

**HackTheFashion Global ’26 · Styling & Wardrobe**

StyleLoop helps shoppers decide whether to wear something they own, put together a different outfit, or buy a missing piece. Tell Studio where you’re going, see up to three outfit ideas, then use the Clothsy AI fitting room to compare garments on your own photo.

[Quick start](#quick-start) · [Restart locally](#restart-locally) · [Sample walkthrough](#sample-walkthrough) · [Live try-on](#live-try-on-with-clothsy-ai) · [Developer guide](#developer-guide) · [Troubleshooting](#troubleshooting) · [Deployment](#before-public-deployment)

![StyleLoop Studio with the virtual fitting room, occasion prompt and sample wardrobe](docs/images/studio.jpg)

## Quick start

Use **Node.js 24**, npm and Git. Run these commands in a terminal. If you already have the repository, skip the first two lines and start in its root directory.

```sh
git clone https://github.com/Piyushsingh521/Styleloop.git
cd Styleloop
npm --prefix client ci
npm --prefix server ci
npm --prefix client run build
npm --prefix server start
```

Open [StyleLoop on localhost](http://localhost:4000). Express serves the built client, product images, fonts and API on the same port.

**No API keys are required for the sample walkthrough.** You can plan outfits, browse products, compare garment photos and use the sample slider. The personal photo picker appears when the server verifies a Clothsy key with available credits.

### Restart locally

If you already installed dependencies and built the client, run this from the repository root in PowerShell or a terminal.

```sh
npm --prefix server start
```

Keep the terminal open while browsing [StyleLoop](http://localhost:4000). Stop the server with **Ctrl+C**. If port 4000 is already in use, check [the health endpoint](http://localhost:4000/api/health) and the homepage before starting another copy.

After pulling changes, rerun the two install commands if dependencies changed. Rebuild the client with `npm --prefix client run build` after frontend changes and restart Express after backend changes.

| Mode | How to use it | Where your data goes |
| --- | --- | --- |
| Local demo | Start with no credentials. Try the sample slider, Shop and Planner. | Wardrobe and gallery stay in the browser profile. Local job tracking resets on server restart. |
| Personal previews | Configure [Clothsy](#live-try-on-with-clothsy-ai) on the server and confirm consent for each submission. | Clothsy processes the submitted photos. Saving a result is optional. |
| Hosted accounts | Configure [PostgreSQL and Supabase](#before-public-deployment). Sign in by email link or Google. | Account data and saved previews sync through the server. Local demo data stays separate. |

## Sample walkthrough

Keep the ten starter garments and default budget for these examples. In **Studio**, choose an occasion or enter a request such as “Do I need a new blazer for my interview?”

| Select | Expected decision | What to try |
| --- | --- | --- |
| Interview | **Rewear** | See how the navy blazer, white tee and pleated trousers meet the dress code. |
| Dinner party | **Restyle** | Compare new combinations, bookmark one, then rate it in Saved. |
| Wedding | **Purchase** | The starter closet lacks festive clothing. Set the maximum budget to $90 in Style profile to narrow the examples. |

![Interview recommendation with three outfits assembled from the sample wardrobe](docs/images/rewear.jpg)

Select **Wear today** to log an outfit and update garment wear counts. The same look counts once per local day. If you decide against a purchase, choose **I skipped a purchase** and enter your estimate. **Impact** uses only the savings you confirm.

### Explore the fitting room

<img align="right" src="docs/images/comparison.jpg" width="210" alt="Mobile sample slider comparing an ivory tee and a burgundy blazer">

1. Open the fitting room in Studio and choose **Sample before & after** to explore the labeled AI sample without uploading a portrait.
2. Drag the divider, swipe, or focus the slider and use the arrow keys.
3. Choose **Save to gallery** to keep the result in **Saved**, or **Download** for a separate file.
4. For a personal preview, open a garment in **Shop** or **Wardrobe** and choose **Try on**. With live try-on enabled, upload your photo, confirm consent and submit.
5. In **Shop** or **Wardrobe**, select two different garments and choose **Compare 2/2**. In the fitting room, use **Compare 2 pieces** to change the selection. Each preview shows one garment on the same person. Select either result to compare it with the original.

AI previews illustrate appearance. Size, color and drape can differ from the actual garment. Check the retailer’s measurements before you order.

<br clear="right">

### Make it your own

| Area | What you can do |
| --- | --- |
| **Studio** | Refine an outfit with a follow-up request. Try asking for a more casual version or excluding a piece. |
| **Style profile** | Set preferred styles, colors, usual occasions, sizes, comfort notes and a per-piece USD budget. |
| **Wardrobe** | Use **Bulk add** for several garment photos, review tags and build an outfit manually. **Send to laundry** keeps unavailable pieces out of suggestions until you mark them ready. |
| **Shop** | Filter 17 listings by category, brand, size or budget. Check a product link, review pairings with clothes you own, compare similar pieces and estimate cost per wear. Save a favorite or visit the retailer. |
| **Planner** | Add an event, load sample events, import an `.ics` file or connect Google Calendar. Review the seven-day plan, optionally choose **Use local weather**, then select **Save week**. Expand **Weekly capsule** to see the pieces you need. |
| **Saved** | Revisit your try-on gallery, wishlist, favorite garments and bookmarked outfits. Rating a saved outfit affects future rankings. |
| **Impact** | Review wear history, reworn and restyled looks, purchases avoided and estimated savings. |

**Catalog limits.** [Product data](client/products.json) is a snapshot from [American Giant](https://www.american-giant.com/), [Everlane](https://www.everlane.com/) and [Taylor Stitch](https://www.taylorstitch.com/). Confirm prices, sizes and stock on the retailer’s page, where checkout takes place. Traditional wedding recommendations are illustrative examples with estimated prices and **Shop similar** search links.

**Planner limits.** Browser reminders run while StyleLoop is open. Routine events enter the reminder window 24 hours ahead. Weddings and wardrobe gaps enter it 14 days ahead. Calendar file imports use future event start times and do not expand recurrence rules.

## Live try-on with Clothsy AI

The person operating the server provides the key. Shoppers never enter it.

1. [Sign in to Clothsy](https://app.clothsyai.fabricvton.com/login), open **Developer API**, and select **Create API key**.
2. Configure the key using one of the methods below. Keep it out of client code, screenshots, commits and chat.
3. Run the account check, then refresh StyleLoop. Look for **Try on now**.

**Windows** — Run the masked setup utility from the repository root. It verifies the key before saving it to the Git-ignored `server/.env`.

```sh
npm --prefix server run clothsy:setup
```

**Manual setup** — Copy [server/.env.example](server/.env.example) to `server/.env` only if that file does not exist. Set `CLOTHSY_API_KEY` in the file or the server environment. A process-level key takes precedence. The running local server watches the file for key changes. Restart Express after changing process variables or other settings.

```sh
npm --prefix server run clothsy:check
```

The [account check](https://clothsyai.fabricvton.com/docs/api/endpoints/account) reports the available credits without generating an image. Budget one credit per new preview or two for a new comparison. Matching results can be reused for up to one hour in the same tab. If a request times out, check the account before retrying.

**Key rotation** — Create a replacement, configure it, verify it, then revoke the previous key in Clothsy. Replacing the local value alone leaves the previous provider key active.

### Photo handling and consent

- Use your own solo photo only if you are 18 or older and consent to processing. Use images you have permission to share. Consent is self-attested.
- Choose a clear, front-facing, full-length photo. Portraits and garments must be JPEG or PNG, up to 4 MB each.
- The try-on routes process uploads in memory and send them to Clothsy. One portrait upload is shared across both jobs in a comparison. Anyone with the provider result link can view it during its 24-hour lifetime.
- **Save to gallery** stores the result in IndexedDB locally or in a private PostgreSQL gallery on hosted installations. Local saves are visible to anyone sharing that browser profile. The original portrait is excluded.
- Delete a gallery entry to remove the saved copy. Separate downloads and provider links remain. Hosted users can erase synced wardrobe data from Profile. Billing and login records remain.

## Optional integrations

### Connect the Gemini stylist

1. Create a key in [Google AI Studio](https://aistudio.google.com/apikey). Keep it out of chat, client code and Git.
2. On Windows, run `npm --prefix server run gemini:setup` from the repository root. Paste the key into the masked window and choose **Verify and save**. This sends one short sample prompt to Google and can use billable quota. After verification the helper saves the key in the ignored `server/.env` file.
3. On other platforms, set `GEMINI_API_KEY` in `server/.env` and run `npm --prefix server run gemini:check` for the same sample test. Restart Express if you change the model or a process-level key.
4. Refresh StyleLoop and open **Ask stylist**. Try “What could I wear for an interview?” and follow up with “Skip the jacket.” Each response identifies its source. If Gemini is unavailable, local wardrobe suggestions remain available.

### Provider settings

Configure these in `server/.env` and restart Express. Each integration works independently.

| Service | Settings | Behavior |
| --- | --- | --- |
| [Gemini](https://ai.google.dev/gemini-api/docs/image-understanding) | `GEMINI_API_KEY`, optional `GEMINI_MODEL` | Sends garment photos for tagging and styling requests with profile and wardrobe metadata for suggestions. Without Gemini, editable filename hints and local ranking rules remain available. |
| [Google Calendar](https://developers.google.com/identity/protocols/oauth2/web-server) | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` | Enables read-only sync from the primary calendar. Manual events, sample events and file imports work without Google. |

For Google, enable Calendar API, create a web OAuth client and register `http://localhost:4000/api/studio/callback` exactly. Open Planner at [localhost:4000](http://localhost:4000/#planner) and select **Connect Google**. StyleLoop reads up to 100 upcoming events and syncs every 15 minutes while open. OAuth sessions stay in server memory for up to a day. Disconnect clears the session and local Google events. Revoke the grant separately in Google account settings if needed.

## Developer guide

The [original Express prototype](https://github.com/Yasxh01/StyleLoop) provided the backend foundation. The hackathon upgrade adds the customer-facing React app, wardrobe decisions, shopping and fitting room, planner integrations, saved previews, feedback and impact tracking.

| Code | Responsibility |
| --- | --- |
| [Client entry](client/main.jsx) · [Styles](client/style.css) | React, Vite and Tailwind CSS interface with local and hosted storage. |
| [Decision engine](client/engine.js) | Matches occasions, builds complete outfits and ranks them by preferences, favorites, wear history and feedback. Applies budget filters when no complete look matches. |
| [Fitting room](client/forms.jsx) · [Commerce](client/commerce.jsx) | Photo selection, comparison, product details, wishlist and saved previews. |
| [Planner](client/calendar.jsx) · [Studio API](server/src/routes/studio.js) | Calendar import, reminders, OAuth, provider availability and optional Gemini suggestions. |
| [Try-on routes](server/src/routes/tryon.routes.js) · [Clothsy service](server/src/services/clothsy.service.js) | Express and Multer upload handling, credit checks, provider calls and polling. |
| [Weekly planner](client/stylePlan.js) · [Wardrobe tools](client/extras.jsx) | Seven-day planning, capsule summaries, bulk import and outfit building. |
| [Account client](client/account.jsx) · [Account API](server/src/account.js) · [Schema](server/src/schema.sql) | Sign-in, versioned wardrobe updates and private gallery storage. |
| [Catalog](server/src/catalog.js) · [Product lookup](client/lookup.jsx) | Supported retailer URLs, availability and price refreshes. |
| [Jobs](server/src/jobs.js) · [Billing](server/src/billing.js) | Usage reservations, retry tracking, subscription status and aggregate reporting. |

### Try-on API

| Endpoint | Purpose |
| --- | --- |
| `GET /api/studio` | Reports feature availability, including `live` and `compare`, without exposing credentials or the credit balance. |
| `POST /api/tryon` | Accepts one portrait and one garment. Returns a result URL, task ID, garment name and optional inline image data. |
| `POST /api/tryon/compare` | Accepts one portrait and two garments. Returns separate `left` and `right` results. |

Send multipart form data with `personImage`, one or two `garmentImage` fields, optional `title0` and `title1`, and `consentConfirmed=true` only after explicit consent. The server [uploads images](https://clothsyai.fabricvton.com/docs/api/endpoints/upload-image), [creates each try-on](https://clothsyai.fabricvton.com/docs/api/endpoints/create-try-on) with an idempotency key and [polls for the result](https://clothsyai.fabricvton.com/docs/api/endpoints/get-try-on) every 2.5 seconds.

### Development and tests

For hot reload, run these in separate terminals. Vite proxies the API, fonts and images to Express on port 4000. Use the Express URL for Google sign-in. Browser data is separate for each origin.

```sh
npm --prefix server run dev
npm --prefix client run dev
```

| Command | Coverage |
| --- | --- |
| `npm --prefix client test` | Decisions, budget constraints and feedback ranking. |
| `npm --prefix server test` | Account isolation, stale edits, deletion, retailer links, plan eligibility, consent, comparison and retry recovery using a local Clothsy stand-in. |
| `npm --prefix server run smoke` | Chrome journeys across Studio, Shop, Planner, Wardrobe, Saved and Impact, including mobile layouts and simulated try-ons. Requires Chrome locally and a built client. The test starts its own server. |

Rebuild with `npm --prefix client run build` after client edits before testing the Express-served site. The automated tests do not require a paid generation or a Google login.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| The homepage is missing or shows old UI | Build the client, start Express and open port 4000. |
| The fitting room only shows samples | Run the key check, confirm the balance and refresh after the server’s 30-second credit cache expires. |
| One preview works but comparison is unavailable | Select two different garments. Two fresh previews require two provider credits and two remaining daily units. |
| Google reports a redirect mismatch | Match the scheme, hostname, port and callback path in both the OAuth client and `GOOGLE_REDIRECT_URI`. |
| Saved items appear missing | Use the same browser profile and origin. Vite and Express use different ports. |

## Before public deployment

Local mode binds to loopback. Hosted mode requires PostgreSQL and [Supabase Auth](https://supabase.com/docs/guides/auth). Production startup rejects missing account configuration.

1. Use [the environment template](server/.env.example). Set `NODE_ENV=production`, the HTTPS origin in `APP_URL`, a private PostgreSQL connection in `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. Enable email links and [Google login](https://supabase.com/docs/guides/auth/social-login/auth-google) with the app origin as the return URL. Google Calendar uses separate credentials.
2. Run `npm --prefix server run migrate` with the target environment. Keep the styleloop schema outside public database APIs. Test backup restoration before accepting photos.
3. Build and start as in Quick start or run `docker build -t styleloop .` from the repository root. The image runs from /app/server. Use `npm run migrate` as the container release command. Supply secrets at runtime. Serve port 4000 behind HTTPS and monitor `GET /api/health`. Configure `PROXY_HOPS` only for a known fixed proxy chain.
4. Start with one replica. Calendar sessions, request limits and concurrent generation tracking use process memory. Allow long-running HTTP requests for provider polling. Move these controls to shared infrastructure before scaling horizontally.
5. Set `DAILY_TRYONS` and `PRO_DAILY_TRYONS` to positive integers. Hosted defaults are 3 and 10 per database day. Comparisons reserve one unit per new garment. Retrying identical photos within one hour can reuse results or resume a submitted task. Expired jobs are removed periodically. A comparison can return one successful preview and one error.
6. For optional payments, configure a recurring Stripe price and customer portal. Set `STRIPE_PRICE_ID`, `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET`. Register [signed webhooks](https://docs.stripe.com/webhooks) at `/api/billing/webhook` for customer.subscription.created, customer.subscription.updated and customer.subscription.deleted. Test checkout, cancellation, delayed delivery and quota changes in Stripe test mode. Garment purchases stay on retailer sites.
7. Set `ADMIN_USER_ID` to a Supabase user UUID for seven-day generation and error counts in Profile. Configure external uptime and billing alerts. Keep photos, result links and tokens out of logs.
8. Enable `RETAIL_SYNC=true` for price and availability refreshes with a 15-minute cache. Shop also accepts product links from the three supported retailers. Weather planning sends approximate coordinates to Open-Meteo when selected.

[GitHub Actions](https://github.com/Piyushsingh521/Styleloop/actions/workflows/verify.yml) runs tests, a client build, a Chrome walkthrough and a container build. Before launch, test two separate hosted accounts, expired sessions, a consented adult preview, gallery deletion, subscription changes and recovery after an interrupted request. Review image rights, provider retention and privacy disclosures.

Retailer photographs belong to their respective owners. Additional sample assets include [Fake Store API](https://fakestoreapi.com/products) garments and original AI-generated fashion imagery. The interface uses Lucide icons, DM Sans and Instrument Serif.
