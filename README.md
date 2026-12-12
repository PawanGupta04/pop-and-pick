# POP & PICK — Event-Centred Marketplace & Express Pickup Platform

[![Live Demo](https://img.shields.io/badge/Live%20Demo-Open%20POP%20%26%20PICK-ec4899?style=for-the-badge)](https://pop-and-pick.vercel.app)

**Live Demo:** https://pop-and-pick.vercel.app · **Backend API:** https://pop-and-pick.onrender.com · **Health Check:** https://pop-and-pick.onrender.com/api/health

**POP & PICK** connects physical event stalls, food pop-ups, and indie creators with attendees at concerts, food carnivals, college festivals, and flea markets. Attendees discover nearby events on a keyless OpenStreetMap interface, watch event trailers & performer lineups, pre-order from synced digital vendor booths via Razorpay, and collect orders seamlessly using live QR Express Pickup Passes and 4-digit backup PINs.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend (`client/`)** | React 18, Vite 6, Tailwind CSS 3, React Router 6, Leaflet + OpenStreetMap + Nominatim Geocoding, `lucide-react`, `qrcode.react`, `socket.io-client` |
| **Backend (`server/`)** | Node.js, Express 4, MongoDB Atlas + Mongoose 8, Socket.io 4, JWT (`jsonwebtoken`) + `bcryptjs`, `helmet`, `cors` |
| **Media & Payments** | ImageKit CDN (signed client uploads), Razorpay Checkout & Route Split-Pay, Nodemailer SMTP (6-digit Email OTP & password reset) |
| **Hosting** | **Frontend:** Vercel (`client/vercel.json` SPA rewrites) • **Backend:** Render Web Service |

---

## 4-Tier Role Architecture & Access Control

| Role | Entry Route | Capabilities |
| :--- | :--- | :--- |
| **Attendee** | `/` • `/discover` • `/dashboard` | Browse live & upcoming events on map/list, watch trailers/performer clips, save wishlist picks, order from vendor booths via Razorpay, track real-time QR passes, post/delete own reviews, and manage profile/password/addresses. |
| **Stall Vendor** | `/vendor/dashboard` | Manage own booth profile (`displayName`, prep time, accepting-orders toggle), create/edit/delete/toggle stock on own booth products, apply to join events, process live booth orders (`placed` → `preparing` → `ready` → `collected` / QR+PIN handover), and track stall earnings. |
| **Event Organizer** | `/organizer/dashboard` | Create/edit/delete own events, manage venue geo-pins, promo trailers & performer lineups, approve/reject vendor booth applications for own events, and monitor event pass issuance, footfall & GMV stats. |
| **Admin Superuser** | `/admin` → `/admin/dashboard` | Isolated login via Email + Password + 6-digit Email OTP strictly gated by `ADMIN_EMAILS`. Full superuser control: approve/feature/force-delete any event (cascading cleanup), change roles or suspend/activate any user, inspect/force-delete any vendor booth, moderate attendee reviews, and configure commission & compliance policies. |

---

## Local Development Setup

### 1. Prerequisites
- Node.js `18+` and `npm`
- MongoDB Atlas connection string (or local MongoDB)
- Razorpay test/live keys, ImageKit credentials, and Gmail SMTP App Password (for Email OTPs)

### 2. Configure Environment Variables

Copy the example templates and fill in your credentials (never commit `.env` files):

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

**Required `server/.env` variables:**
- `PORT=5000`
- `CLIENT_URL=http://localhost:5173` (comma-separated allowed origins, supports `https://*.vercel.app`)
- `JWT_SECRET` — Strong random secret for signing JWTs
- `MONGODB_URI` — MongoDB Atlas SRV connection string
- `IMAGEKIT_URL_ENDPOINT`, `IMAGEKIT_PUBLIC_KEY`, `IMAGEKIT_PRIVATE_KEY` — ImageKit media uploads
- `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` — Razorpay order creation & HMAC signature verification
- `BREVO_API_KEY`, `SENDER_EMAIL` — Brevo HTTPS email delivery for production (the sender must be verified with Brevo; `SMTP_USER` can be used as the sender email)
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` — local Nodemailer SMTP fallback when `BREVO_API_KEY` is not set
- `ADMIN_EMAILS`, `ADMIN_INITIAL_PASSWORD` — Authorized admin account & bootstrap password
- `SEED_DEFAULT_PASSWORD` *(optional)* — Password used when seeding local sample Organizer/Vendor/Attendee accounts

**Required `client/.env` variables:**
- `VITE_API_URL=http://localhost:5000/api`
- `VITE_IMAGEKIT_URL_ENDPOINT`
- `VITE_IMAGEKIT_PUBLIC_KEY`
- `VITE_RAZORPAY_KEY_ID`

### 3. Install, Seed & Run

```bash
# Install dependencies
npm --prefix server install
npm --prefix client install

# Optional: Seed sample Kolkata pop-up events, organizers, vendors, booths & attendees
npm --prefix server run seed

# Start backend API (http://localhost:5000)
npm --prefix server run dev

# In a second terminal, start frontend Vite dev server (http://localhost:5173)
npm --prefix client run dev
```

---

## Production Deployment Guide (Render + Vercel)

**Live deployment URLs:** [Frontend](https://pop-and-pick.vercel.app) · [Backend API](https://pop-and-pick.onrender.com) · [Backend health check](https://pop-and-pick.onrender.com/api/health)

### 1. Deploy Backend on Render
1. Create a new **Web Service** on Render linked to your repository.
2. Set **Root Directory** to `server`.
3. **Build Command:** `npm install`
4. **Start Command:** `npm start`
5. **Health Check Path:** `/api/health`
6. Add all environment variables from `server/.env.example` in the Render **Environment** tab:
   - Set `NODE_ENV=production`
   - Set `JWT_SECRET`, `MONGODB_URI`, Razorpay, ImageKit, `BREVO_API_KEY`, `SENDER_EMAIL`, and `ADMIN_EMAILS`
   - Set `CLIENT_URL=https://pop-and-pick.vercel.app,https://*.vercel.app` (include custom domains or local origins as needed)

### 2. Deploy Frontend on Vercel
1. Import the repository into Vercel and set **Root Directory** to `client`.
2. **Framework Preset:** `Vite` (**Build Command:** `npm run build`, **Output Directory:** `dist`).
3. [`client/vercel.json`](client/vercel.json) is preconfigured with SPA fallback rewrites so direct visits or refreshes on `/discover`, `/events/:id`, `/vendor/dashboard`, `/organizer/dashboard`, and `/admin` work cleanly without 404 errors.
4. Set Vercel **Environment Variables**:
   - `VITE_API_URL=https://pop-and-pick.onrender.com/api`
   - `VITE_IMAGEKIT_URL_ENDPOINT`
   - `VITE_IMAGEKIT_PUBLIC_KEY`
   - `VITE_RAZORPAY_KEY_ID`
5. Trigger a production deployment on Vercel, then verify [the backend health check](https://pop-and-pick.onrender.com/api/health) and live CORS connectivity.

---

## Security & Git Hygiene
- Root [`.gitignore`](.gitignore), [`client/.gitignore`](client/.gitignore), and [`server/.gitignore`](server/.gitignore) exclude `.env`, `.env.*` (while keeping `!.env.example`), `node_modules/`, `dist/`, `.DS_Store`, `*.log`, `_report_assets/`, `*.docx`, and `*.pptx`.
- Admin authentication routes (`/api/auth/admin/login`, `/api/auth/admin/verify`) are isolated from public login and enforce bcrypt password verification + 6-digit Email OTP + `ADMIN_EMAILS` allowlist.
