# RestaurantOS

A modern QR code-based restaurant ordering platform with real-time kitchen management, subscription billing, and integrated payment processing.

## Features

### Customer Experience
- QR code table ordering system
- Browse menu items organized by category
- Multiple payment options (Razorpay, Stripe, Cash)
- Location-based payment method selection
- Real-time order status updates

### Kitchen Management
- Live order dashboard with Socket.io
- Kanban-style order management (New → Cooking → Ready → Served)
- Table-based order tracking
- Drag-and-drop status updates

### Admin Dashboard
- Complete menu and category management
- Real-time inventory availability toggle
- Bulk QR code generation and download
- Cash payment approval system with notifications
- Payment gateway configuration (Razorpay/Stripe)

### Subscription System
Three pricing tiers with monthly billing:
- **Basic** (₹499/month): 10 tables, 500 orders/month
- **Pro** (₹799/month): 30 tables, 2000 orders/month
- **Enterprise** (₹1299/month): Unlimited tables and orders

Coupon codes available: `LAUNCH50`, `WELCOME25`, `FIRSTMONTH`

## Tech Stack

- **Frontend**: React, TypeScript, Vite, Tailwind CSS, Framer Motion
- **Backend**: Node.js, Express, Socket.io
- **Database**: PostgreSQL with Prisma ORM
- **Payments**: Razorpay (India), Stripe (International), Mock mode for testing
- **QR Codes**: qrcode.react, jszip, file-saver

## Prerequisites

- Node.js v18+
- PostgreSQL v14+
- npm or yarn

## Installation

### 1. Clone and Install

```bash
git clone https://github.com/rahulreddyekkati/menu.main.git
cd menu.main
npm install
cd vite-app && npm install && cd ..
```

### 2. Environment Configuration

Create `.env` in the root directory:

```env
DATABASE_URL="postgresql://username:password@localhost:5432/restaurant_saas_db"
NEXT_PUBLIC_APP_URL=http://localhost:3000
KITCHEN_SESSION_SECRET=your_random_secret_key_min_32_chars

# Optional - works in mock mode without these
PAYMENT_PROVIDER=razorpay
RAZORPAY_KEY_ID=your_razorpay_key_id
RAZORPAY_KEY_SECRET=your_razorpay_key_secret
STRIPE_PUBLISHABLE_KEY=your_stripe_publishable_key
STRIPE_SECRET_KEY=your_stripe_secret_key
```

Create `vite-app/.env`:

```env
VITE_API_URL=http://localhost:5001
VITE_PAYMENT_PROVIDER=razorpay
VITE_RAZORPAY_KEY_ID=your_razorpay_key_id
VITE_STRIPE_PUBLISHABLE_KEY=your_stripe_publishable_key
```

**Note**: The application runs in mock payment mode by default. Add real API keys when ready for production.

### 3. Database Setup

```bash
npx prisma migrate dev
npx prisma generate
npm run db:seed
```

### 4. Start the Application

Open two terminals:

**Terminal 1 - Backend:**
```bash
npm run backend
```

**Terminal 2 - Frontend:**
```bash
npm run dev
```

## Access Points

- Homepage: http://localhost:3000/
- Signup: http://localhost:3000/signup
- Subscription: http://localhost:3000/subscription
- Customer Menu: http://localhost:3000/menu/dragon-wok?table=1
- Kitchen Dashboard: http://localhost:3000/kitchen/dragon-wok
- Admin Dashboard: http://localhost:3000/admin/dragon-wok
- Backend API: http://localhost:5001

## Getting Started

### Restaurant Owner Workflow

1. Sign up and create restaurant account
2. Select subscription plan (Basic/Pro/Enterprise)
3. Apply coupon code if available
4. Complete payment via Razorpay
5. Configure payment gateway keys in Settings
6. Add menu categories and items
7. Generate QR codes for tables
8. Download and print QR codes

### Customer Workflow

1. Scan QR code at table
2. Browse menu and add items to cart
3. Proceed to checkout
4. Select payment method (Online/Cash)
5. Complete payment
6. Track order status

## Payment System

### Supported Methods

**India:**
- UPI, Credit/Debit Cards, Wallets (via Razorpay)
- Cash (with admin approval)

**International:**
- Credit/Debit Cards, Apple Pay (via Stripe)
- Cash (with admin approval)

### Payment Modes

**Mock Mode** (Default)
- No API keys required
- Simulates successful payments
- Ideal for development

**Live Mode**
- Add keys via Admin Dashboard or .env files
- Real payment processing
- Production ready

### Cash Payment Flow

1. Customer selects cash at checkout
2. Admin receives real-time notification
3. Admin approves order
4. Kitchen prepares order
5. Admin marks payment complete after receiving cash

## QR Code Setup

1. Navigate to Admin Dashboard → QR Codes
2. Enter number of tables (1-100)
3. Click "Create Tables & QR Codes"
4. Download individual codes or bulk ZIP
5. Print and place on tables

Each QR code links to: `/menu/{restaurant-slug}?table={number}`

## Database Schema

### Core Models
- Restaurant: Business info, settings, payment keys
- MenuItem: Menu items with pricing and dietary info
- Category: Menu organization
- Table: QR code assignments
- Order: Customer orders with status
- OrderItem: Line items in orders

### Subscription Models
- Subscription: Plan details and billing status
- Coupon: Discount codes
- CashPaymentRequest: Cash payment tracking

## API Endpoints

### Restaurants
- `GET /api/restaurants` - List restaurants
- `GET /api/restaurants/:slug` - Get details
- `PATCH /api/restaurants/:slug` - Update restaurant

### Menu Items
- `POST /api/restaurants/:slug/menu-items` - Create item
- `PATCH /api/menu-items/:itemId` - Update item
- `DELETE /api/menu-items/:itemId` - Delete item

### Categories
- `POST /api/restaurants/:slug/categories` - Create category
- `PATCH /api/categories/:categoryId` - Update category
- `DELETE /api/categories/:categoryId` - Delete category

### Tables
- `GET /api/restaurants/:slug/tables` - List tables
- `POST /api/restaurants/:slug/tables/bulk` - Bulk create
- `POST /api/restaurants/:slug/tables` - Add single table

### Orders
- `GET /api/restaurants/:slug/orders` - List orders
- `POST /api/orders` - Create order
- `PATCH /api/orders/:orderId/status` - Update status
- `GET /api/orders/:orderId` - Get details

### Payments
- `POST /api/payments/create-intent` - Initialize payment
- `POST /api/payments/verify` - Verify payment
- `POST /api/payments/webhook` - Webhook handler

### Subscriptions
- `POST /api/subscriptions/activate` - Activate plan
- `GET /api/subscriptions/:restaurantId` - Get status
- `POST /api/subscriptions/:restaurantId/cancel` - Cancel plan

### Cash Payments
- `POST /api/cash-payments/request` - Request cash payment
- `POST /api/cash-payments/:id/approve` - Approve request
- `POST /api/cash-payments/:id/complete` - Mark complete

## Security

- Never commit .env files
- Use strong session secrets
- Store payment keys securely in database
- Enable HTTPS in production
- Sanitize all user inputs
- Validate webhook signatures
- Implement rate limiting

## Roadmap

Completed:
- Subscription system with tiered pricing
- Razorpay and Stripe integration
- Cash payment with admin notifications
- Location-based payment methods
- Coupon code system

Planned:
- Order analytics and reporting
- Multi-restaurant chain support
- SMS/Email notifications
- Table capacity management
- Customer order history
- Loyalty program
- Advanced analytics dashboard

## License

MIT License - see LICENSE file for details

## Author

Rahul Reddy Ekkati

## Contributing

Contributions, issues, and feature requests are welcome.

---

Built for modern restaurants
