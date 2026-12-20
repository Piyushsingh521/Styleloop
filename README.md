# StyleLoop AI

**HackTheFashion Global ’26 · Styling & Wardrobe**

StyleLoop helps shoppers decide whether to wear something they own, put together a different outfit, or buy a missing piece. Tell Studio where you’re going, see up to three outfit ideas, then use the Clothsy AI fitting room to compare garments on your own photo.

[Quick start](#quick-start) · [Sample walkthrough](#sample-walkthrough) · [Live try-on](#live-try-on-with-clothsy-ai) · [Developer guide](#developer-guide) · [Troubleshooting](#troubleshooting)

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

1. Open **Before & after** in Studio to explore the labeled AI sample without uploading a portrait.
2. Drag the divider, swipe, or focus the slider and use the arrow keys.
3. Choose **Save to gallery** to keep the result in **Saved**, or **Download** for a separate file.
4. For a personal preview, open a garment in **Shop** or **Wardrobe** and choose **Try on**. With live try-on enabled, upload your photo, confirm consent and submit.
5. For two garments, select **Compare with**. Each preview shows one garment on the same person. Select either result to compare it with the original.

AI previews illustrate appearance. Size, color and drape can differ from the actual garment. Check the retailer’s measurements before you order.

<br clear="right">

### Make it your own

| Area | What you can do |
| --- | --- |
| **Style profile** | Set preferred styles, colors, usual occasions, sizes, comfort notes and a per-piece USD budget. |
| **Wardrobe** | Replace the samples with your own garment photos. Review suggested tags, search by color or occasion, favorite pieces and sort by least worn. The hanging rail remains a sample collection. |
| **Shop** | Filter 17 listings by category, brand, size or budget. Open a product to see a suggested pairing, add it to your wishlist or visit the retailer. |
| **Planner** | Add an event, load sample events, import an `.ics` file or connect Google Calendar. Select an event to get a dress code and outfit ideas. |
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
- **Save to gallery** stores the generated result in the current browser’s IndexedDB. The original portrait is excluded from the gallery. Anyone using that browser profile can see saved images.
- Deleting a gallery entry removes that local copy. Separate downloads and temporary provider links remain. Clearing site data removes local wardrobe, profile, planner and gallery data.

## Optional integrations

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
| [Client entry](client/main.jsx) · [Styles](client/style.css) | React, Vite and Tailwind CSS interface with browser-local state. |
| [Decision engine](client/engine.js) | Matches occasions, builds complete outfits and ranks them by preferences, favorites, wear history and feedback. Applies budget filters when no complete look matches. |
| [Fitting room](client/forms.jsx) · [Commerce](client/commerce.jsx) | Photo selection, comparison, product details, wishlist and IndexedDB gallery. |
| [Planner](client/calendar.jsx) · [Studio API](server/src/routes/studio.js) | Calendar import, reminders, OAuth, provider availability and optional Gemini suggestions. |
| [Try-on routes](server/src/routes/tryon.routes.js) · [Clothsy service](server/src/services/clothsy.service.js) | Express and Multer upload handling, credit checks, provider calls and polling. |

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
| `npm --prefix server test` | Consent rejection, upload reuse, single previews and comparisons against a local Clothsy stand-in. |
| `npm --prefix server run smoke` | Chrome journeys across Studio, Shop, Planner, Wardrobe, Saved and Impact, including mobile layouts and simulated try-ons. Requires Chrome and the built site running on port 4000. |

Rebuild with `npm --prefix client run build` after client edits before testing the Express-served site. The automated tests do not require a paid generation or a Google login.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| The homepage is missing or shows old UI | Build the client, start Express and open port 4000. |
| The fitting room only shows samples | Run the key check, confirm the balance and refresh after the server’s 30-second credit cache expires. |
| One preview works but comparison is unavailable | Two new previews require two available credits. |
| Google reports a redirect mismatch | Match the scheme, hostname, port and callback path in both the OAuth client and `GOOGLE_REDIRECT_URI`. |
| Saved items appear missing | Use the same browser profile and origin. Vite and Express use different ports. |

## Before public deployment

This repository is a local prototype. Add authentication, per-customer spending limits and rate controls before exposing paid endpoints. Protect or disable the original shared-state and public upload routes. Review image permissions, provider retention and privacy disclosures before accepting customer photos.

Retailer photographs belong to their respective owners. Additional sample assets include [Fake Store API](https://fakestoreapi.com/products) garments and original AI-generated fashion imagery. The interface uses Lucide icons, DM Sans and Instrument Serif.
