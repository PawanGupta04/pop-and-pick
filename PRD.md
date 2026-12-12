# POP & PICK — Product Requirements Document (PRD)

**Version:** 1.0  
**Last Updated:** December 2026  

---

## 1. Product Vision & Problem Statement

### Vision
Transform live concerts, college festivals, food carnivals, and flea markets into frictionless, digital-first marketplaces where every physical stall has a real-time digital booth synced for discovery, ordering, and express venue pickup.

### Problem Statement
1. **Attendees** face long queues at venue food/merch stalls, miss sets waiting in line, and lack visibility into live stall menus, wait times, or stock availability before walking up.
2. **Stall Vendors** lose sales during peak intermissions due to slow manual payments, uncoordinated counter pickups, and lack of real-time stock hold mechanisms.
3. **Event Organizers** struggle to onboard vendors centrally, communicate verified venue coordinates/performer schedules, and track stall footfall & GMV across zones.

---

## 2. Target Personas

| Persona | Primary Goals | Core Entry Points |
| :--- | :--- | :--- |
| **Attendee** | Find nearby pop-up events, preview stalls/lineups/trailers, pre-order & pay via Razorpay, pick up fast using QR Pass + 4-digit PIN. | `/`, `/discover`, `/events/:eventId`, `/booths/:boothId`, `/orders/:orderId`, `/dashboard` |
| **Stall Vendor** | Manage booth profile, add/edit/toggle menu inventory in real time, apply to events, process order queue (`preparing` → `ready` → `collected`), verify QR/PIN handovers, and view earnings. | `/vendor/dashboard` |
| **Event Organizer** | Launch & manage curated events, edit geo-pins/trailers/performers, approve or reject vendor stall applications, and track event passes & footfall stats. | `/organizer/dashboard` |
| **Platform Admin** | Superuser oversight across all events, users (role assignment & account suspension), vendor booths, reviews, orders, commission tiers, and platform safeguards. | `/admin`, `/admin/dashboard` |

---

## 3. Core Functional Requirements

### 3.1 Geo-Discovery & Keyless Mapping (`/`, `/discover`)
- Browser geolocation (`Near Me`) with `enableHighAccuracy: true`, falling back gracefully to manual city search when permission is denied.
- Free, keyless OpenStreetMap Nominatim reverse-geocoding & forward search (`cityLabel`, coordinates).
- Backend Haversine distance computation (`GET /api/events` with `lat`, `lng`, `radius`), sorting results by distance (`distanceKm`) and showing nearest fallbacks when fewer than 3 events match within radius.
- Interactive dark-themed Leaflet + OpenStreetMap (`tile.openstreetmap.org`) view with glowing "You" marker, radius circle, clickable stall-count pins, bottom event preview card, and Google Maps directions deep-links.
- Mobile-first `< lg` sticky **List View / Map View** toggle calling `map.invalidateSize()` cleanly on layout transitions.

### 3.2 Event Showcase, Trailers & Verified Performer Lineups (`/events/:eventId`)
- Responsive `aspect-video` promo trailer & performer clip modal playback (`VideoPlayer`) supporting YouTube embeds and uploaded CDN video URLs.
- Performer cards displaying stage role, genre, set time, verified badge, credentials, social links, and video clips.
- Real-time digital booth directory searchable by name/category/zone (`Zone A–D`, `Shortest Wait`) with live low-stock indicators via Socket.io (`stock:updated`).
- Authenticated Attendee event reviews (`GET/POST/DELETE /api/events/:id/reviews`).

### 3.3 Digital Booth Ordering & Express Pickup Passes (`/booths/:boothId`, `/orders/:orderId`)
- Real-time booth menu browsing with category tabs, wishlist saving, quick-view modals, and **Pre-Order (Reserve Stock)** vs. **On-Site QR Pickup** modes.
- Atomic inventory reservation during checkout (`POST /api/orders/checkout`) preventing overselling via MongoDB conditional `$inc` on `reservedCount`.
- Razorpay order initialization & server-side HMAC-SHA256 signature verification (`POST /api/orders/verify-payment`).
- Express Pickup Pass with unique `orderCode` (`PP-XXXX`), SVG QR code, 4-digit backup PIN, 15-minute ready pickup countdown timer, and live Socket.io status synchronization (`placed` → `preparing` → `ready` → `collected`).
- Automatic lifecycle hold expiration handled by the background lifecycle worker.

### 3.4 Vendor Operations, Organizer Studio & Isolated Admin Console
- **Vendor Operations (`/vendor/dashboard`):** Live order queue + counter QR/PIN handover verification (`POST /api/orders/verify-handover`), full menu CRUD + live stock toggles, booth profile editor (with ImageKit upload support), open event discovery & application submission, and stall settlement ledger.
- **Organizer Studio (`/organizer/dashboard`):** Create/edit/delete own events, update venue geo-pins, manage event trailers & performer lineups, review vendor stall applications (approve & assign stall codes or reject), and inspect event pass & footfall stats.
- **Isolated Admin Portal (`/admin` → `/admin/dashboard`):** Excluded from public navigation and public sign-in; requires Email + Password + 6-digit Email OTP strictly matching `ADMIN_EMAILS`. Provides tabs for **All Events** (approve/feature/lineup/cascade force-delete), **All Users** (role changes & suspend/activate control), **All Vendor Booths**, and **Platform Orders, Commission Revenue, Policies & Reviews Moderation**.

---

## 4. Role-Based Access Control (RBAC) & Security Architecture

### Middleware Enforcement (`server/middleware/authMiddleware.js`)
- `verifyToken`: Validates Bearer JWT, reloads user from MongoDB, and rejects suspended users (`user.isSuspended === true`) with `403 Forbidden`.
- `requireAdmin`: Restricted to `role === 'admin'` AND exact match in `process.env.ADMIN_EMAILS`. Bypasses resource ownership checks across all entities.
- `requireOrganizer`: Restricted to `organizer` or `admin`; enforces `isOwnerOrAdmin(event.organizerId, req.user)` on event edits, deletions, media/lineup edits, application reviews, and event stats.
- `requireVendor`: Restricted to `vendor` or `admin`; enforces `isOwnerOrAdmin(booth.vendorId, req.user)` on booth profile edits, product CRUD, stock toggles, and booth order fulfillment/handover.
- `requireAttendee`: Authenticated consumer scope for checkout, payment verification, own QR passes, wishlist, profile/password management, and reviews. All `/api/admin/*`, `/api/organizer/*`, `/api/vendor/*`, `/api/events` writes, and `/api/applications` submissions return `403 Forbidden` to attendees.

### Account & Secret Security
- Passwords and 6-digit OTPs are salted & hashed via `bcryptjs`.
- All secrets (`MONGODB_URI`, `JWT_SECRET`, Razorpay secrets, ImageKit private keys, SMTP passwords, `ADMIN_INITIAL_PASSWORD`) live exclusively in environment variables, ignored by `.gitignore`.
- No Google OAuth or SMS OTP dependencies remain; authentication uses Email + Password / Email OTP + Forgot Password reset OTP via Nodemailer SMTP.

---

## 5. Database & API Architecture

### Core Mongoose Collections (`server/models/`)
- **`User`**: `name`, `username`, `email`, normalized 10-digit `phone` (sparse unique), `passwordHash`, `role` (`attendee` | `vendor` | `organizer` | `admin`), `isSuspended`, `isVerified`, `verificationStatus`, `addresses`, `wishlist`.
- **`Event`**: `slug`, `title`, `description`, `category`, `bannerImage`, `trailerUrl`, `performers[]`, `organizerId`, `venueName`, `city`, GeoJSON `location` (`2dsphere`), `startTime`, `endTime`, `featured`, `status` (`pending` | `upcoming` | `live` | `archived`), `autoCloseEnabled`, `onsiteQrEnabled`, `totalSlots`.
- **`Booth`**: `eventId`, `vendorId`, `slug`, `stallCode`, `zone`, `displayName`, `category`, `avgPrepMinutes`, `isAcceptingOrders`, `isArchived`.
- **`Product`**: `boothId`, `name`, `description`, `price`, `stockCount`, `reservedCount`, `category`, `imageUrl`, `isAvailable`.
- **`Order`**: `orderCode`, `pickupPin`, `qrToken`, `customerId`, `eventId`, `boothId`, `items[]`, `orderMode`, `amounts`, `razorpayOrderId`, `razorpayPaymentId`, `paymentStatus`, `status`, `holdExpiresAt`, `stockCommitted`.
- **`VendorApplication`**: `eventId`, `vendorId`, `businessName`, `category`, `requestedZone`, `assignedStallCode`, `status`.
- **`Review`**: `eventId`, `userId`, `rating`, `comment`.
- **`OtpVerification`** & **`PlatformConfig`**.

### API Surface (`server/routes/`)
- `/api/health` — Render readiness check (`{ status: "ok" }`)
- `/api/auth/*` — Register, Login, Email OTP verification, Password Reset, Isolated Admin Login/Verify
- `/api/events/*` — Discovery, Geospatial Nearby queries, Organizer CRUD, Performers, Media, Reviews
- `/api/booths/*` — Public booth menus & Vendor product/stock/profile management
- `/api/vendor/*` — Vendor booth stats & vendor's submitted applications
- `/api/organizer/*` — Scoped organizer events, pass/footfall stats, application reviews
- `/api/applications/*` — Vendor stall application submission & organizer review
- `/api/orders/*` — Checkout reservation, Razorpay signature verification, Pass lookup, Order progression & QR/PIN handover
- `/api/users/*` — Profile, password change, saved addresses, wishlist
- `/api/admin/*` — Superuser events (approve/feature/cascade-delete), users (role/status), booths, reviews, orders, policies & fee tiers
- `/api/media/auth` — Authenticated ImageKit signature generation

---

## 6. Non-Functional Requirements
- **Mobile-First Responsiveness:** Zero horizontal overflow across `360px`–`1280px+` viewports; responsive modal containers (`w-[95vw] max-h-[90vh]`), proportional `aspect-video` players, and horizontally scrollable dashboard tab strips.
- **Zero-Secret Client Bundle:** Only public keys (`VITE_API_URL`, `VITE_IMAGEKIT_PUBLIC_KEY`, `VITE_RAZORPAY_KEY_ID`) are exposed via Vite `import.meta.env`.
- **Production Readiness:** Express binds to `process.env.PORT || 5000` with multi-origin & `*.vercel.app` wildcard CORS support (`credentials: true`), paired with `client/vercel.json` SPA routing rewrites.
