require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const { Pool } = require('pg');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: 'http://localhost:3000',
    methods: ['GET', 'POST', 'PATCH']
  }
});

// Create PostgreSQL connection pool
const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

// Create Prisma adapter
const adapter = new PrismaPg(pool);

// Initialize Prisma Client with adapter
const prisma = new PrismaClient({
  adapter,
  log: ['error', 'warn'],
});

app.use(cors());
app.use(express.json());

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Backend API is running' });
});

// Get all restaurants
app.get('/api/restaurants', async (req, res) => {
  try {
    const restaurants = await prisma.restaurant.findMany({
      select: {
        id: true,
        name: true,
        slug: true,
        cuisine: true,
        emoji: true,
        rating: true,
        deliveryTime: true,
        themePrimary: true,
        themeAccent: true,
      },
      orderBy: {
        name: 'asc'
      }
    });

    res.json(restaurants);
  } catch (error) {
    console.error('Error fetching restaurants:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get restaurant by slug
app.get('/api/restaurants/:slug', async (req, res) => {
  try {
    const { slug } = req.params;
    const restaurant = await prisma.restaurant.findUnique({
      where: { slug },
      include: {
        categories: {
          include: {
            menuItems: {
              where: { isAvailable: true },
              orderBy: { name: 'asc' }
            }
          },
          orderBy: { sortOrder: 'asc' }
        },
        menuItems: {
          include: {
            category: true
          },
          orderBy: { name: 'asc' }
        }
      }
    });

    if (!restaurant) {
      return res.status(404).json({ error: 'Restaurant not found' });
    }

    res.json(restaurant);
  } catch (error) {
    console.error('Error fetching restaurant:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create order
app.post('/api/orders', async (req, res) => {
  try {
    const { restaurantId, tableNumber, items } = req.body;

    const order = await prisma.order.create({
      data: {
        restaurantId,
        tableNumberSnapshot: tableNumber,
        status: 'received',
        items: {
          create: items.map(item => ({
            menuItemIdSnapshot: item.id,
            nameSnapshot: item.name,
            priceSnapshot: item.price,
            quantity: item.quantity,
            notes: item.notes || null
          }))
        }
      },
      include: {
        items: true
      }
    });

    // Emit real-time event
    io.to(`restaurant:${restaurantId}`).emit('order:created', order);

    res.status(201).json(order);
  } catch (error) {
    console.error('Error creating order:', error);
    res.status(500).json({ error: 'Failed to create order' });
  }
});

// Get all orders for a restaurant (for kitchen dashboard)
app.get('/api/restaurants/:slug/orders', async (req, res) => {
  try {
    const { slug } = req.params;
    const { status } = req.query;

    const restaurant = await prisma.restaurant.findUnique({
      where: { slug }
    });

    if (!restaurant) {
      return res.status(404).json({ error: 'Restaurant not found' });
    }

    const whereClause = {
      restaurantId: restaurant.id,
      ...(status && { status })
    };

    const orders = await prisma.order.findMany({
      where: whereClause,
      include: {
        items: true
      },
      orderBy: {
        createdAt: 'desc'
      }
    });

    res.json(orders);
  } catch (error) {
    console.error('Error fetching restaurant orders:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get order by ID
app.get('/api/orders/:orderId', async (req, res) => {
  try {
    const { orderId } = req.params;
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        items: true,
        restaurant: {
          select: {
            name: true,
            slug: true
          }
        }
      }
    });

    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    res.json(order);
  } catch (error) {
    console.error('Error fetching order:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update order status (for kitchen dashboard)
app.patch('/api/orders/:orderId/status', async (req, res) => {
  try {
    const { orderId } = req.params;
    const { status } = req.body;

    const validStatuses = ['received', 'cooking', 'ready', 'served'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    const order = await prisma.order.update({
      where: { id: orderId },
      data: { status },
      include: {
        items: true
      }
    });

    // Emit real-time event
    io.to(`restaurant:${order.restaurantId}`).emit('order:updated', order);

    res.json(order);
  } catch (error) {
    console.error('Error updating order status:', error);
    res.status(500).json({ error: 'Failed to update order status' });
  }
});

// ===== ADMIN API ENDPOINTS =====

// Create menu item
app.post('/api/restaurants/:slug/menu-items', async (req, res) => {
  try {
    const { slug } = req.params;
    const { categoryId, name, description, price, imageUrl, emoji, isVegetarian, isVegan, isGlutenFree, spiceLevel } = req.body;

    const restaurant = await prisma.restaurant.findUnique({
      where: { slug }
    });

    if (!restaurant) {
      return res.status(404).json({ error: 'Restaurant not found' });
    }

    const menuItem = await prisma.menuItem.create({
      data: {
        restaurantId: restaurant.id,
        categoryId,
        name,
        description,
        price: parseFloat(price),
        imageUrl,
        emoji,
        isVegetarian: isVegetarian || false,
        isVegan: isVegan || false,
        isGlutenFree: isGlutenFree || false,
        spiceLevel: spiceLevel || 0,
        isAvailable: true
      }
    });

    res.status(201).json(menuItem);
  } catch (error) {
    console.error('Error creating menu item:', error);
    res.status(500).json({ error: 'Failed to create menu item' });
  }
});

// Update menu item
app.patch('/api/menu-items/:itemId', async (req, res) => {
  try {
    const { itemId } = req.params;
    const updateData = req.body;

    // Convert price to float if present
    if (updateData.price) {
      updateData.price = parseFloat(updateData.price);
    }

    const menuItem = await prisma.menuItem.update({
      where: { id: itemId },
      data: updateData
    });

    res.json(menuItem);
  } catch (error) {
    console.error('Error updating menu item:', error);
    res.status(500).json({ error: 'Failed to update menu item' });
  }
});

// Delete menu item
app.delete('/api/menu-items/:itemId', async (req, res) => {
  try {
    const { itemId } = req.params;

    await prisma.menuItem.delete({
      where: { id: itemId }
    });

    res.json({ message: 'Menu item deleted successfully' });
  } catch (error) {
    console.error('Error deleting menu item:', error);
    res.status(500).json({ error: 'Failed to delete menu item' });
  }
});

// Create category
app.post('/api/restaurants/:slug/categories', async (req, res) => {
  try {
    const { slug } = req.params;
    const { name, sortOrder } = req.body;

    const restaurant = await prisma.restaurant.findUnique({
      where: { slug }
    });

    if (!restaurant) {
      return res.status(404).json({ error: 'Restaurant not found' });
    }

    const category = await prisma.category.create({
      data: {
        restaurantId: restaurant.id,
        name,
        sortOrder: sortOrder || 0
      }
    });

    res.status(201).json(category);
  } catch (error) {
    console.error('Error creating category:', error);
    res.status(500).json({ error: 'Failed to create category' });
  }
});

// Update category
app.patch('/api/categories/:categoryId', async (req, res) => {
  try {
    const { categoryId } = req.params;
    const { name, sortOrder } = req.body;

    const category = await prisma.category.update({
      where: { id: categoryId },
      data: { name, sortOrder }
    });

    res.json(category);
  } catch (error) {
    console.error('Error updating category:', error);
    res.status(500).json({ error: 'Failed to update category' });
  }
});

// Delete category
app.delete('/api/categories/:categoryId', async (req, res) => {
  try {
    const { categoryId } = req.params;

    // Check if category has menu items
    const itemCount = await prisma.menuItem.count({
      where: { categoryId }
    });

    if (itemCount > 0) {
      return res.status(400).json({ error: 'Cannot delete category with menu items' });
    }

    await prisma.category.delete({
      where: { id: categoryId }
    });

    res.json({ message: 'Category deleted successfully' });
  } catch (error) {
    console.error('Error deleting category:', error);
    res.status(500).json({ error: 'Failed to delete category' });
  }
});

// Update restaurant settings
app.patch('/api/restaurants/:slug', async (req, res) => {
  try {
    const { slug } = req.params;
    const updateData = req.body;

    const restaurant = await prisma.restaurant.update({
      where: { slug },
      data: updateData
    });

    res.json(restaurant);
  } catch (error) {
    console.error('Error updating restaurant:', error);
    res.status(500).json({ error: 'Failed to update restaurant' });
  }
});

// ===== TABLE MANAGEMENT ENDPOINTS =====

// Get all tables for a restaurant
app.get('/api/restaurants/:slug/tables', async (req, res) => {
  try {
    const { slug } = req.params;

    const restaurant = await prisma.restaurant.findUnique({
      where: { slug }
    });

    if (!restaurant) {
      return res.status(404).json({ error: 'Restaurant not found' });
    }

    const tables = await prisma.table.findMany({
      where: { restaurantId: restaurant.id },
      orderBy: { number: 'asc' }
    });

    res.json(tables);
  } catch (error) {
    console.error('Error fetching tables:', error);
    res.status(500).json({ error: 'Failed to fetch tables' });
  }
});

// Bulk create tables
app.post('/api/restaurants/:slug/tables/bulk', async (req, res) => {
  try {
    const { slug } = req.params;
    const { count } = req.body;

    if (!count || count < 1 || count > 100) {
      return res.status(400).json({ error: 'Count must be between 1 and 100' });
    }

    const restaurant = await prisma.restaurant.findUnique({
      where: { slug }
    });

    if (!restaurant) {
      return res.status(404).json({ error: 'Restaurant not found' });
    }

    // Create tables
    const tables = [];
    for (let i = 1; i <= count; i++) {
      const table = await prisma.table.create({
        data: {
          restaurantId: restaurant.id,
          number: i,
          capacity: 4, // Default capacity
          qrCode: `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/menu/${slug}?table=${i}`
        }
      });
      tables.push(table);
    }

    res.status(201).json(tables);
  } catch (error) {
    console.error('Error creating tables:', error);
    res.status(500).json({ error: 'Failed to create tables' });
  }
});

// Add a single table
app.post('/api/restaurants/:slug/tables', async (req, res) => {
  try {
    const { slug } = req.params;

    const restaurant = await prisma.restaurant.findUnique({
      where: { slug }
    });

    if (!restaurant) {
      return res.status(404).json({ error: 'Restaurant not found' });
    }

    // Get the highest table number
    const lastTable = await prisma.table.findFirst({
      where: { restaurantId: restaurant.id },
      orderBy: { number: 'desc' }
    });

    const nextNumber = lastTable ? lastTable.number + 1 : 1;

    const table = await prisma.table.create({
      data: {
        restaurantId: restaurant.id,
        number: nextNumber,
        capacity: 4,
        qrCode: `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/menu/${slug}?table=${nextNumber}`
      }
    });

    res.status(201).json(table);
  } catch (error) {
    console.error('Error creating table:', error);
    res.status(500).json({ error: 'Failed to create table' });
  }
});

// Socket.io
io.on('connection', (socket) => {
  console.log('✅ Client connected:', socket.id);

  socket.on('join:restaurant', (restaurantId) => {
    socket.join(`restaurant:${restaurantId}`);
    console.log(`Socket ${socket.id} joined restaurant:${restaurantId}`);
  });

  socket.on('disconnect', () => {
    console.log('❌ Client disconnected:', socket.id);
  });
});

const PORT = process.env.PORT || 5001;

server.listen(PORT, () => {
  console.log(`🚀 Backend API running on http://localhost:${PORT}`);
  console.log(`📡 Socket.io ready for real-time updates`);
});

process.on('SIGINT', async () => {
  await prisma.$disconnect();
  await pool.end();
  process.exit(0);
});
