 require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const { Pool } = require('pg');
const http = require('http');
const { Server } = require('socket.io');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const instructionService = require('./services/instructionService');
const EscalationService = require('./services/escalationService');
const AuditLogService = require('./services/auditLogService');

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

// Initialize Escalation Service
let escalationService;
try {
  escalationService = new EscalationService(io, prisma);
  escalationService.startMonitoring();
  console.log('✅ Escalation service initialized');
} catch (error) {
  console.error('❌ Failed to initialize escalation service:', error);
}

// Initialize Audit Log Service
let auditLogService;
try {
  auditLogService = new AuditLogService(prisma);
  app.locals.auditLogService = auditLogService;
  console.log('✅ Audit log service initialized');
} catch (error) {
  console.error('❌ Failed to initialize audit log service:', error);
}

// Configure multer for logo uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    const uploadDir = path.join(__dirname, '../public/uploads/logos');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'logo-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 5 * 1024 * 1024 // 5MB limit
  },
  fileFilter: function (req, file, cb) {
    const allowedTypes = /jpeg|jpg|png|gif|webp/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);

    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Only image files are allowed (jpeg, jpg, png, gif, webp)'));
    }
  }
});

app.use(cors());
app.use(express.json());
// Serve uploaded files
app.use('/uploads', express.static(path.join(__dirname, '../public/uploads')));

// Add prisma and io to app.locals for route access
app.locals.prisma = prisma;
app.locals.io = io;
app.locals.auditLogService = null; // Will be set after initialization

// Import route modules
const subscriptionRoutes = require('./routes/subscriptions');
const cashPaymentRoutes = require('./routes/cashPayments');
const refundRoutes = require('./routes/refunds');
const themeRoutes = require('./routes/theme');

// Import subscription middleware and config
const { SUBSCRIPTION_PLANS, getPlan, getRestaurantPlan } = require('./config/subscriptionPlans');
const { checkMenuItemLimit, checkQRCodeLimit, checkEmployeeLimit } = require('./middleware/subscriptionLimits');

// Import RBAC middleware
const { requirePermission, requireEmployee, requireAdmin } = require('./middleware/rbac');

// Use routes
app.use('/api/subscriptions', subscriptionRoutes);
app.use('/api/cash-payments', cashPaymentRoutes);
app.use('/api/refunds', refundRoutes);
app.use('/api', themeRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Backend API is running' });
});

// Location detection endpoint (proxy to avoid ad-blocker issues)
app.get('/api/detect-location', async (req, res) => {
  try {
    // Try to get IP from request
    const clientIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress;

    // For localhost, use a public IP geolocation service
    const response = await fetch('https://ipapi.co/json/');

    if (!response.ok) {
      throw new Error('Geolocation API failed');
    }

    const data = await response.json();
    const countryCode = data.country_code;

    console.log('🌍 Location detected via backend:', countryCode, data.country_name);

    // Map country to currency and payment methods
    let locationInfo;

    if (countryCode === 'IN') {
      locationInfo = {
        country: 'IN',
        currency: 'INR',
        currencySymbol: '₹',
        paymentMethods: ['upi', 'card', 'cash']
      };
    } else if (countryCode === 'US' || countryCode === 'CA') {
      locationInfo = {
        country: countryCode,
        currency: 'USD',
        currencySymbol: '$',
        paymentMethods: ['apple-pay', 'card', 'cash']
      };
    } else {
      locationInfo = {
        country: countryCode,
        currency: 'USD',
        currencySymbol: '$',
        paymentMethods: ['card', 'cash']
      };
    }

    res.json(locationInfo);
  } catch (error) {
    console.error('Location detection error:', error);

    // Fallback to India
    res.json({
      country: 'IN',
      currency: 'INR',
      currencySymbol: '₹',
      paymentMethods: ['upi', 'card', 'cash']
    });
  }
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
    const { includeUnavailable } = req.query;

    // For admin panel, include all items. For menu page, only show available items
    const menuItemsFilter = includeUnavailable === 'true' ? {} : { isAvailable: true };

    const restaurant = await prisma.restaurant.findUnique({
      where: { slug },
      include: {
        categories: {
          include: {
            menuItems: {
              where: menuItemsFilter,
              orderBy: { name: 'asc' }
            }
          },
          orderBy: { sortOrder: 'asc' }
        },
        menuItems: {
          where: menuItemsFilter,
          include: {
            category: true,
            alternativeItem: {
              select: {
                id: true,
                name: true,
                price: true,
                emoji: true,
                isAvailable: true
              }
            }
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
          country: 'IN',
          currency: 'INR',
          kitchenPinHash,
          emoji: '🍽️',
          cuisine: 'International',
          rating: 4.5,
          deliveryTime: '30 mins',
          subscriptionStatus: 'pending'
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

// Employee login
app.post('/api/auth/employee-login', async (req, res) => {
  try {
    const { email, password } = req.body;

    // Validate required fields
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    // Find employee by email
    const employee = await prisma.employee.findFirst({
      where: { email },
      include: {
        restaurant: {
          select: {
            id: true,
            name: true,
            slug: true
          }
        }
      }
    });

    // Check if employee exists
    if (!employee) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    // Check if employee has a password set
    if (!employee.passwordHash) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    // Verify password
    const isValidPassword = await bcrypt.compare(password, employee.passwordHash);

    if (!isValidPassword) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    // Check if employee is active
    if (!employee.isActive) {
      return res.status(403).json({ error: 'Account has been deactivated' });
    }

    // Create session data (in a real app, you'd use proper session management)
    const sessionData = {
      employeeId: employee.id,
      restaurantId: employee.restaurantId,
      role: employee.role,
      permissions: employee.permissions
    };

    console.log(`✅ Employee logged in: ${employee.name} (${employee.role})`);

    // Return employee data and session info
    res.json({
      employee: {
        id: employee.id,
        name: employee.name,
        email: employee.email,
        role: employee.role,
        permissions: employee.permissions
      },
      restaurant: employee.restaurant,
      session: sessionData
    });
  } catch (error) {
    console.error('Error during employee login:', error);
    res.status(500).json({ error: 'Login failed' });
  }
});

// Employee logout
app.post('/api/auth/employee-logout', async (req, res) => {
  try {
    // Get employee ID from request (supports multiple auth methods)
    const employeeId = req.session?.employeeId || req.employee?.id || req.employeeId || req.body.employeeId;

    if (!employeeId) {
      return res.status(401).json({ 
        error: 'Authentication required',
        message: 'No active session found'
      });
    }

    // Fetch employee to log the logout action
    const employee = await prisma.employee.findUnique({
      where: { id: employeeId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true
      }
    });

    // Clear session if using express-session (for future compatibility)
    if (req.session) {
      req.session.destroy((err) => {
        if (err) {
          console.error('Error destroying session:', err);
        }
      });
    }

    // Log the logout action
    if (employee) {
      console.log(`✅ Employee logged out: ${employee.name} (${employee.role})`);
    } else {
      console.log(`✅ Employee logged out: ${employeeId}`);
    }

    // Return success response
    res.json({
      success: true,
      message: 'Logged out successfully'
    });
  } catch (error) {
    console.error('Error during employee logout:', error);
    res.status(500).json({ 
      error: 'Logout failed',
      message: 'An error occurred while logging out'
    });
  }
});

// Create order (with automatic session management)
app.post('/api/orders', async (req, res) => {
  try {
    const { restaurantId, tableNumber, customerName, items } = req.body;

    if (!restaurantId || !items || items.length === 0) {
      return res.status(400).json({ error: 'restaurantId and items are required' });
    }

    // Fetch restaurant to check mode
    const restaurant = await prisma.restaurant.findUnique({
      where: { id: restaurantId }
    });

    if (!restaurant) {
      return res.status(404).json({ error: 'Restaurant not found' });
    }

    // Validate identifier based on restaurant mode
    if (restaurant.mode === 'table') {
      if (!tableNumber) {
        return res.status(400).json({ 
          error: 'Table number is required in table service mode' 
        });
      }
    } else if (restaurant.mode === 'foodtruck') {
      if (!customerName) {
        return res.status(400).json({ 
          error: 'Customer name is required in food truck mode' 
        });
      }
    }

    // 1. Check for active session (use table number or customer name as identifier)
    const sessionIdentifier = restaurant.mode === 'table' 
      ? tableNumber 
      : parseInt(customerName?.charCodeAt(0) || 1); // Use first char code as pseudo-table number for food truck

    let session = await prisma.session.findFirst({
      where: {
        restaurantId,
        tableNumber: sessionIdentifier,
        status: 'active'
      }
    });

    // 2. If no active session, create new one
    if (!session) {
      session = await prisma.session.create({
        data: {
          restaurantId,
          tableNumber: sessionIdentifier,
          customerName: restaurant.mode === 'foodtruck' ? customerName : null,
          status: 'active'
        }
      });
      const identifier = restaurant.mode === 'table' ? `Table ${tableNumber}` : customerName;
      console.log(`✅ New session created: ${session.id} for ${identifier}`);
    } else {
      const identifier = restaurant.mode === 'table' ? `Table ${tableNumber}` : customerName;
      console.log(`♻️  Using existing session: ${session.id} for ${identifier}`);
    }

    // 3. Calculate order total
    const orderTotal = items.reduce((sum, item) =>
      sum + (item.price * item.quantity), 0
    );

    // 4. Create order linked to session
    const orderData = {
      restaurantId,
      sessionId: session.id,
      status: 'received',
      items: {
        create: items.map(item => {
          // Process chef instructions if provided
          const instructionData = item.chefInstructions 
            ? instructionService.processInstruction(item.chefInstructions)
            : { instruction: null, hasAllergyWarning: false };
          
          return {
            menuItemIdSnapshot: item.id,
            nameSnapshot: item.name,
            priceSnapshot: item.price,
            quantity: item.quantity,
            notes: item.notes || null,
            chefInstructions: instructionData.instruction,
            hasAllergyWarning: instructionData.hasAllergyWarning
          };
        })
      }
    };

    // Add appropriate identifier based on mode
    if (restaurant.mode === 'table') {
      orderData.tableNumberSnapshot = tableNumber;
    } else {
      orderData.customerNameSnapshot = customerName;
    }

    const order = await prisma.order.create({
      data: orderData,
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
      tableNumber: sessionIdentifier,
      customerName: restaurant.mode === 'foodtruck' ? customerName : null,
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

// Create order from staff (admin/kitchen) on behalf of customer
app.post('/api/orders/staff', async (req, res) => {
  try {
    const { restaurantId, tableNumber, customerName, items } = req.body;

    if (!restaurantId || !items || items.length === 0) {
      return res.status(400).json({ error: 'restaurantId and items are required' });
    }

    // Fetch restaurant to check mode
    const restaurant = await prisma.restaurant.findUnique({
      where: { id: restaurantId }
    });

    if (!restaurant) {
      return res.status(404).json({ error: 'Restaurant not found' });
    }

    // Validate identifier based on restaurant mode
    if (restaurant.mode === 'table') {
      if (!tableNumber) {
        return res.status(400).json({ 
          error: 'Table number is required in table service mode' 
        });
      }
    } else if (restaurant.mode === 'foodtruck') {
      if (!customerName) {
        return res.status(400).json({ 
          error: 'Customer name is required in food truck mode' 
        });
      }
    }

    // 1. Check for active session (use table number or customer name as identifier)
    const sessionIdentifier = restaurant.mode === 'table' 
      ? parseInt(tableNumber) 
      : parseInt(customerName?.charCodeAt(0) || 1); // Use first char code as pseudo-table number for food truck

    let session = await prisma.session.findFirst({
      where: {
        restaurantId,
        tableNumber: sessionIdentifier,
        status: 'active'
      }
    });

    // 2. If no active session, create new one
    if (!session) {
      session = await prisma.session.create({
        data: {
          restaurantId,
          tableNumber: sessionIdentifier,
          customerName: restaurant.mode === 'foodtruck' ? customerName : null,
          status: 'active'
        }
      });
      const identifier = restaurant.mode === 'table' ? `Table ${tableNumber}` : customerName;
      console.log(`✅ New session created by staff: ${session.id} for ${identifier}`);
    } else {
      const identifier = restaurant.mode === 'table' ? `Table ${tableNumber}` : customerName;
      console.log(`♻️  Using existing session for staff order: ${session.id} for ${identifier}`);
    }

    // 3. Calculate order total
    const orderTotal = items.reduce((sum, item) =>
      sum + (item.price * item.quantity), 0
    );

    // 4. Create order linked to session with placedByStaff flag
    const orderData = {
      restaurantId,
      sessionId: session.id,
      status: 'received',
      placedByStaff: true,
      items: {
        create: items.map(item => {
          // Process chef instructions if provided
          const instructionData = item.chefInstructions 
            ? instructionService.processInstruction(item.chefInstructions)
            : { instruction: null, hasAllergyWarning: false };
          
          return {
            menuItemIdSnapshot: item.id,
            nameSnapshot: item.name,
            priceSnapshot: item.price,
            quantity: item.quantity,
            notes: item.notes || null,
            chefInstructions: instructionData.instruction,
            hasAllergyWarning: instructionData.hasAllergyWarning
          };
        })
      }
    };

    // Add appropriate identifier based on mode
    if (restaurant.mode === 'table') {
      orderData.tableNumberSnapshot = parseInt(tableNumber);
    } else {
      orderData.customerNameSnapshot = customerName;
    }

    const order = await prisma.order.create({
      data: orderData,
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

    const identifier = restaurant.mode === 'table' ? `Table ${tableNumber}` : customerName;
    console.log(`📋 Staff order created: Order ${order.id} for ${identifier}`);

    // Emit real-time event
    io.to(`restaurant:${restaurantId}`).emit('order:created', order);
    io.to(`restaurant:${restaurantId}`).emit('session:updated', {
      sessionId: session.id,
      tableNumber: sessionIdentifier,
      customerName: restaurant.mode === 'foodtruck' ? customerName : null,
      totalAmount: session.totalAmount + orderTotal
    });

    res.status(201).json({ order, session });
  } catch (error) {
    console.error('Error creating staff order:', error);
    res.status(500).json({ error: 'Failed to create staff order' });
  }
});

// Update order status (for kitchen dashboard)
app.patch('/api/orders/:orderId/status', requirePermission('orders.edit'), async (req, res) => {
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
        items: true,
        session: {
          include: {
            restaurant: {
              select: {
                name: true
              }
            }
          }
        }
      }
    });

    // Send SMS when order is ready
    if (status === 'ready' && order.session && order.session.customerPhone) {
      notificationService.sendOrderReadySMS({
        customerPhone: order.session.customerPhone,
        restaurantName: order.session.restaurant.name,
        tableNumber: order.tableNumberSnapshot,
        orderNumber: orderId.substring(0, 8)
      }).catch(err => console.error('Error sending SMS:', err));
    }

    // Emit real-time event
    io.to(`restaurant:${order.restaurantId}`).emit('order:updated', order);

    res.json(order);
  } catch (error) {
    console.error('Error updating order status:', error);
    res.status(500).json({ error: 'Failed to update order status' });
  }
});

// Development bypass for order status updates (PATCH /api/orders/:orderId/status/dev)
app.patch('/api/orders/:orderId/status/dev', async (req, res) => {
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
        items: true,
        session: {
          include: {
            restaurant: {
              select: {
                name: true
              }
            }
          }
        }
      }
    });

    // Send SMS when order is ready
    if (status === 'ready' && order.session && order.session.customerPhone) {
      notificationService.sendOrderReadySMS({
        customerPhone: order.session.customerPhone,
        restaurantName: order.session.restaurant.name,
        tableNumber: order.tableNumberSnapshot,
        orderNumber: orderId.substring(0, 8)
      }).catch(err => console.error('Error sending SMS:', err));
    }

    // Emit real-time event
    io.to(`restaurant:${order.restaurantId}`).emit('order:updated', order);

    res.json(order);
  } catch (error) {
    console.error('Error updating order status (dev):', error);
    res.status(500).json({ error: 'Failed to update order status' });
  }
});

// Delete order (kitchen management)
app.delete('/api/orders/:orderId', requirePermission('orders.delete'), async (req, res) => {
  try {
    const { orderId } = req.params;

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { session: true }
    });

    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    // Calculate order total to adjust session
    const orderTotal = order.items ? 
      await prisma.orderItem.findMany({ where: { orderId } })
        .then(items => items.reduce((sum, item) => sum + (item.priceSnapshot * item.quantity), 0))
      : 0;

    // Delete order and update session total
    await prisma.$transaction(async (tx) => {
      // Delete order items first
      await tx.orderItem.deleteMany({
        where: { orderId }
      });

      // Delete order
      await tx.order.delete({
        where: { id: orderId }
      });

      // Update session total if session exists and is active
      if (order.sessionId && order.session?.status === 'active') {
        await tx.session.update({
          where: { id: order.sessionId },
          data: {
            totalAmount: { decrement: orderTotal }
          }
        });
      }
    });

    console.log(`🗑️ Order deleted: ${orderId} from Table ${order.tableNumberSnapshot}`);

    // Emit real-time event
    io.to(`restaurant:${order.restaurantId}`).emit('order:deleted', {
      orderId,
      tableNumber: order.tableNumberSnapshot
    });

    res.json({ success: true, message: 'Order deleted successfully' });
  } catch (error) {
    console.error('Error deleting order:', error);
    res.status(500).json({ error: 'Failed to delete order' });
  }
});

// Update order items (edit order)
app.patch('/api/orders/:orderId', requirePermission('orders.edit'), async (req, res) => {
  try {
    const { orderId } = req.params;
    const { items } = req.body;

    if (!items || items.length === 0) {
      return res.status(400).json({ error: 'Items are required' });
    }

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { 
        items: true,
        session: true 
      }
    });

    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    // Calculate old and new totals
    const oldTotal = order.items.reduce((sum, item) => 
      sum + (item.priceSnapshot * item.quantity), 0
    );
    const newTotal = items.reduce((sum, item) => 
      sum + (item.price * item.quantity), 0
    );
    const difference = newTotal - oldTotal;

    // Update order in transaction
    const updatedOrder = await prisma.$transaction(async (tx) => {
      // Delete existing order items
      await tx.orderItem.deleteMany({
        where: { orderId }
      });

      // Create new order items
      const updated = await tx.order.update({
        where: { id: orderId },
        data: {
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

      // Update session total if session exists and is active
      if (order.sessionId && order.session?.status === 'active') {
        await tx.session.update({
          where: { id: order.sessionId },
          data: {
            totalAmount: { increment: difference }
          }
        });
      }

      return updated;
    });

    console.log(`✏️ Order updated: ${orderId} - Table ${order.tableNumberSnapshot}`);

    // Emit real-time event
    io.to(`restaurant:${order.restaurantId}`).emit('order:updated', updatedOrder);

    res.json(updatedOrder);
  } catch (error) {
    console.error('Error updating order:', error);
    res.status(500).json({ error: 'Failed to update order' });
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
      where: { id: sessionId },
      include: { restaurant: true }
    });

    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }

    if (session.status === 'closed') {
      return res.status(400).json({ error: 'Session already closed' });
    }

    // Check if billing is enabled for this restaurant
    if (session.restaurant && !session.restaurant.billingEnabled) {
      return res.status(403).json({ 
        error: 'Billing is currently disabled for this restaurant. Please pay at the counter.' 
      });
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

// Get payment history for restaurant
app.get('/api/restaurants/:slug/payments', async (req, res) => {
  try {
    const { slug } = req.params;

    const restaurant = await prisma.restaurant.findUnique({
      where: { slug }
    });

    if (!restaurant) {
      return res.status(404).json({ error: 'Restaurant not found' });
    }

    // Get all closed sessions (completed payments)
    const sessions = await prisma.session.findMany({
      where: {
        restaurantId: restaurant.id,
        status: 'closed'
      },
      orderBy: {
        closedAt: 'desc'
      }
    });

    res.json(sessions);
  } catch (error) {
    console.error('Error fetching payments:', error);
    res.status(500).json({ error: 'Failed to fetch payments' });
  }
});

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

// Update restaurant settings (mode and billing)
app.patch('/api/restaurants/:slug/settings', async (req, res) => {
  try {
    const { slug } = req.params;
    const { mode, billingEnabled, paymentBeforeOrder } = req.body;

    // Validate mode if provided
    if (mode !== undefined && !['table', 'foodtruck'].includes(mode)) {
      return res.status(400).json({ 
        error: 'Invalid mode. Must be "table" or "foodtruck"' 
      });
    }

    // Validate billingEnabled if provided
    if (billingEnabled !== undefined && typeof billingEnabled !== 'boolean') {
      return res.status(400).json({ 
        error: 'billingEnabled must be a boolean' 
      });
    }

    // Validate paymentBeforeOrder if provided
    if (paymentBeforeOrder !== undefined && typeof paymentBeforeOrder !== 'boolean') {
      return res.status(400).json({ 
        error: 'paymentBeforeOrder must be a boolean' 
      });
    }

    // Build update object with only provided fields
    const updateData = {};
    if (mode !== undefined) updateData.mode = mode;
    if (billingEnabled !== undefined) updateData.billingEnabled = billingEnabled;
    if (paymentBeforeOrder !== undefined) updateData.paymentBeforeOrder = paymentBeforeOrder;

    // Check if at least one field is provided
    if (Object.keys(updateData).length === 0) {
      return res.status(400).json({ 
        error: 'At least one field must be provided' 
      });
    }

    const restaurant = await prisma.restaurant.update({
      where: { slug },
      data: updateData
    });

    console.log(`⚙️ Restaurant settings updated for ${restaurant.name}:`, updateData);

    res.json(restaurant);
  } catch (error) {
    console.error('Error updating restaurant settings:', error);
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Restaurant not found' });
    }
    res.status(500).json({ error: 'Failed to update restaurant settings' });
  }
});

// Create menu item (with subscription limit check)
app.post('/api/restaurants/:slug/menu-items', requirePermission('menu.edit'), checkMenuItemLimit, async (req, res) => {
  try {
    const { slug } = req.params;
    const { categoryId, name, description, price, imageUrl, emoji, isVegetarian, isVegan, isGlutenFree, spiceLevel } = req.body;

    // Restaurant is already fetched by middleware
    const restaurant = req.restaurant;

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

    console.log(`✅ Menu item created: ${menuItem.name} (${req.plan.name})`);

    res.status(201).json(menuItem);
  } catch (error) {
    console.error('Error creating menu item:', error);
    res.status(500).json({ error: 'Failed to create menu item' });
  }
});

// Update menu item
app.patch('/api/menu-items/:itemId', requirePermission('menu.edit'), async (req, res) => {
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
app.delete('/api/menu-items/:itemId', requirePermission('menu.edit'), async (req, res) => {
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

// Upload restaurant logo
app.post('/api/restaurants/:slug/upload-logo', upload.single('logo'), async (req, res) => {
  try {
    const { slug } = req.params;

    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    // Generate URL for the uploaded file
    const logoUrl = `/uploads/logos/${req.file.filename}`;

    // Update restaurant with new logo URL
    const restaurant = await prisma.restaurant.update({
      where: { slug },
      data: { logoUrl }
    });

    console.log(`✅ Logo uploaded for ${restaurant.name}: ${logoUrl}`);

    res.json({
      success: true,
      logoUrl,
      message: 'Logo uploaded successfully'
    });
  } catch (error) {
    console.error('Error uploading logo:', error);
    // Delete uploaded file if database update fails
    if (req.file) {
      fs.unlinkSync(req.file.path);
    }
    res.status(500).json({ error: 'Failed to upload logo' });
  }
});

// Delete restaurant logo
app.delete('/api/restaurants/:slug/logo', async (req, res) => {
  try {
    const { slug } = req.params;

    const restaurant = await prisma.restaurant.findUnique({
      where: { slug }
    });

    if (!restaurant) {
      return res.status(404).json({ error: 'Restaurant not found' });
    }

    // Delete old logo file if exists
    if (restaurant.logoUrl) {
      const oldLogoPath = path.join(__dirname, '../public', restaurant.logoUrl);
      if (fs.existsSync(oldLogoPath)) {
        fs.unlinkSync(oldLogoPath);
      }
    }

    // Update restaurant to remove logo URL
    await prisma.restaurant.update({
      where: { slug },
      data: { logoUrl: null }
    });

    res.json({
      success: true,
      message: 'Logo deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting logo:', error);
    res.status(500).json({ error: 'Failed to delete logo' });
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

// Bulk create tables (with subscription limit check)
app.post('/api/restaurants/:slug/tables/bulk', checkQRCodeLimit, async (req, res) => {
  try {
    const { slug } = req.params;
    const { count } = req.body;

    if (!count || count < 1 || count > 100) {
      return res.status(400).json({ error: 'Count must be between 1 and 100' });
    }

    // Restaurant is already fetched by middleware
    const restaurant = req.restaurant;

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

    console.log(`✅ ${count} tables created for ${restaurant.name} (${req.plan.name})`);

    res.status(201).json(tables);
  } catch (error) {
    console.error('Error creating tables:', error);
    res.status(500).json({ error: 'Failed to create tables' });
  }
});

// Add a single table (with subscription limit check)
app.post('/api/restaurants/:slug/tables', checkQRCodeLimit, async (req, res) => {
  try {
    const { slug } = req.params;

    // Restaurant is already fetched by middleware
    const restaurant = req.restaurant;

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

    console.log(`✅ Table ${nextNumber} created for ${restaurant.name} (${req.plan.name})`);

    res.status(201).json(table);
  } catch (error) {
    console.error('Error creating table:', error);
    res.status(500).json({ error: 'Failed to create table' });
  }
});

// ===== PAYMENT API ENDPOINTS =====

const paymentService = require('./services/paymentService');
const notificationService = require('./services/notificationService');

// Create payment intent for order
app.post('/api/payments/create-intent', async (req, res) => {
  try {
    const { amount, currency, sessionId, restaurantId } = req.body;

    if (!amount || !sessionId) {
      return res.status(400).json({ error: 'Amount and sessionId are required' });
    }

    // Check if billing is enabled for this restaurant
    if (restaurantId) {
      const restaurant = await prisma.restaurant.findUnique({
        where: { id: restaurantId }
      });

      if (restaurant && !restaurant.billingEnabled) {
        return res.status(403).json({ 
          error: 'Billing is currently disabled for this restaurant. Please pay at the counter.' 
        });
      }
    }

    const paymentIntent = await paymentService.createPaymentIntent(
      amount,
      currency || 'usd',
      {
        sessionId,
        restaurantId,
        type: 'order_payment'
      }
    );

    res.json(paymentIntent);
  } catch (error) {
    console.error('Error creating payment intent:', error);
    res.status(500).json({ error: 'Failed to create payment intent' });
  }
});

// Verify payment
app.post('/api/payments/verify', async (req, res) => {
  try {
    const { paymentId, provider } = req.body;

    if (!paymentId) {
      return res.status(400).json({ error: 'Payment ID is required' });
    }

    const verification = await paymentService.verifyPayment(paymentId, provider);

    res.json(verification);
  } catch (error) {
    console.error('Error verifying payment:', error);
    res.status(500).json({ error: 'Failed to verify payment' });
  }
});

// Stripe webhook handler
app.post('/api/webhooks/stripe', express.raw({ type: 'application/json' }), async (req, res) => {
  const sig = req.headers['stripe-signature'];
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!paymentService.stripe || !webhookSecret) {
    return res.status(400).json({ error: 'Stripe not configured' });
  }

  try {
    const event = paymentService.stripe.webhooks.constructEvent(
      req.body,
      sig,
      webhookSecret
    );

    console.log('Stripe webhook event:', event.type);

    switch (event.type) {
      case 'payment_intent.succeeded':
        const paymentIntent = event.data.object;
        console.log('✅ Payment succeeded:', paymentIntent.id);

        // Update session status if metadata contains sessionId
        if (paymentIntent.metadata.sessionId) {
          await prisma.session.update({
            where: { id: paymentIntent.metadata.sessionId },
            data: {
              status: 'closed',
              closedAt: new Date(),
              paidAmount: paymentIntent.amount / 100,
              paymentMethod: 'card'
            }
          });
        }
        break;

      case 'payment_intent.payment_failed':
        const failedPayment = event.data.object;
        console.log('❌ Payment failed:', failedPayment.id);
        break;

      case 'customer.subscription.created':
      case 'customer.subscription.updated':
        const subscription = event.data.object;
        console.log('📋 Subscription updated:', subscription.id);
        break;

      case 'customer.subscription.deleted':
        const deletedSub = event.data.object;
        console.log('🗑️ Subscription cancelled:', deletedSub.id);
        break;

      default:
        console.log('Unhandled event type:', event.type);
    }

    res.json({ received: true });
  } catch (error) {
    console.error('Stripe webhook error:', error);
    res.status(400).json({ error: 'Webhook error' });
  }
});

// Razorpay webhook handler
app.post('/api/webhooks/razorpay', async (req, res) => {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  const crypto = require('crypto');

  if (!paymentService.razorpay || !webhookSecret) {
    return res.status(400).json({ error: 'Razorpay not configured' });
  }

  try {
    const signature = req.headers['x-razorpay-signature'];
    const body = JSON.stringify(req.body);

    // Verify webhook signature
    const expectedSignature = crypto
      .createHmac('sha256', webhookSecret)
      .update(body)
      .digest('hex');

    if (signature !== expectedSignature) {
      return res.status(400).json({ error: 'Invalid signature' });
    }

    const event = req.body.event;
    console.log('Razorpay webhook event:', event);

    switch (event) {
      case 'payment.captured':
        const payment = req.body.payload.payment.entity;
        console.log('✅ Payment captured:', payment.id);

        // Update session if notes contain sessionId
        if (payment.notes && payment.notes.sessionId) {
          await prisma.session.update({
            where: { id: payment.notes.sessionId },
            data: {
              status: 'closed',
              closedAt: new Date(),
              paidAmount: payment.amount / 100,
              paymentMethod: 'upi'
            }
          });
        }
        break;

      case 'payment.failed':
        const failedPayment = req.body.payload.payment.entity;
        console.log('❌ Payment failed:', failedPayment.id);
        break;

      case 'subscription.activated':
      case 'subscription.charged':
        const subscription = req.body.payload.subscription.entity;
        console.log('📋 Subscription updated:', subscription.id);
        break;

      case 'subscription.cancelled':
        const cancelledSub = req.body.payload.subscription.entity;
        console.log('🗑️ Subscription cancelled:', cancelledSub.id);
        break;

      default:
        console.log('Unhandled event type:', event);
    }

    res.json({ status: 'ok' });
  } catch (error) {
    console.error('Razorpay webhook error:', error);
    res.status(400).json({ error: 'Webhook error' });
  }
});

// Create customer (for subscriptions)
app.post('/api/payments/create-customer', async (req, res) => {
  try {
    const { email, name, restaurantId } = req.body;

    if (!email || !name) {
      return res.status(400).json({ error: 'Email and name are required' });
    }

    const customer = await paymentService.createCustomer(email, name, {
      restaurantId
    });

    res.json(customer);
  } catch (error) {
    console.error('Error creating customer:', error);
    res.status(500).json({ error: 'Failed to create customer' });
  }
});

// Create subscription
app.post('/api/payments/create-subscription', async (req, res) => {
  try {
    const { customerId, priceId, restaurantId } = req.body;

    if (!customerId || !priceId) {
      return res.status(400).json({ error: 'Customer ID and price ID are required' });
    }

    const subscription = await paymentService.createSubscription(
      customerId,
      priceId,
      { restaurantId }
    );

    res.json(subscription);
  } catch (error) {
    console.error('Error creating subscription:', error);
    res.status(500).json({ error: 'Failed to create subscription' });
  }
});

// Cancel subscription
app.post('/api/payments/cancel-subscription', async (req, res) => {
  try {
    const { subscriptionId } = req.body;

    if (!subscriptionId) {
      return res.status(400).json({ error: 'Subscription ID is required' });
    }

    const result = await paymentService.cancelSubscription(subscriptionId);

    res.json(result);
  } catch (error) {
    console.error('Error cancelling subscription:', error);
    res.status(500).json({ error: 'Failed to cancel subscription' });
  }
});

// Refund payment
app.post('/api/payments/refund', async (req, res) => {
  try {
    const { paymentId, amount } = req.body;

    if (!paymentId) {
      return res.status(400).json({ error: 'Payment ID is required' });
    }

    const refund = await paymentService.refundPayment(paymentId, amount);

    res.json(refund);
  } catch (error) {
    console.error('Error processing refund:', error);
    res.status(500).json({ error: 'Failed to process refund' });
  }
});

// Cancel order and refund if paid
// DEPRECATED: Use /api/refunds/order/:orderId instead
// This endpoint is kept for backward compatibility
app.post('/api/orders/:orderId/cancel', async (req, res) => {
  try {
    const { orderId } = req.params;
    const { reason } = req.body;

    // Redirect to new refund endpoint if order is paid
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { session: true }
    });

    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    // If session is closed (paid), use the new refund system
    if (order.session && order.session.status === 'closed') {
      return res.status(400).json({ 
        error: 'Please use /api/refunds/order/:orderId for paid orders',
        message: 'This order has been paid and requires proper refund processing'
      });
    }

    // For unpaid orders, just delete them
    await prisma.order.delete({
      where: { id: orderId }
    });

    // Emit real-time event
    io.to(`restaurant:${order.restaurantId}`).emit('order:cancelled', {
      orderId,
      reason: reason || 'Cancelled by admin'
    });

    res.json({ success: true, message: 'Order cancelled successfully' });
  } catch (error) {
    console.error('Error cancelling order:', error);
    res.status(500).json({ error: 'Failed to cancel order' });
  }
});

// Mark menu item as unavailable from kitchen
app.post('/api/menu-items/:itemId/mark-unavailable', requirePermission('menu.edit'), async (req, res) => {
  try {
    const { itemId } = req.params;

    const menuItem = await prisma.menuItem.update({
      where: { id: itemId },
      data: { isAvailable: false }
    });

    // Emit real-time event
    io.to(`restaurant:${menuItem.restaurantId}`).emit('menu-item:unavailable', {
      itemId,
      name: menuItem.name
    });

    res.json({ success: true, menuItem });
  } catch (error) {
    console.error('Error marking item unavailable:', error);
    res.status(500).json({ error: 'Failed to mark item unavailable' });
  }
});

// Admin create order for specific table
app.post('/api/restaurants/:slug/admin-order', async (req, res) => {
  try {
    const { slug } = req.params;
    const { tableNumber, items } = req.body;

    const restaurant = await prisma.restaurant.findUnique({
      where: { slug }
    });

    if (!restaurant) {
      return res.status(404).json({ error: 'Restaurant not found' });
    }

    // Check for active session at this table
    let session = await prisma.session.findFirst({
      where: {
        restaurantId: restaurant.id,
        tableNumber,
        status: 'active'
      }
    });

    // If no active session, create new one
    if (!session) {
      session = await prisma.session.create({
        data: {
          restaurantId: restaurant.id,
          tableNumber,
          status: 'active'
        }
      });
    }

    // Calculate order total
    const orderTotal = items.reduce((sum, item) =>
      sum + (item.price * item.quantity), 0
    );

    // Create order
    const order = await prisma.order.create({
      data: {
        restaurantId: restaurant.id,
        sessionId: session.id,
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

    // Update session total
    await prisma.session.update({
      where: { id: session.id },
      data: {
        totalAmount: { increment: orderTotal }
      }
    });

    // Emit real-time event
    io.to(`restaurant:${restaurant.id}`).emit('order:created', order);

    res.status(201).json({ order, session });
  } catch (error) {
    console.error('Error creating admin order:', error);
    res.status(500).json({ error: 'Failed to create order' });
  }
});

// ===== SUBSCRIPTION ENDPOINTS =====

// Get all subscription plans
app.get('/api/subscription-plans', (req, res) => {
  res.json(Object.values(SUBSCRIPTION_PLANS));
});

// Get restaurant's current plan and usage
app.get('/api/restaurants/:slug/subscription', async (req, res) => {
  try {
    const { slug } = req.params;
    
    const restaurant = await prisma.restaurant.findUnique({
      where: { slug },
      include: {
        _count: {
          select: {
            menuItems: true,
            tables: true,
            members: true
          }
        }
      }
    });
    
    if (!restaurant) {
      return res.status(404).json({ error: 'Restaurant not found' });
    }
    
    const plan = await getRestaurantPlan(restaurant);
    
    res.json({
      plan,
      usage: {
        menuItems: restaurant._count.menuItems,
        qrCodes: restaurant._count.tables,
        employees: restaurant._count.members - 1 // Exclude owner
      },
      subscription: {
        status: restaurant.subscriptionStatus,
        planId: restaurant.subscriptionPlan,
        startedAt: restaurant.subscriptionStartedAt,
        expiresAt: restaurant.subscriptionExpiresAt
      }
    });
  } catch (error) {
    console.error('Error fetching subscription:', error);
    res.status(500).json({ error: 'Failed to fetch subscription' });
  }
});

// Upgrade/Change subscription plan
app.post('/api/restaurants/:slug/subscription/upgrade', async (req, res) => {
  try {
    const { slug } = req.params;
    const { planId } = req.body;
    
    const plan = getPlan(planId);
    if (!plan) {
      return res.status(400).json({ error: 'Invalid plan ID' });
    }
    
    const restaurant = await prisma.restaurant.findUnique({
      where: { slug }
    });
    
    if (!restaurant) {
      return res.status(404).json({ error: 'Restaurant not found' });
    }
    
    // For free plan, just update
    if (planId === 'free') {
      const updated = await prisma.restaurant.update({
        where: { slug },
        data: {
          subscriptionPlan: 'free',
          subscriptionStatus: 'active',
          subscriptionStartedAt: new Date(),
          subscriptionExpiresAt: null
        }
      });
      
      return res.json({
        success: true,
        restaurant: updated,
        plan
      });
    }
    
    // For paid plans, create payment intent
    // This would integrate with Razorpay/Stripe
    // For now, we'll just update the plan (demo mode)
    const expiryDate = new Date();
    expiryDate.setMonth(expiryDate.getMonth() + 1);
    
    const updated = await prisma.restaurant.update({
      where: { slug },
      data: {
        subscriptionPlan: planId,
        subscriptionStatus: 'active',
        subscriptionStartedAt: new Date(),
        subscriptionExpiresAt: expiryDate
      }
    });
    
    res.json({
      success: true,
      restaurant: updated,
      plan,
      message: 'Subscription upgraded successfully'
    });
  } catch (error) {
    console.error('Error upgrading subscription:', error);
    res.status(500).json({ error: 'Failed to upgrade subscription' });
  }
});

// ===== WAITER CALL ENDPOINTS =====

// ===== EMPLOYEE MANAGEMENT ENDPOINTS =====

// Helper function: Get permissions for a role
// This centralizes the role-to-permissions mapping for consistency
function getPermissionsForRole(role) {
  const rolePermissions = {
    KITCHEN_STAFF: ['orders.view', 'orders.edit', 'menu.view'],
    WAITER: ['orders.view', 'tables.view', 'waiter-calls.view', 'waiter-calls.acknowledge'],
    MANAGER: [
      'orders.view', 'orders.edit', 'orders.delete',
      'menu.view', 'menu.edit',
      'analytics.view',
      'tables.view',
      'waiter-calls.view', 'waiter-calls.acknowledge'
    ],
    ADMIN: [
      'orders.view', 'orders.edit', 'orders.delete',
      'menu.view', 'menu.edit', 'menu.delete',
      'analytics.view',
      'employees.manage',
      'settings.edit',
      'theme.edit',
      'tables.view',
      'waiter-calls.view', 'waiter-calls.acknowledge'
    ]
  };

  return rolePermissions[role] || [];
}

// Helper function: Validate role
function isValidRole(role) {
  const validRoles = ['KITCHEN_STAFF', 'WAITER', 'MANAGER', 'ADMIN'];
  return validRoles.includes(role);
}

// Create employee (POST /api/restaurants/:slug/employees)
app.post('/api/restaurants/:slug/employees', requirePermission('employees.manage'), async (req, res) => {
  try {
    const { slug } = req.params;
    const { name, email, phone, role, password } = req.body;

    // Validate required fields
    if (!name || !email || !role) {
      return res.status(400).json({ error: 'Required fields: name, email, role' });
    }

    // Validate role
    if (!isValidRole(role)) {
      return res.status(400).json({ 
        error: 'Invalid role. Must be KITCHEN_STAFF, WAITER, MANAGER, or ADMIN' 
      });
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ error: 'Invalid email format' });
    }

    // Find restaurant
    const restaurant = await prisma.restaurant.findUnique({
      where: { slug }
    });

    if (!restaurant) {
      return res.status(404).json({ error: 'Restaurant not found' });
    }

    // Check if email already exists for this restaurant
    const existingEmployee = await prisma.employee.findUnique({
      where: {
        restaurantId_email: {
          restaurantId: restaurant.id,
          email
        }
      }
    });

    if (existingEmployee) {
      return res.status(400).json({ error: 'Email already exists' });
    }

    // Get permissions for the role
    const permissions = getPermissionsForRole(role);

    // Hash password if provided
    let passwordHash = null;
    if (password) {
      passwordHash = await bcrypt.hash(password, 10);
    }

    // Create employee
    const employee = await prisma.employee.create({
      data: {
        restaurantId: restaurant.id,
        name,
        email,
        phone: phone || null,
        role,
        permissions,
        passwordHash,
        isActive: true
      }
    });

    console.log(`✅ Employee created: ${employee.name} (${employee.role}) with ${permissions.length} permissions`);

    // Don't return passwordHash in response
    const { passwordHash: _, ...employeeWithoutPassword } = employee;
    res.status(201).json(employeeWithoutPassword);
  } catch (error) {
    console.error('Error creating employee:', error);
    res.status(500).json({ error: 'Failed to create employee' });
  }
});

// Get all employees for a restaurant (GET /api/restaurants/:slug/employees)
app.get('/api/restaurants/:slug/employees', requirePermission('employees.manage'), async (req, res) => {
  try {
    const { slug } = req.params;
    
    const restaurant = await prisma.restaurant.findUnique({
      where: { slug }
    });
    
    if (!restaurant) {
      return res.status(404).json({ error: 'Restaurant not found' });
    }

    // Get all employees for this restaurant
    const employees = await prisma.employee.findMany({
      where: {
        restaurantId: restaurant.id
      },
      orderBy: {
        createdAt: 'desc'
      }
    });
    
    res.json(employees);
  } catch (error) {
    console.error('Error fetching employees:', error);
    res.status(500).json({ error: 'Failed to fetch employees' });
  }
});

// Development bypass for admin access (GET /api/restaurants/:slug/employees/dev)
app.get('/api/restaurants/:slug/employees/dev', async (req, res) => {
  try {
    const { slug } = req.params;
    
    const restaurant = await prisma.restaurant.findUnique({
      where: { slug }
    });
    
    if (!restaurant) {
      return res.status(404).json({ error: 'Restaurant not found' });
    }

    // Get all employees for this restaurant
    const employees = await prisma.employee.findMany({
      where: {
        restaurantId: restaurant.id
      }
    });
    
    res.json(employees);
  } catch (error) {
    console.error('Error fetching employees:', error);
    res.status(500).json({ error: 'Failed to fetch employees' });
  }
});

// Get single employee by ID (GET /api/employees/:employeeId)
app.get('/api/employees/:employeeId', requireEmployee(), async (req, res) => {
  try {
    const { employeeId } = req.params;

    const employee = await prisma.employee.findUnique({
      where: { id: employeeId },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true
          }
        },
        restaurant: {
          select: {
            id: true,
            name: true,
            slug: true
          }
        }
      }
    });

    if (!employee) {
      return res.status(404).json({ error: 'Employee not found' });
    }

    res.json(employee);
  } catch (error) {
    console.error('Error fetching employee:', error);
    res.status(500).json({ error: 'Failed to fetch employee' });
  }
});

// Update employee (PATCH /api/employees/:employeeId)
app.patch('/api/employees/:employeeId', requirePermission('employees.manage'), async (req, res) => {
  try {
    const { employeeId } = req.params;
    const { name, email, phone, role, password } = req.body;

    // Find existing employee
    const existingEmployee = await prisma.employee.findUnique({
      where: { id: employeeId }
    });

    if (!existingEmployee) {
      return res.status(404).json({ error: 'Employee not found' });
    }

    // Build update data
    const updateData = {};
    
    if (name !== undefined) updateData.name = name;
    if (phone !== undefined) updateData.phone = phone;
    
    // Validate and update email if provided
    if (email !== undefined && email !== existingEmployee.email) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        return res.status(400).json({ error: 'Invalid email format' });
      }

      // Check if new email already exists for this restaurant
      const emailExists = await prisma.employee.findUnique({
        where: {
          restaurantId_email: {
            restaurantId: existingEmployee.restaurantId,
            email
          }
        }
      });

      if (emailExists) {
        return res.status(400).json({ error: 'Email already exists' });
      }

      updateData.email = email;
    }

    // Validate and update role if provided
    if (role !== undefined && role !== existingEmployee.role) {
      if (!isValidRole(role)) {
        return res.status(400).json({ 
          error: 'Invalid role. Must be KITCHEN_STAFF, WAITER, MANAGER, or ADMIN' 
        });
      }

      // Update role and permissions - permissions are automatically propagated
      updateData.role = role;
      updateData.permissions = getPermissionsForRole(role);
      
      console.log(`🔄 Role change detected: ${existingEmployee.role} → ${role}, updating permissions`);
    }

    // Hash and update password if provided
    if (password !== undefined) {
      updateData.passwordHash = await bcrypt.hash(password, 10);
      console.log(`🔐 Password updated for employee: ${existingEmployee.name}`);
    }

    // Update employee
    const employee = await prisma.employee.update({
      where: { id: employeeId },
      data: updateData
    });

    console.log(`✏️ Employee updated: ${employee.name} (${employee.role}) - ${Object.keys(updateData).join(', ')} changed`);

    // Don't return passwordHash in response
    const { passwordHash: _, ...employeeWithoutPassword } = employee;
    res.json(employeeWithoutPassword);
  } catch (error) {
    console.error('Error updating employee:', error);
    res.status(500).json({ error: 'Failed to update employee' });
  }
});

// Delete employee (DELETE /api/employees/:employeeId)
app.delete('/api/employees/:employeeId', requirePermission('employees.manage'), async (req, res) => {
  try {
    const { employeeId } = req.params;

    const employee = await prisma.employee.findUnique({
      where: { id: employeeId }
    });

    if (!employee) {
      return res.status(404).json({ error: 'Employee not found' });
    }

    // Delete employee
    await prisma.employee.delete({
      where: { id: employeeId }
    });

    console.log(`🗑️ Employee deleted: ${employee.name}`);

    res.json({ success: true, message: 'Employee deleted successfully' });
  } catch (error) {
    console.error('Error deleting employee:', error);
    res.status(500).json({ error: 'Failed to delete employee' });
  }
});

// Deactivate employee (POST /api/employees/:employeeId/deactivate)
app.post('/api/employees/:employeeId/deactivate', requirePermission('employees.manage'), async (req, res) => {
  try {
    const { employeeId } = req.params;

    const employee = await prisma.employee.findUnique({
      where: { id: employeeId }
    });

    if (!employee) {
      return res.status(404).json({ error: 'Employee not found' });
    }

    if (!employee.isActive) {
      return res.status(400).json({ error: 'Employee is already deactivated' });
    }

    // Deactivate employee
    const updatedEmployee = await prisma.employee.update({
      where: { id: employeeId },
      data: {
        isActive: false,
        deactivatedAt: new Date()
      }
    });

    console.log(`🚫 Employee deactivated: ${updatedEmployee.name}`);

    res.json(updatedEmployee);
  } catch (error) {
    console.error('Error deactivating employee:', error);
    res.status(500).json({ error: 'Failed to deactivate employee' });
  }
});

// Activate employee (POST /api/employees/:employeeId/activate)
app.post('/api/employees/:employeeId/activate', requirePermission('employees.manage'), async (req, res) => {
  try {
    const { employeeId } = req.params;

    const employee = await prisma.employee.findUnique({
      where: { id: employeeId }
    });

    if (!employee) {
      return res.status(404).json({ error: 'Employee not found' });
    }

    if (employee.isActive) {
      return res.status(400).json({ error: 'Employee is already active' });
    }

    // Activate employee
    const updatedEmployee = await prisma.employee.update({
      where: { id: employeeId },
      data: {
        isActive: true,
        deactivatedAt: null
      }
    });

    console.log(`✅ Employee activated: ${updatedEmployee.name}`);

    res.json(updatedEmployee);
  } catch (error) {
    console.error('Error activating employee:', error);
    res.status(500).json({ error: 'Failed to activate employee' });
  }
});

// ===== ROLE PERMISSION MANAGEMENT ENDPOINTS =====

// Get all roles (GET /api/roles)
// Returns list of all available roles with their descriptions
// Note: This endpoint doesn't require authentication as it returns static role information
app.get('/api/roles', async (req, res) => {
  try {
    const roles = [
      {
        role: 'KITCHEN_STAFF',
        name: 'Kitchen Staff',
        description: 'Employees responsible for food preparation',
        permissions: getPermissionsForRole('KITCHEN_STAFF')
      },
      {
        role: 'WAITER',
        name: 'Waiter',
        description: 'Employees responsible for table service',
        permissions: getPermissionsForRole('WAITER')
      },
      {
        role: 'MANAGER',
        name: 'Manager',
        description: 'Employees with elevated permissions for operational oversight',
        permissions: getPermissionsForRole('MANAGER')
      },
      {
        role: 'ADMIN',
        name: 'Admin',
        description: 'Full administrative privileges to manage the restaurant system',
        permissions: getPermissionsForRole('ADMIN')
      }
    ];

    res.json(roles);
  } catch (error) {
    console.error('Error fetching roles:', error);
    res.status(500).json({ error: 'Failed to fetch roles' });
  }
});

// Get role permissions (GET /api/roles/:role/permissions)
// Returns the permissions for a specific role
// Note: This endpoint doesn't require authentication as it returns static role information
app.get('/api/roles/:role/permissions', async (req, res) => {
  try {
    const { role } = req.params;

    // Validate role
    if (!isValidRole(role)) {
      return res.status(400).json({ 
        error: 'Invalid role. Must be KITCHEN_STAFF, WAITER, MANAGER, or ADMIN' 
      });
    }

    const permissions = getPermissionsForRole(role);

    res.json({
      role,
      permissions,
      count: permissions.length
    });
  } catch (error) {
    console.error('Error fetching role permissions:', error);
    res.status(500).json({ error: 'Failed to fetch role permissions' });
  }
});

// Update role permissions (PATCH /api/roles/:role/permissions)
// Updates the permissions for a specific role and propagates to all employees with that role
// Requirement 2.7: Permission propagation
app.patch('/api/roles/:role/permissions', requireAdmin(), async (req, res) => {
  try {
    const { role } = req.params;
    const { permissions } = req.body;

    // Validate role
    if (!isValidRole(role)) {
      return res.status(400).json({ 
        error: 'Invalid role. Must be KITCHEN_STAFF, WAITER, MANAGER, or ADMIN' 
      });
    }

    // Validate permissions array
    if (!Array.isArray(permissions)) {
      return res.status(400).json({ 
        error: 'Permissions must be an array' 
      });
    }

    // Validate each permission string
    const validPermissionPattern = /^[a-z-]+\.[a-z-]+$/;
    for (const permission of permissions) {
      if (typeof permission !== 'string' || !validPermissionPattern.test(permission)) {
        return res.status(400).json({ 
          error: `Invalid permission format: ${permission}. Must be in format "resource.action"` 
        });
      }
    }

    // Get the employee making the change for audit logging
    const adminEmployee = req.employee;

    // Update all employees with this role
    const updatedEmployees = await prisma.employee.updateMany({
      where: { 
        role,
        isActive: true
      },
      data: {
        permissions
      }
    });

    console.log(`🔄 Role permissions updated: ${role} - ${permissions.length} permissions applied to ${updatedEmployees.count} employees`);

    // Create audit log entry
    if (adminEmployee && adminEmployee.restaurant) {
      await prisma.auditLog.create({
        data: {
          restaurantId: adminEmployee.restaurantId,
          employeeId: adminEmployee.id,
          action: 'role.permissions.updated',
          resourceType: 'RolePermission',
          resourceId: role,
          changes: {
            role,
            newPermissions: permissions,
            affectedEmployees: updatedEmployees.count
          }
        }
      });
    }

    res.json({
      role,
      permissions,
      updatedEmployees: updatedEmployees.count,
      message: `Successfully updated permissions for ${role} role`
    });
  } catch (error) {
    console.error('Error updating role permissions:', error);
    res.status(500).json({ error: 'Failed to update role permissions' });
  }
});

// ===== AUDIT LOG ENDPOINTS =====

// Get audit logs for a restaurant (GET /api/restaurants/:slug/audit-logs)
app.get('/api/restaurants/:slug/audit-logs', requirePermission('employees.manage'), async (req, res) => {
  try {
    const { slug } = req.params;
    const { 
      action, 
      resourceType, 
      employeeId,
      startDate,
      endDate,
      limit = 100,
      offset = 0
    } = req.query;

    const restaurant = await prisma.restaurant.findUnique({
      where: { slug }
    });

    if (!restaurant) {
      return res.status(404).json({ error: 'Restaurant not found' });
    }

    // Use audit log service if available
    if (auditLogService) {
      const filters = {
        action,
        resourceType,
        employeeId,
        startDate: startDate ? new Date(startDate) : undefined,
        endDate: endDate ? new Date(endDate) : undefined,
        limit: parseInt(limit),
        offset: parseInt(offset)
      };

      const result = await auditLogService.getAuditLogs(restaurant.id, filters);
      return res.json(result);
    }

    // Fallback to direct query
    const whereClause = {
      restaurantId: restaurant.id
    };

    if (action) {
      whereClause.action = action;
    }

    if (resourceType) {
      whereClause.resourceType = resourceType;
    }

    if (employeeId) {
      whereClause.employeeId = employeeId;
    }

    if (startDate || endDate) {
      whereClause.createdAt = {};
      if (startDate) {
        whereClause.createdAt.gte = new Date(startDate);
      }
      if (endDate) {
        whereClause.createdAt.lte = new Date(endDate);
      }
    }

    const auditLogs = await prisma.auditLog.findMany({
      where: whereClause,
      include: {
        employee: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      },
      take: parseInt(limit),
      skip: parseInt(offset)
    });

    res.json({ logs: auditLogs, total: auditLogs.length, limit: parseInt(limit), offset: parseInt(offset) });
  } catch (error) {
    console.error('Error fetching audit logs:', error);
    res.status(500).json({ error: 'Failed to fetch audit logs' });
  }
});

// Add employee (with subscription limit check)
app.post('/api/restaurants/employees', checkEmployeeLimit, async (req, res) => {
  try {
    const { restaurantId, email, name, role } = req.body;
    
    if (!email || !name) {
      return res.status(400).json({ error: 'Email and name are required' });
    }
    
    // Check if user exists
    let user = await prisma.user.findUnique({
      where: { email }
    });
    
    // If user doesn't exist, create them with a temporary password
    if (!user) {
      const tempPassword = Math.random().toString(36).slice(-8);
      const passwordHash = await bcrypt.hash(tempPassword, 10);
      
      user = await prisma.user.create({
        data: {
          email,
          name,
          passwordHash
        }
      });
      
      console.log(`👤 New user created: ${email} (temp password: ${tempPassword})`);
    }
    
    // Check if user is already a member
    const existingMember = await prisma.restaurantMember.findUnique({
      where: {
        restaurantId_userId: {
          restaurantId,
          userId: user.id
        }
      }
    });
    
    if (existingMember) {
      return res.status(400).json({ error: 'User is already a member of this restaurant' });
    }
    
    // Add user as restaurant member
    const member = await prisma.restaurantMember.create({
      data: {
        restaurantId,
        userId: user.id,
        role: role || 'STAFF'
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            createdAt: true
          }
        }
      }
    });
    
    console.log(`✅ Employee added: ${user.name} as ${member.role}`);
    
    res.status(201).json(member);
  } catch (error) {
    console.error('Error adding employee:', error);
    res.status(500).json({ error: 'Failed to add employee' });
  }
});

// Development bypass for employee creation (POST /api/restaurants/employees/dev)
app.post('/api/restaurants/employees/dev', async (req, res) => {
  try {
    const { restaurantId, email, name, role } = req.body;
    
    if (!email || !name) {
      return res.status(400).json({ error: 'Email and name are required' });
    }
    
    // Check if user exists
    let user = await prisma.user.findUnique({
      where: { email }
    });
    
    // If user doesn't exist, create them with a temporary password
    if (!user) {
      const tempPassword = Math.random().toString(36).slice(-8);
      const passwordHash = await bcrypt.hash(tempPassword, 10);
      
      user = await prisma.user.create({
        data: {
          email,
          name,
          passwordHash
        }
      });
      
      console.log(`👤 New user created: ${email} (temp password: ${tempPassword})`);
    }
    
    // Check if user is already a member
    const existingMember = await prisma.restaurantMember.findUnique({
      where: {
        restaurantId_userId: {
          restaurantId,
          userId: user.id
        }
      }
    });
    
    if (existingMember) {
      return res.status(400).json({ error: 'User is already a member of this restaurant' });
    }
    
    // Add user as restaurant member
    const member = await prisma.restaurantMember.create({
      data: {
        restaurantId,
        userId: user.id,
        role: role || 'STAFF'
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true
          }
        }
      }
    });
    
    console.log(`✅ Employee added (dev): ${user.name} as ${member.role}`);
    
    res.status(201).json(member);
  } catch (error) {
    console.error('Error adding employee (dev):', error);
    res.status(500).json({ error: 'Failed to add employee' });
  }
});

// Update employee role
app.patch('/api/restaurants/employees/:memberId', async (req, res) => {
  try {
    const { memberId } = req.params;
    const { role } = req.body;
    
    if (!role) {
      return res.status(400).json({ error: 'Role is required' });
    }
    
    const validRoles = ['OWNER', 'MANAGER', 'STAFF', 'KITCHEN'];
    if (!validRoles.includes(role)) {
      return res.status(400).json({ error: 'Invalid role' });
    }
    
    const member = await prisma.restaurantMember.update({
      where: { id: memberId },
      data: { role },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true
          }
        }
      }
    });
    
    console.log(`✏️ Employee role updated: ${member.user.name} -> ${role}`);
    
    res.json(member);
  } catch (error) {
    console.error('Error updating employee:', error);
    res.status(500).json({ error: 'Failed to update employee' });
  }
});

// Remove employee
app.delete('/api/restaurants/employees/:memberId', async (req, res) => {
  try {
    const { memberId } = req.params;
    
    const member = await prisma.restaurantMember.findUnique({
      where: { id: memberId },
      include: {
        user: true
      }
    });
    
    if (!member) {
      return res.status(404).json({ error: 'Employee not found' });
    }
    
    // Prevent removing the owner
    if (member.role === 'OWNER') {
      return res.status(403).json({ error: 'Cannot remove the owner' });
    }
    
    await prisma.restaurantMember.delete({
      where: { id: memberId }
    });
    
    console.log(`🗑️ Employee removed: ${member.user.name}`);
    
    res.json({ success: true, message: 'Employee removed successfully' });
  } catch (error) {
    console.error('Error removing employee:', error);
    res.status(500).json({ error: 'Failed to remove employee' });
  }
});

// ===== WAITER CALL ENDPOINTS =====

// Request waiter
app.post('/api/waiter-calls/request', async (req, res) => {
  try {
    const { restaurantId, tableNumber, customerName, reason } = req.body;

    if (!restaurantId) {
      return res.status(400).json({ error: 'restaurantId is required' });
    }

    const waiterCall = await prisma.waiterCall.create({
      data: {
        restaurantId,
        tableNumber: tableNumber || null,
        customerName: customerName || null,
        reason: reason || null,
        status: 'pending'
      }
    });

    // Emit real-time notification to restaurant staff
    io.to(`restaurant:${restaurantId}`).emit('waiter:called', {
      id: waiterCall.id,
      tableNumber,
      customerName,
      reason,
      createdAt: waiterCall.createdAt
    });

    // Update badge count
    if (escalationService) {
      escalationService.emitBadgeCount(restaurantId);
    }

    console.log(`🔔 Waiter called for ${customerName || `Table ${tableNumber}`}`);

    res.status(201).json(waiterCall);
  } catch (error) {
    console.error('Error creating waiter call:', error);
    res.status(500).json({ error: 'Failed to request waiter' });
  }
});

// Get pending waiter calls for restaurant
app.get('/api/waiter-calls/:restaurantId/pending', async (req, res) => {
  try {
    const { restaurantId } = req.params;

    const calls = await prisma.waiterCall.findMany({
      where: {
        restaurantId,
        status: 'pending'
      },
      orderBy: {
        createdAt: 'asc' // Chronological order - oldest first
      }
    });

    res.json(calls);
  } catch (error) {
    console.error('Error fetching waiter calls:', error);
    res.status(500).json({ error: 'Failed to fetch waiter calls' });
  }
});

// Acknowledge waiter call
app.post('/api/waiter-calls/:callId/acknowledge', async (req, res) => {
  try {
    const { callId } = req.params;
    const { waiterId, waiterName } = req.body;

    // Use transaction to prevent concurrent acknowledgments
    const call = await prisma.$transaction(async (tx) => {
      // Check if call is still pending
      const existingCall = await tx.waiterCall.findUnique({
        where: { id: callId }
      });

      if (!existingCall) {
        throw new Error('Waiter call not found');
      }

      if (existingCall.status !== 'pending') {
        throw new Error('Waiter call has already been acknowledged');
      }

      // Update the call
      return await tx.waiterCall.update({
        where: { id: callId },
        data: {
          status: 'acknowledged',
          acknowledgedAt: new Date(),
          resolvedBy: waiterId || waiterName || 'staff'
        }
      });
    });

    // Emit update to all clients
    io.to(`restaurant:${call.restaurantId}`).emit('waiter:acknowledged', {
      id: call.id,
      status: 'acknowledged',
      acknowledgedBy: call.resolvedBy
    });

    // Emit customer confirmation
    io.to(`restaurant:${call.restaurantId}`).emit('waiter:customer-confirmed', {
      id: call.id,
      tableNumber: call.tableNumber,
      message: 'Waiter is on the way'
    });

    // Update badge count
    if (escalationService) {
      escalationService.emitBadgeCount(call.restaurantId);
    }

    res.json(call);
  } catch (error) {
    console.error('Error acknowledging waiter call:', error);
    
    if (error.message === 'Waiter call not found') {
      return res.status(404).json({ error: 'Waiter call not found' });
    }
    
    if (error.message === 'Waiter call has already been acknowledged') {
      return res.status(409).json({ error: 'Request was already acknowledged by another waiter' });
    }
    
    res.status(500).json({ error: 'Failed to acknowledge call' });
  }
});

// Resolve waiter call
app.post('/api/waiter-calls/:callId/resolve', async (req, res) => {
  try {
    const { callId } = req.params;
    const { resolvedBy } = req.body;

    const call = await prisma.waiterCall.update({
      where: { id: callId },
      data: {
        status: 'resolved',
        resolvedAt: new Date(),
        resolvedBy: resolvedBy || 'staff'
      }
    });

    // Emit update to all clients
    io.to(`restaurant:${call.restaurantId}`).emit('waiter:resolved', {
      id: call.id,
      status: 'resolved'
    });

    // Update badge count
    if (escalationService) {
      escalationService.emitBadgeCount(call.restaurantId);
    }

    res.json(call);
  } catch (error) {
    console.error('Error resolving waiter call:', error);
    res.status(500).json({ error: 'Failed to resolve call' });
  }
});

// Get badge count for pending waiter calls
app.get('/api/waiter-calls/:restaurantId/badge-count', async (req, res) => {
  try {
    const { restaurantId } = req.params;

    const count = escalationService 
      ? await escalationService.getBadgeCount(restaurantId)
      : await prisma.waiterCall.count({
          where: {
            restaurantId,
            status: 'pending'
          }
        });

    res.json({ count });
  } catch (error) {
    console.error('Error getting badge count:', error);
    res.status(500).json({ error: 'Failed to get badge count' });
  }
});

// Socket.io
io.on('connection', (socket) => {
  console.log('✅ Client connected:', socket.id);

  socket.on('join:restaurant', (restaurantId) => {
    socket.join(`restaurant:${restaurantId}`);
    console.log(`Socket ${socket.id} joined restaurant:${restaurantId}`);
  });

  // Listen for payment completion from menu page
  socket.on('payment:completed', (data) => {
    const { restaurantId, sessionId, tableNumber } = data;
    console.log(`💰 Payment completed for session ${sessionId}, table ${tableNumber}`);

    // Broadcast to kitchen to remove orders
    io.to(`restaurant:${restaurantId}`).emit('payment:completed', {
      sessionId,
      tableNumber
    });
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
