# Restaurant Ordering Platform

A modern restaurant ordering platform with QR-based ordering, real-time kitchen sync, and beautiful menus.

## 🚀 Tech Stack

- **Frontend**: React + Vite + TypeScript + Tailwind CSS
- **Backend**: Prisma + PostgreSQL
- **Animations**: Framer Motion
- **UI**: Lucide Icons, React Hot Toast

## 📁 Project Structure

```
.
├── vite-app/          # React + Vite frontend application
│   ├── src/
│   │   ├── pages/     # HomePage, MenuPage
│   │   ├── lib/       # Utilities
│   │   └── App.tsx
│   └── package.json
├── prisma/            # Database schema and seeds
│   ├── schema.prisma
│   └── seed.ts
└── package.json       # Root package.json for database scripts
```

## 🛠️ Setup

### 1. Install Dependencies

```bash
# Install root dependencies (Prisma)
npm install

# Install frontend dependencies
cd vite-app
npm install
cd ..
```

### 2. Setup Database

```bash
# Push database schema
npm run db:push

# Seed with sample data
npm run db:seed
```

### 3. Run Development Server

```bash
npm run dev
```

The app will be available at **http://localhost:3000**

## 📱 Features

- ✅ Beautiful Zomato/Swiggy-style UI
- ✅ Search functionality
- ✅ Add to cart with quantity controls
- ✅ Cart drawer with smooth animations
- ✅ Toast notifications
- ✅ Responsive design
- ✅ Framer Motion animations

## 🎯 Pages

- **/** - Homepage with features and CTA
- **/menu** - Menu page with cart functionality

## 🗄️ Database

The app uses PostgreSQL with Prisma ORM. Sample data includes:
- Demo Cafe restaurant
- 4 categories (Appetizers, Main Courses, Desserts, Beverages)
- 10+ menu items
- 10 tables

## 📝 Environment Variables

Create a `.env` file in the root:

```env
DATABASE_URL="postgresql://restaurant_saas_user:Err%402160@localhost:5432/restaurant_saas_db"
```

## 🚀 Deployment

### Frontend (Vite)
```bash
cd vite-app
npm run build
```

Deploy the `vite-app/dist` folder to:
- Vercel
- Netlify
- Cloudflare Pages

### Database
- Use Supabase, Neon, or Railway for PostgreSQL hosting

## 📄 License

MIT
# menu.main
