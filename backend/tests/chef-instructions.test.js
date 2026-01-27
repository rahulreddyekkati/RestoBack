const request = require('supertest');
const express = require('express');
const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const { Pool } = require('pg');
const instructionService = require('../services/instructionService');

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

describe('Chef Instructions Service', () => {
  describe('validateLength', () => {
    test('should accept instructions under 200 characters', () => {
      const instruction = 'No onions please';
      expect(instructionService.validateLength(instruction)).toBe(true);
    });

    test('should accept instructions exactly 200 characters', () => {
      const instruction = 'a'.repeat(200);
      expect(instructionService.validateLength(instruction)).toBe(true);
    });

    test('should reject instructions over 200 characters', () => {
      const instruction = 'a'.repeat(201);
      expect(instructionService.validateLength(instruction)).toBe(false);
    });

    test('should accept null or undefined instructions', () => {
      expect(instructionService.validateLength(null)).toBe(true);
      expect(instructionService.validateLength(undefined)).toBe(true);
    });

    test('should accept empty string', () => {
      expect(instructionService.validateLength('')).toBe(true);
    });
  });

  describe('detectAllergies', () => {
    test('should detect nut allergy keywords', () => {
      expect(instructionService.detectAllergies('No peanuts please')).toBe(true);
      expect(instructionService.detectAllergies('I have a nut allergy')).toBe(true);
      expect(instructionService.detectAllergies('No almonds')).toBe(true);
      expect(instructionService.detectAllergies('Allergic to cashews')).toBe(true);
      expect(instructionService.detectAllergies('No walnuts')).toBe(true);
    });

    test('should detect dairy allergy keywords', () => {
      expect(instructionService.detectAllergies('No dairy please')).toBe(true);
      expect(instructionService.detectAllergies('Lactose intolerant')).toBe(true);
      expect(instructionService.detectAllergies('No milk')).toBe(true);
      expect(instructionService.detectAllergies('No cheese')).toBe(true);
    });

    test('should detect gluten allergy keywords', () => {
      expect(instructionService.detectAllergies('Gluten free please')).toBe(true);
      expect(instructionService.detectAllergies('No wheat')).toBe(true);
      expect(instructionService.detectAllergies('I have celiac disease')).toBe(true);
    });

    test('should detect shellfish allergy keywords', () => {
      expect(instructionService.detectAllergies('No shellfish')).toBe(true);
      expect(instructionService.detectAllergies('Allergic to shrimp')).toBe(true);
      expect(instructionService.detectAllergies('No crab')).toBe(true);
      expect(instructionService.detectAllergies('No lobster')).toBe(true);
    });

    test('should detect soy allergy keywords', () => {
      expect(instructionService.detectAllergies('No soy sauce')).toBe(true);
      expect(instructionService.detectAllergies('Soya allergy')).toBe(true);
    });

    test('should detect egg allergy keywords', () => {
      expect(instructionService.detectAllergies('No eggs please')).toBe(true);
      expect(instructionService.detectAllergies('Egg allergy')).toBe(true);
    });

    test('should detect generic allergy keywords', () => {
      expect(instructionService.detectAllergies('I have an allergy')).toBe(true);
      expect(instructionService.detectAllergies('Allergic to something')).toBe(true);
    });

    test('should be case insensitive', () => {
      expect(instructionService.detectAllergies('NO PEANUTS')).toBe(true);
      expect(instructionService.detectAllergies('Gluten Free')).toBe(true);
      expect(instructionService.detectAllergies('DAIRY ALLERGY')).toBe(true);
    });

    test('should not detect allergies in normal instructions', () => {
      expect(instructionService.detectAllergies('Extra spicy please')).toBe(false);
      expect(instructionService.detectAllergies('Well done')).toBe(false);
      expect(instructionService.detectAllergies('No onions')).toBe(false);
    });

    test('should return false for null or undefined', () => {
      expect(instructionService.detectAllergies(null)).toBe(false);
      expect(instructionService.detectAllergies(undefined)).toBe(false);
    });
  });

  describe('sanitize', () => {
    test('should trim whitespace', () => {
      expect(instructionService.sanitize('  No onions  ')).toBe('No onions');
    });

    test('should collapse multiple spaces', () => {
      expect(instructionService.sanitize('No    onions    please')).toBe('No onions please');
    });

    test('should truncate to 200 characters', () => {
      const longText = 'a'.repeat(250);
      const result = instructionService.sanitize(longText);
      expect(result.length).toBe(200);
    });

    test('should return null for empty string', () => {
      expect(instructionService.sanitize('')).toBe(null);
    });

    test('should return null for whitespace-only string', () => {
      expect(instructionService.sanitize('   ')).toBe(null);
    });

    test('should return null for null or undefined', () => {
      expect(instructionService.sanitize(null)).toBe(null);
      expect(instructionService.sanitize(undefined)).toBe(null);
    });

    test('should handle mixed whitespace characters', () => {
      expect(instructionService.sanitize('No\tonions\nplease')).toBe('No onions please');
    });
  });

  describe('processInstruction', () => {
    test('should process normal instruction without allergy', () => {
      const result = instructionService.processInstruction('Extra spicy please');
      expect(result.instruction).toBe('Extra spicy please');
      expect(result.hasAllergyWarning).toBe(false);
    });

    test('should process instruction with allergy warning', () => {
      const result = instructionService.processInstruction('No peanuts - allergy');
      expect(result.instruction).toBe('No peanuts - allergy');
      expect(result.hasAllergyWarning).toBe(true);
    });

    test('should sanitize and detect allergy', () => {
      const result = instructionService.processInstruction('  No   dairy   please  ');
      expect(result.instruction).toBe('No dairy please');
      expect(result.hasAllergyWarning).toBe(true);
    });

    test('should handle null instruction', () => {
      const result = instructionService.processInstruction(null);
      expect(result.instruction).toBe(null);
      expect(result.hasAllergyWarning).toBe(false);
    });

    test('should truncate long instructions', () => {
      const longText = 'a'.repeat(250);
      const result = instructionService.processInstruction(longText);
      expect(result.instruction.length).toBe(200);
    });
  });
});

describe.skip('Chef Instructions API Integration', () => {
  let testRestaurant;
  let testMenuItem;
  let app;

  beforeAll(async () => {
    // Create test app
    app = express();
    app.use(express.json());

    // Mock Socket.IO
    const mockIo = {
      to: () => ({
        emit: jest.fn()
      })
    };

    // Import instructionService
    const instructionService = require('../services/instructionService');

    // Create order endpoint with chef instructions support
    app.post('/api/orders', async (req, res) => {
      try {
        const { restaurantId, tableNumber, items } = req.body;

        if (!restaurantId || !items || items.length === 0) {
          return res.status(400).json({ error: 'restaurantId and items are required' });
        }

        const restaurant = await prisma.restaurant.findUnique({
          where: { id: restaurantId }
        });

        if (!restaurant) {
          return res.status(404).json({ error: 'Restaurant not found' });
        }

        // Create session
        const session = await prisma.session.create({
          data: {
            restaurantId,
            tableNumber: tableNumber || 1,
            status: 'active'
          }
        });

        const orderTotal = items.reduce((sum, item) =>
          sum + (item.price * item.quantity), 0
        );

        const orderData = {
          restaurantId,
          sessionId: session.id,
          status: 'received',
          tableNumberSnapshot: tableNumber || 1,
          items: {
            create: items.map(item => {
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

        const order = await prisma.order.create({
          data: orderData,
          include: {
            items: true
          }
        });

        res.status(201).json({ order, session });
      } catch (error) {
        console.error('Error creating order:', error);
        res.status(500).json({ error: 'Failed to create order' });
      }
    });

    // Create test restaurant
    testRestaurant = await prisma.restaurant.create({
      data: {
        name: 'Chef Instructions Test Restaurant',
        slug: 'chef-instructions-test',
        country: 'IN',
        currency: 'INR',
        emoji: '🍽️',
        cuisine: 'Test',
        subscriptionStatus: 'active',
        mode: 'table'
      }
    });

    // Create test menu item
    testMenuItem = await prisma.menuItem.create({
      data: {
        restaurantId: testRestaurant.id,
        name: 'Test Pasta',
        description: 'Delicious pasta',
        price: 12.99,
        category: 'Main',
        isAvailable: true
      }
    });
  });

  afterAll(async () => {
    // Clean up test data
    await prisma.orderItem.deleteMany({
      where: {
        order: {
          restaurantId: testRestaurant.id
        }
      }
    });
    await prisma.order.deleteMany({
      where: { restaurantId: testRestaurant.id }
    });
    await prisma.session.deleteMany({
      where: { restaurantId: testRestaurant.id }
    });
    await prisma.menuItem.deleteMany({
      where: { restaurantId: testRestaurant.id }
    });
    await prisma.restaurant.delete({
      where: { id: testRestaurant.id }
    });
    await prisma.$disconnect();
    await pool.end();
  });

  test('should create order without chef instructions', async () => {
    const response = await request(app)
      .post('/api/orders')
      .send({
        restaurantId: testRestaurant.id,
        tableNumber: 1,
        items: [
          {
            id: testMenuItem.id,
            name: testMenuItem.name,
            price: testMenuItem.price,
            quantity: 1
          }
        ]
      });

    expect(response.status).toBe(201);
    expect(response.body.order).toBeDefined();
    expect(response.body.order.items).toHaveLength(1);
    expect(response.body.order.items[0].chefInstructions).toBe(null);
    expect(response.body.order.items[0].hasAllergyWarning).toBe(false);
  });

  test('should create order with chef instructions (no allergy)', async () => {
    const response = await request(app)
      .post('/api/orders')
      .send({
        restaurantId: testRestaurant.id,
        tableNumber: 2,
        items: [
          {
            id: testMenuItem.id,
            name: testMenuItem.name,
            price: testMenuItem.price,
            quantity: 1,
            chefInstructions: 'Extra spicy please'
          }
        ]
      });

    expect(response.status).toBe(201);
    expect(response.body.order).toBeDefined();
    expect(response.body.order.items).toHaveLength(1);
    expect(response.body.order.items[0].chefInstructions).toBe('Extra spicy please');
    expect(response.body.order.items[0].hasAllergyWarning).toBe(false);
  });

  test('should create order with chef instructions containing allergy warning', async () => {
    const response = await request(app)
      .post('/api/orders')
      .send({
        restaurantId: testRestaurant.id,
        tableNumber: 3,
        items: [
          {
            id: testMenuItem.id,
            name: testMenuItem.name,
            price: testMenuItem.price,
            quantity: 1,
            chefInstructions: 'No peanuts - severe allergy'
          }
        ]
      });

    expect(response.status).toBe(201);
    expect(response.body.order).toBeDefined();
    expect(response.body.order.items).toHaveLength(1);
    expect(response.body.order.items[0].chefInstructions).toBe('No peanuts - severe allergy');
    expect(response.body.order.items[0].hasAllergyWarning).toBe(true);
  });

  test('should sanitize chef instructions with excessive whitespace', async () => {
    const response = await request(app)
      .post('/api/orders')
      .send({
        restaurantId: testRestaurant.id,
        tableNumber: 4,
        items: [
          {
            id: testMenuItem.id,
            name: testMenuItem.name,
            price: testMenuItem.price,
            quantity: 1,
            chefInstructions: '  Extra   spicy   please  '
          }
        ]
      });

    expect(response.status).toBe(201);
    expect(response.body.order.items[0].chefInstructions).toBe('Extra spicy please');
  });

  test('should truncate chef instructions over 200 characters', async () => {
    const longInstruction = 'a'.repeat(250);
    const response = await request(app)
      .post('/api/orders')
      .send({
        restaurantId: testRestaurant.id,
        tableNumber: 5,
        items: [
          {
            id: testMenuItem.id,
            name: testMenuItem.name,
            price: testMenuItem.price,
            quantity: 1,
            chefInstructions: longInstruction
          }
        ]
      });

    expect(response.status).toBe(201);
    expect(response.body.order.items[0].chefInstructions.length).toBe(200);
  });

  test('should handle multiple items with different instructions', async () => {
    const response = await request(app)
      .post('/api/orders')
      .send({
        restaurantId: testRestaurant.id,
        tableNumber: 6,
        items: [
          {
            id: testMenuItem.id,
            name: testMenuItem.name,
            price: testMenuItem.price,
            quantity: 1,
            chefInstructions: 'Extra spicy'
          },
          {
            id: testMenuItem.id,
            name: testMenuItem.name,
            price: testMenuItem.price,
            quantity: 1,
            chefInstructions: 'No dairy - lactose intolerant'
          },
          {
            id: testMenuItem.id,
            name: testMenuItem.name,
            price: testMenuItem.price,
            quantity: 1
            // No instructions
          }
        ]
      });

    expect(response.status).toBe(201);
    expect(response.body.order.items).toHaveLength(3);
    expect(response.body.order.items[0].chefInstructions).toBe('Extra spicy');
    expect(response.body.order.items[0].hasAllergyWarning).toBe(false);
    expect(response.body.order.items[1].chefInstructions).toBe('No dairy - lactose intolerant');
    expect(response.body.order.items[1].hasAllergyWarning).toBe(true);
    expect(response.body.order.items[2].chefInstructions).toBe(null);
    expect(response.body.order.items[2].hasAllergyWarning).toBe(false);
  });

  test('should detect multiple allergy keywords', async () => {
    const response = await request(app)
      .post('/api/orders')
      .send({
        restaurantId: testRestaurant.id,
        tableNumber: 7,
        items: [
          {
            id: testMenuItem.id,
            name: testMenuItem.name,
            price: testMenuItem.price,
            quantity: 1,
            chefInstructions: 'No nuts, dairy, or gluten please'
          }
        ]
      });

    expect(response.status).toBe(201);
    expect(response.body.order.items[0].hasAllergyWarning).toBe(true);
  });
});
