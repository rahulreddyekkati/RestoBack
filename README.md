# RestaurantOS - Modern QR Code Restaurant Ordering Platform

A comprehensive restaurant ordering platform with QR code table management, real-time kitchen dashboard, and admin panel for menu management.

## 🚀 Features

### Customer Experience
- **QR Code Ordering**: Scan table QR codes to access the menu
- **Browse Menu**: View items by category with dietary information
- **Place Orders**: Add items to cart and place orders with table number
- **Real-time Updates**: Get instant order confirmations

### Kitchen Management
- **Real-time Dashboard**: Live order updates via Socket.io
- **Kanban Board**: Manage orders across 4 stages (New → Cooking → Ready → Served)
- **Table Tracking**: See which table each order is from
- **Status Updates**: Drag-and-drop or button-based order status changes

### Admin Dashboard
- **Menu Management**: Add, edit, delete menu items
- **Availability Toggle**: Mark items in/out of stock instantly
- **Category Management**: Organize menu with custom categories
- **QR Code Generation**: 
  - Bulk create QR codes for all tables
  - Add individual tables as needed
  - Download QR codes as PNG or ZIP
  - Print and place on tables

## 🛠️ Tech Stack

- **Frontend**: React, TypeScript, Vite, Tailwind CSS, Framer Motion
- **Backend**: Node.js, Express, Socket.io
- **Database**: PostgreSQL with Prisma ORM
- **QR Codes**: qrcode.react, jszip, file-saver
- **Real-time**: Socket.io for live updates

## 📋 Prerequisites

- Node.js (v18 or higher)
- PostgreSQL (v14 or higher)
- npm or yarn

## 🔧 Installation

### 1. Clone the repository

```bash
git clone https://github.com/rahulreddyekkati/menu.main.git
cd menu.main
```

### 2. Install dependencies

```bash
# Install root dependencies
npm install

# Install frontend dependencies
cd vite-app
npm install
cd ..
```

### 3. Set up environment variables

Create a `.env` file in the root directory:

```bash
cp .env.example .env
```

Update the `.env` file with your database credentials:

```env
DATABASE_URL="postgresql://username:password@localhost:5432/restaurant_saas_db"
NEXT_PUBLIC_APP_URL=http://localhost:3000
KITCHEN_SESSION_SECRET=your_random_secret_key_min_32_chars
```

Create a `.env` file in the `vite-app` directory:

```bash
cd vite-app
cp .env.example .env
```

Update `vite-app/.env`:

```env
VITE_API_URL=http://localhost:5001
```

### 4. Set up the database

```bash
# Push the database schema
npm run db:push

# Seed the database with sample data
npm run db:seed
```

### 5. Run the application

Open two terminal windows:

**Terminal 1 - Backend:**
```bash
npm run backend
```

**Terminal 2 - Frontend:**
```bash
npm run dev
```

## 🌐 Access the Application

- **Customer Menu**: http://localhost:3000/menu/dragon-wok?table=1
- **Kitchen Dashboard**: http://localhost:3000/kitchen/dragon-wok
- **Admin Dashboard**: http://localhost:3000/admin/dragon-wok
- **Backend API**: http://localhost:5001

## 📱 QR Code Setup

1. Go to Admin Dashboard → QR Codes tab
2. Enter the number of tables (1-100)
3. Click "Create Tables & QR Codes"
4. Download individual QR codes or all as ZIP
5. Print and place QR codes on tables

Each QR code links to: `/menu/{restaurant-slug}?table={number}`

## 🗄️ Database Schema

- **Restaurant**: Restaurant information and settings
- **MenuItem**: Menu items with pricing and dietary info
- **Category**: Menu categories for organization
- **Table**: Tables with QR codes
- **Order**: Customer orders with status tracking
- **OrderItem**: Individual items in orders

## 📚 API Endpoints

### Restaurants
- `GET /api/restaurants` - List all restaurants
- `GET /api/restaurants/:slug` - Get restaurant details
- `PATCH /api/restaurants/:slug` - Update restaurant

### Menu Items
- `POST /api/restaurants/:slug/menu-items` - Create menu item
- `PATCH /api/menu-items/:itemId` - Update menu item
- `DELETE /api/menu-items/:itemId` - Delete menu item

### Categories
- `POST /api/restaurants/:slug/categories` - Create category
- `PATCH /api/categories/:categoryId` - Update category
- `DELETE /api/categories/:categoryId` - Delete category

### Tables
- `GET /api/restaurants/:slug/tables` - Get all tables
- `POST /api/restaurants/:slug/tables/bulk` - Create multiple tables
- `POST /api/restaurants/:slug/tables` - Add single table

### Orders
- `GET /api/restaurants/:slug/orders` - Get restaurant orders
- `POST /api/orders` - Create order
- `PATCH /api/orders/:orderId/status` - Update order status
- `GET /api/orders/:orderId` - Get order details

## 🔐 Security Notes

- Never commit `.env` files to Git
- Use strong secrets for `KITCHEN_SESSION_SECRET`
- Implement authentication before production deployment
- Use HTTPS in production
- Sanitize all user inputs

## 🚧 Future Enhancements

- [ ] User authentication (Clerk integration)
- [ ] Payment processing (Stripe)
- [ ] Order analytics and reports
- [ ] Multi-restaurant support
- [ ] SMS/Email notifications
- [ ] Table capacity management
- [ ] Customer order history

## 📄 License

MIT License - see LICENSE file for details

## 👨‍💻 Author

Rahul Reddy Ekkati

## 🤝 Contributing

Contributions, issues, and feature requests are welcome!

---

**Built with ❤️ for modern restaurants**
