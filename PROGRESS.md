# FixMate — progress

Branch: `feature/fixmate-professional-upgrade`
Last update: 14 Dec 2026 (location step fix 1b)

This file tracks the work for the professional upgrade. It lists what is done,
what is still open, the external dependencies, and the test results, so the work
can continue in a later session.

## Done in this session

### 1. Location selection bug (highest priority) — FIXED

Reported: an address showed as selected, but **Continue** in the booking flow
said *"Please set your location before continuing."*

Root cause (frontend): `resolveLocation()` only read `confirmedLocation`, which
came from the navbar location picker or `localStorage`. Choosing a saved address
set only `selectedAddress`, never the coordinates, so the step failed whenever
the customer had not picked a location in the navbar. Addresses saved without
latitude/longitude could never pass the step.

Changes in `fixmate-frontend/src/pages/CustomerDashboard.jsx`:
- New `selectAddress(addr)` confirms the coordinates of the chosen address and
  opens the map picker when the address has no pin yet.
- `resolveLocation()` now resolves in this order: confirmed location → selected
  saved address → stored session location.
- Saved addresses render as selectable cards with a radio button, default tag,
  properly spaced address lines, and a "Location confirmed" or
  "No map location saved — Set on map" state.
- The default address (or first address with a pin) is preselected when the
  booking modal opens.
- `MapSelector` is used to put an existing address on the map; the pin is saved
  with `PUT /addresses/{id}`.
- The "new address" form has "Pick on map" next to "Use current location".
- Booking validation now names the real problem: no address selected, or the
  address has no pin.
- Address text uses `addressLabel()` / `addressDetails()` helpers, so lines are
  joined with commas and spaces (no more `1234Hyderabad`).

New styles: `fixmate-frontend/src/pages/AddressCards.css`.

### 1b. Picked location did not become a service address — FIXED

Reported: with no saved addresses, the customer picked a location, but the
Location step still showed "No saved addresses yet", and **Continue** said
*"Please select or add a service address."*

Root cause: the booking location dialog only set `confirmedLocation`. The booking
needs `addressId`, and `selectedAddress` stayed empty, so nothing was selected
and Continue failed.

Changes in `CustomerDashboard.jsx`:
- `ensureAddressForLocation(loc)` reuses a saved address at the same point
  (`sameSpot`, about 60 m) or saves the picked point with `POST /addresses`,
  then selects it. It becomes the default when the customer has no address.
- The booking location dialog now calls `applyBookingLocation(loc)`, which sets
  the confirmed location and then ensures the address.
- Continue on the Location step also saves a picked location before it moves on.
- The step shows a selected "Current location" card when a point is confirmed
  but no saved address is selected, so the choice is always visible.
- A failed `/addresses` load clears the list and shows an error instead of
  silently showing "No saved addresses yet".

Verified in the browser (new customer with 0 addresses): search "Gachibowli,
Hyderabad" in the booking location dialog → `POST /addresses` 200 → card shows
"Location confirmed" → Continue goes to Schedule with no error.

### 2. Address API contract bug — FIXED

The DTO field `isDefault` was serialised by Jackson as `default`, while the
frontend sends and reads `isDefault`. Adding an address and "Set as default"
therefore returned **400 (UnrecognizedPropertyException)**, and the default
badge never showed.

`fixmate-backend/src/main/java/com/fixmate/dto/AddressDto.java` now maps the
field as `isDefault` and still accepts `default` from older clients.

`BookingService.resolveCustomerCoordinate` now returns an actionable message
when an address has no coordinates.

### 3. Horizontal overflow on phones — FIXED

`dashboard-container` is a flex child and grew to the min-content width of its
widest row (542 px at a 375 px viewport).

- `fixmate-frontend/src/pages/Dashboard.css`: `.dashboard-container { width: 100%; min-width: 0; }`
- `fixmate-frontend/src/index.css`: hero search stacks below 720 px.
- `fixmate-frontend/src/components/Navbar.css`: greeting hidden below 480 px,
  brand text and location chevron hidden below 360 px.

Measured page width / viewport: 320 → 312/312, 375 → 367/367, 1440 → no
overflow.

## Test results

| Check | Result |
| --- | --- |
| `mvn test` (backend) | 14 tests, 0 failures |
| `npm run build` | passed |
| `npm run lint` | 0 warnings, 0 errors |
| `npm test` | 5 tests passed |
| API: add address with `isDefault` + pin | 200, `isDefault` echoed back |
| API: add address without pin | 200, lat/lng null |
| API: set pin on existing address (`PUT /addresses/{id}`) | 200 |
| Browser: select address → Continue | advanced to Schedule step, no location error |
| Browser: address without pin → Set on map → Confirm | pin saved (PUT 200), card shows "Location confirmed" |
| Browser: Manage saved addresses → select | selection applied to the booking step |
| Browser: 320/375/1440 px | no horizontal scroll |

Not verified: real GPS permission prompts on a phone, dark-mode contrast of the
new cards, Vercel/Render/Aiven deploys.

## Still open (from the full brief)

Grouped, in the order I recommend:

1. **Design system** — typography scale, colour tokens, dark mode audit, toasts,
   confirmation dialogs, skeletons, empty states.
2. **Homepage** — search suggestions, categories with imagery, ratings from the
   backend, FAQ, partner CTA, footer.
3. **Customer dashboard** — greeting, active/upcoming bookings (exists), saved
   addresses screen, notifications, payment history.
4. **Booking flow** — 5 steps exist; missing: image upload, slot availability,
   duplicate-booking guard, invoice download, reschedule.
5. **Partner matching** — distance/rating/price filters, map view, ranking.
6. **Live tracking** — SSE exists; route line, ETA and chat are missing.
7. **Partner dashboard** — earnings analytics, availability calendar, document
   verification.
8. **Admin dashboard** — revenue analytics, verification queue, CSV export,
   pagination.
9. **Auth** — phone login exists via identifier; forgot password, email
   verification, avatar upload are missing.
10. **Payments** — Razorpay test mode, coupons, invoices, refunds.
11. **Extras** — chat, favourites, repeat booking, service OTP, reviews from
    completed bookings only, i18n (English/Telugu/Hindi), support tickets.
12. **Address labels** — "Home / Work / Other" needs a new `label` column on
    `addresses` and a DTO field.

## Dependencies and configuration

- Geocoding: OpenStreetMap Nominatim (reverse + forward) via
  `fixmate-frontend/src/utils/reverseGeocode.js`. No key. Respect the usage
  policy (max 1 request/second, set a User-Agent in production).
- Maps: Leaflet + OSM tiles. No key.
- Local: H2 in memory, profile `local`, backend port 8081, frontend 5173.
- Production: MySQL (Aiven, TLS required), Render (`PORT`, `DB_*`,
  `JWT_SECRET`, `CORS_ALLOWED_ORIGINS`), Vercel (`VITE_API_URL`).
- Razorpay: not integrated; needs `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` and
  the frontend checkout script.

## Local commands

```
start-backend.bat                 # backend on 8081, local profile
cd fixmate-frontend && npm run dev # frontend on 5173
mvn test                          # in fixmate-backend
npm run build && npm test         # in fixmate-frontend
```
