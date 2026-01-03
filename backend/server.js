require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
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

// ===== AUTHENTICATION ENDPOINTS =====

// Helper function to generate slug from restaurant name
function generateSlug(name) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// Signup
app.post('/api/auth/signup', async (req, res) => {
  try {
    const { personName, restaurantName, location, email, password } = req.body;

    // Validate required fields
    if (!personName || !restaurantName || !email || !password) {
      return res.status(400).json({ error: 'All fields are required' });
    }

    // Check if user already exists
    const existingUser = await prisma.user.findUnique({
      where: { email }
    });

    if (existingUser) {
      return res.status(400).json({ error: 'Email already registered' });
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, 10);

    // Generate restaurant slug
    let slug = generateSlug(restaurantName);

    // Ensure slug is unique
    let slugExists = await prisma.restaurant.findUnique({ where: { slug } });
    let counter = 1;
    while (slugExists) {
      slug = `${generateSlug(restaurantName)}-${counter}`;
      slugExists = await prisma.restaurant.findUnique({ where: { slug } });
      counter++;
    }

    // Generate default admin PIN (1234) and hash it
    const defaultPin = '1234';
    const kitchenPinHash = await bcrypt.hash(defaultPin, 10);

    // Create user and restaurant in a transaction
    const result = await prisma.$transaction(async (tx) => {
      // Create user
      const user = await tx.user.create({
        data: {
          name: personName,
          email,
          passwordHash
        }
      });

      // Create restaurant
      const restaurant = await tx.restaurant.create({
        data: {
          name: restaurantName,
          slug,
          location: location || null,
          kitchenPinHash,
          emoji: '🍽️',
          cuisine: 'International',
          rating: 4.5,
          deliveryTime: '30 mins'
        }
      });

      // Link user to restaurant as owner
      await tx.restaurantMember.create({
        data: {
          userId: user.id,
          restaurantId: restaurant.id,
          role: 'OWNER'
        }
      });

      return { user, restaurant };
    });

    res.status(201).json({
      user: {
        id: result.user.id,
        name: result.user.name,
        email: result.user.email
      },
      restaurant: {
        id: result.restaurant.id,
        name: result.restaurant.name,
        slug: result.restaurant.slug
      },
      message: 'Account created successfully. Default admin PIN is 1234'
    });
  } catch (error) {
    console.error('Error during signup:', error);
    res.status(500).json({ error: 'Failed to create account' });
  }
});

// Login
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    // Find user
    const user = await prisma.user.findUnique({
      where: { email },
      include: {
        restaurants: {
          include: {
            restaurant: true
          }
        }
      }
    });

    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    // Verify password
    const isValidPassword = await bcrypt.compare(password, user.passwordHash);

    if (!isValidPassword) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    // Get user's restaurant
    const restaurantMember = user.restaurants[0];
    if (!restaurantMember) {
      return res.status(404).json({ error: 'No restaurant found for this user' });
    }

    res.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email
      },
      restaurant: {
        id: restaurantMember.restaurant.id,
        name: restaurantMember.restaurant.name,
        slug: restaurantMember.restaurant.slug
      }
    });
  } catch (error) {
    console.error('Error during login:', error);
    res.status(500).json({ error: 'Login failed' });
  }
});

// Verify admin PIN
app.post('/api/auth/verify-pin', async (req, res) => {
  try {
    const { restaurantId, pin } = req.body;

    if (!restaurantId || !pin) {
      return res.status(400).json({ error: 'Restaurant ID and PIN are required' });
    }

    const restaurant = await prisma.restaurant.findUnique({
      where: { id: restaurantId }
    });

    if (!restaurant || !restaurant.kitchenPinHash) {
      return res.status(404).json({ error: 'Restaurant not found' });
    }

    // Verify PIN
    const isValidPin = await bcrypt.compare(pin, restaurant.kitchenPinHash);

    if (!isValidPin) {
      return res.status(401).json({ error: 'Invalid PIN' });
    }

    res.json({ success: true, message: 'PIN verified successfully' });
  } catch (error) {
    console.error('Error verifying PIN:', error);
    res.status(500).json({ error: 'PIN verification failed' });
  }
});

// Create order (with automatic session management)
app.post('/api/orders', async (req, res) => {
  try {
    const { restaurantId, tableNumber, items } = req.body;

    // 1. Check for active session at this table
    let session = await prisma.session.findFirst({
      where: {
        restaurantId,
        tableNumber,
        status: 'active'
      }
    });

    // 2. If no active session, create new one
    if (!session) {
      session = await prisma.session.create({
        data: {
          restaurantId,
          tableNumber,
          status: 'active'
        }
      });
      console.log(`✅ New session created: ${session.id} for Table ${tableNumber}`);
    } else {
      console.log(`♻️  Using existing session: ${session.id} for Table ${tableNumber}`);
    }

    // 3. Calculate order total
    const orderTotal = items.reduce((sum, item) =>
      sum + (item.price * item.quantity), 0
    );

    // 4. Create order linked to session
    const order = await prisma.order.create({
      data: {
        restaurantId,
        sessionId: session.id,  // Link to session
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

    // 5. Update session total
    await prisma.session.update({
      where: { id: session.id },
      data: {
        totalAmount: { increment: orderTotal }
      }
    });

    // Emit real-time event
    io.to(`restaurant:${restaurantId}`).emit('order:created', order);
    io.to(`restaurant:${restaurantId}`).emit('session:updated', {
      sessionId: session.id,
      tableNumber,
      totalAmount: session.totalAmount + orderTotal
    });

    res.status(201).json({ order, session });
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

// ===== SESSION MANAGEMENT ENDPOINTS =====

// Get active session for a table
app.get('/api/sessions/active', async (req, res) => {
  try {
    const { restaurantId, tableNumber } = req.query;

    if (!restaurantId || !tableNumber) {
      return res.status(400).json({ error: 'restaurantId and tableNumber are required' });
    }

    const session = await prisma.session.findFirst({
      where: {
        restaurantId,
        tableNumber: parseInt(tableNumber),
        status: 'active'
      },
      include: {
        orders: {
          include: {
            items: true
          },
          orderBy: {
            createdAt: 'asc'
          }
        }
      }
    });

    if (!session) {
      return res.json({ session: null, orders: [] });
    }

    res.json({ session, orders: session.orders });
  } catch (error) {
    console.error('Error fetching active session:', error);
    res.status(500).json({ error: 'Failed to fetch session' });
  }
});

// Close session (payment)
app.post('/api/sessions/:sessionId/close', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const { paymentMethod } = req.body;

    const session = await prisma.session.findUnique({
      where: { id: sessionId }
    });

    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }

    if (session.status === 'closed') {
      return res.status(400).json({ error: 'Session already closed' });
    }

    const closedSession = await prisma.session.update({
      where: { id: sessionId },
      data: {
        status: 'closed',
        closedAt: new Date(),
        paidAmount: session.totalAmount,
        paymentMethod: paymentMethod || 'cash'
      }
    });

    console.log(`💰 Session closed: ${sessionId} - Table ${session.tableNumber} - Total: $${session.totalAmount}`);

    // Emit real-time event
    io.to(`restaurant:${session.restaurantId}`).emit('session:closed', {
      sessionId,
      tableNumber: session.tableNumber
    });

    res.json(closedSession);
  } catch (error) {
    console.error('Error closing session:', error);
    res.status(500).json({ error: 'Failed to close session' });
  }
});

// Get session details
app.get('/api/sessions/:sessionId', async (req, res) => {
  try {
    const { sessionId } = req.params;

    const session = await prisma.session.findUnique({
      where: { id: sessionId },
      include: {
        orders: {
          include: {
            items: true
          }
        }
      }
    });

    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }

    res.json(session);
  } catch (error) {
    console.error('Error fetching session:', error);
    res.status(500).json({ error: 'Failed to fetch session' });
  }
});

// ===== ANALYTICS ENDPOINTS =====

// Get analytics data for restaurant
app.get('/api/restaurants/:slug/analytics', async (req, res) => {
  try {
    const { slug } = req.params;
    const { date } = req.query; // Format: YYYY-MM-DD

    const restaurant = await prisma.restaurant.findUnique({
      where: { slug }
    });

    if (!restaurant) {
      return res.status(404).json({ error: 'Restaurant not found' });
    }

    // Calculate date range (start and end of day)
    let startDate, endDate;
    if (date) {
      startDate = new Date(date);
      startDate.setHours(0, 0, 0, 0);
      endDate = new Date(date);
      endDate.setHours(23, 59, 59, 999);
    } else {
      // Default to today
      startDate = new Date();
      startDate.setHours(0, 0, 0, 0);
      endDate = new Date();
      endDate.setHours(23, 59, 59, 999);
    }

    // 1. Get all sessions for the period
    const allSessions = await prisma.session.findMany({
      where: {
        restaurantId: restaurant.id,
        startedAt: {
          gte: startDate,
          lte: endDate
        }
      }
    });

    const closedSessions = allSessions.filter(s => s.status === 'closed');
    const activeSessions = allSessions.filter(s => s.status === 'active');

    // 2. Calculate revenue metrics
    const totalRevenue = closedSessions.reduce((sum, s) => sum + s.totalAmount, 0);
    const avgBillPerSession = closedSessions.length > 0
      ? totalRevenue / closedSessions.length
      : 0;

    // 3. Get all orders for the period
    const orders = await prisma.order.findMany({
      where: {
        restaurantId: restaurant.id,
        createdAt: {
          gte: startDate,
          lte: endDate
        }
      },
      include: {
        items: true
      }
    });

    // 4. Calculate order statistics
    const ordersByStatus = {
      received: orders.filter(o => o.status === 'received').length,
      cooking: orders.filter(o => o.status === 'cooking').length,
      ready: orders.filter(o => o.status === 'ready').length,
      served: orders.filter(o => o.status === 'served').length
    };

    // 5. Calculate popular items
    const itemStats = {};
    orders.forEach(order => {
      order.items.forEach(item => {
        if (!itemStats[item.nameSnapshot]) {
          itemStats[item.nameSnapshot] = {
            name: item.nameSnapshot,
            quantity: 0,
            revenue: 0
          };
        }
        itemStats[item.nameSnapshot].quantity += item.quantity;
        itemStats[item.nameSnapshot].revenue += item.priceSnapshot * item.quantity;
      });
    });

    const popularItems = Object.values(itemStats)
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 5);

    // 6. Calculate session duration (for closed sessions)
    const sessionDurations = closedSessions
      .filter(s => s.closedAt)
      .map(s => (new Date(s.closedAt) - new Date(s.startedAt)) / 1000 / 60); // minutes

    const avgSessionDuration = sessionDurations.length > 0
      ? sessionDurations.reduce((sum, d) => sum + d, 0) / sessionDurations.length
      : 0;

    res.json({
      date: date || new Date().toISOString().split('T')[0],
      revenue: {
        total: totalRevenue,
        avgBillPerSession: avgBillPerSession,
        sessionsCount: closedSessions.length
      },
      sessions: {
        total: allSessions.length,
        active: activeSessions.length,
        closed: closedSessions.length,
        avgDuration: Math.round(avgSessionDuration) // minutes
      },
      orders: {
        total: orders.length,
        byStatus: ordersByStatus
      },
      popularItems
    });
  } catch (error) {
    console.error('Error fetching analytics:', error);
    res.status(500).json({ error: 'Failed to fetch analytics' });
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
