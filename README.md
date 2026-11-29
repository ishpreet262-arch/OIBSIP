# Fornace Artisan Pizza — Delivery & Kitchen Inventory Platform

A full-stack MERN (MongoDB, Express.js, React.js, Node.js) Pizza Delivery and Real-Time Kitchen Inventory Management application featuring separate Customer and Administrator experiences, a 4-step Custom Pizza Builder, Razorpay Test Mode checkout with server-side HMAC-SHA256 signature verification, automated inventory deduction/restoration, Nodemailer + `node-cron` low-stock alerts, and live order tracking via Socket.IO.

---

## Features

### Customer Experience
- **Authentication & Security**: Registration with validation (8+ characters, at least 1 number), duplicate email guard, bcrypt password hashing, email verification tokens, JWT + HttpOnly session handling, and expiring password-reset tokens.
- **Signature Pizza Menu**: Category filtering (`Classic`, `Gourmet`, `Vegetarian`, `Meat`, `Spicy`), vegetarian filter, live search, and real-time ingredient stock availability.
- **4-Step Custom Pizza Builder**:
  1. Choose Pizza Base (5 artisan crusts)
  2. Choose Sauce (5 house sauces)
  3. Choose Cheese (4 cheese blends)
  4. Choose Vegetables (multi-select)
  Includes live visual pizza preview, automatic price calculation, and kitchen stock validation.
- **Persistent Cart & Checkout**: Quantity steppers, itemized custom ingredients, subtotal, 5% GST, free delivery above ₹499, and server-side price recalculation.
- **Razorpay Test Mode Payments**: Server-created orders, HMAC-SHA256 signature verification, failed/cancelled payment handling with automatic stock restoration, and duplicate-payment prevention.
- **Real-Time Order Tracking**: 4-stage live progress tracker (`Order Received` → `In Kitchen` → `Sent to Delivery` → `Delivered`) powered by Socket.IO with polling fallback.

### Administrator Experience
- **Dedicated Admin Login & First-Run Bootstrap**: Role-based authorization middleware (`requireAdmin`) protecting all `/api/admin/*` routes. Supports environment-seeded admin (`SEED_ADMIN_PASSWORD`) or a secure one-time setup form on `/admin/login` when no admin exists yet.
- **Operations Overview**: Real-time KPI cards (Total Orders, Pending Kitchen, Completed, Total Sales, Low-Stock Alerts), recent orders, and automated email alert dispatch log.
- **Order Management**: Search, filter by status, inspect customer details & custom ingredients, and update order status with instant Socket.IO broadcast to customer dashboards.
- **Inventory Management & Automated Alerts**: Full CRUD across `Base`, `Sauce`, `Cheese`, and `Vegetable` categories, atomic inventory deduction on checkout, automatic restoration on payment failure/cancellation, inventory transaction ledger, and `node-cron` + Nodemailer low-stock email alerts with cooldown protection.

---

## Technology Stack

- **Frontend**: React 19, Vite, TypeScript, React Router DOM, Tailwind CSS v4, Axios, Socket.IO Client, Lucide React
- **Backend**: Node.js, Express.js, MongoDB & Mongoose, Socket.IO, JWT, bcryptjs, Nodemailer, node-cron, Razorpay SDK, Zod, Helmet, CORS, Express Rate Limit

---

## Project Folder Structure

```text
├── backend/
│   ├── config/          # Environment variables & MongoDB connection
│   ├── controllers/     # Auth, Menu, Cart, Order, Admin business logic
│   ├── jobs/            # node-cron scheduled low-stock alert worker
│   ├── middleware/      # JWT auth, requireAdmin, CSRF check, rate limiting
│   ├── models/          # Mongoose schemas (User, Pizza, Ingredient, Cart, Order, Payment, etc.)
│   ├── routes/          # Express API routers
│   ├── scripts/         # Database seed script (seed.ts)
│   ├── services/        # Inventory transactions, Razorpay, Nodemailer, Socket.IO
│   └── utils/           # Pure pricing/demand/validation utilities & node:test specs
├── src/
│   ├── assets/images/   # High-resolution pizza photography
│   ├── components/      # Navbar, Footer, PizzaCard, RazorpayModal, AdminLayout, SVGs
│   ├── contexts/        # AuthContext, CartContext, ToastContext
│   ├── hooks/           # useSocket real-time hook
│   ├── pages/           # Customer & Admin pages
│   ├── services/        # Axios client configuration
│   └── types/           # TypeScript interfaces
├── server.ts            # Unified Express + Socket.IO + Vite full-stack entrypoint (port 3000)
├── .env.example         # Root environment template
├── backend/.env.example
└── frontend/.env.example
```

---

## Prerequisites & Installation

1. **Node.js** `v20+` (tested on `v22`)
2. **MongoDB** (Atlas URI or local `mongod`; if `MONGODB_URI` is left blank, the server automatically starts an embedded `MongoMemoryReplSet` with full transaction support for local testing).

```bash
npm install
```

---

## Environment Configuration

Copy `.env.example` to `.env` and fill in your credentials:

```env
PORT=3000
MONGODB_URI=
JWT_SECRET=your_long_random_jwt_secret
CLIENT_URL=http://localhost:3000

EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=
EMAIL_PASS=
ADMIN_EMAIL=admin@fornacepizza.com

RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
VITE_RAZORPAY_KEY_ID=

SEED_ADMIN_EMAIL=admin@fornacepizza.com
SEED_ADMIN_PASSWORD=
```

### Razorpay Test Mode Setup
1. Sign in to the [Razorpay Dashboard](https://dashboard.razorpay.com/) and switch to **Test Mode**.
2. Generate Test API Keys (`rzp_test_...`) and set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `VITE_RAZORPAY_KEY_ID`.
3. When Razorpay keys are left empty, the app runs in **Razorpay Test Sandbox Mode**, using a server-only HMAC-SHA256 test signature flow so checkout, signature verification, failure recovery, and inventory restoration remain fully testable.

---

## Running & Seeding

```bash
# Development server (Express + Socket.IO + Vite on port 3000)
npm run dev

# Seed catalog & optional env-configured admin
npx tsx backend/scripts/seed.ts

# Run unit tests
npm test

# Type check & production build
npm run lint
npm run build
```

---

## API Endpoint Summary

- `POST /api/auth/register` — Register customer account & send verification email
- `GET /api/auth/verify-email/:token` — Verify email token
- `POST /api/auth/login` — Customer login (JWT + HttpOnly cookie)
- `POST /api/auth/forgot-password` — Request expiring password-reset link
- `POST /api/auth/reset-password` — Reset password with token
- `GET /api/auth/me` / `PATCH /api/auth/profile` / `POST /api/auth/logout`
- `GET /api/menu/pizzas` — List available pizzas with category/search filters & live stock status
- `GET /api/menu/ingredients` — Grouped ingredients for the Custom Pizza Builder
- `GET /api/cart` / `POST /api/cart/items` / `PATCH /api/cart/items/:itemId` / `DELETE /api/cart/items/:itemId`
- `POST /api/orders/checkout` — Server-priced checkout, stock reservation & Razorpay order creation
- `POST /api/orders/verify-payment` — HMAC-SHA256 Razorpay signature verification & order confirmation
- `POST /api/orders/payment-failed` — Mark payment failed/cancelled and restore reserved stock
- `GET /api/orders` / `GET /api/orders/:id`
- `GET /api/admin/bootstrap-status` / `POST /api/admin/bootstrap` / `POST /api/admin/login`
- `GET /api/admin/overview` — KPI metrics, low-stock alerts, recent orders, alert logs
- `GET /api/admin/orders` / `PATCH /api/admin/orders/:id/status`
- `GET /api/admin/inventory` / `POST /api/admin/inventory` / `PATCH /api/admin/inventory/:id` / `DELETE /api/admin/inventory/:id`
- `POST /api/admin/inventory/check-alerts` — Manually trigger low-stock email alert check

---

## Deployment

Build the production frontend bundle and launch the Node server:

```bash
NODE_ENV=production npm run build
NODE_ENV=production npm start
```
