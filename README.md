# RestoBack

QR-code ordering for restaurants. Guests scan a table code, browse the menu and pay from their phone. The kitchen sees orders arrive live and moves them from New to Served. Owners manage the menu, QR codes, payments and their subscription.

## What it does

**For guests**
- Scan a table-specific QR code and browse the menu by category
- Pay with Razorpay, Stripe or cash, with the payment method chosen by location
- Follow the order status in real time

**For the kitchen**
- Live order board over Socket.io with columns for New, Cooking, Ready and Served
- Orders grouped by table

**For owners**
- Menu and category management with an availability toggle
- Bulk QR code generation and download
- Cash payment approvals and refunds
- Payment gateway settings (Razorpay, Stripe)
- Three subscription tiers with coupon codes
- Employee accounts with role-based permissions and audit logs
- Per-restaurant menu themes

## Tech stack

| Layer | Tools |
|---|---|
| Frontend | React, TypeScript, Vite, Tailwind CSS |
| Backend | Node.js, Express 5, Socket.io, JWT auth |
| Database | PostgreSQL with Prisma ORM |
| Payments | Razorpay, Stripe |
| Notifications | Nodemailer, Twilio |
| Testing | Jest and Supertest (backend), Vitest (frontend) |

## Run it locally

You need Node.js 18+ and PostgreSQL.

```bash
git clone https://github.com/rahulreddyekkati/RestoBack.git
cd RestoBack
npm install
cd vite-app && npm install && cd ..
```

Copy `.env.example` to `.env` in the root and `vite-app/.env.example` to `vite-app/.env`, then fill in your values. Use Stripe or Razorpay test keys.

```bash
npm run db:push
npm run db:generate
npm run db:seed
npm run backend   # terminal 1, API and Socket.io
npm run dev       # terminal 2, React app on port 3000
```

The seed script creates sample restaurants (`dragon-wok`, `bella-italia`, `el-mariachi`). Try `http://localhost:3000/menu/dragon-wok?table=1` for the guest view.

Run the tests with `npm test`.

## What I'd do next

- Order analytics for owners (best sellers, busy hours)
- Kitchen printer integration
- Multi-language menus

## Author

Rahul Reddy Ekkati · [LinkedIn](https://www.linkedin.com/in/rahul-reddy-ekkati-7a72a438b/)
