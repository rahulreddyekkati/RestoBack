/**
 * Employee CRUD Endpoints Tests
 * 
 * Tests for Task 2.1: Create employee CRUD endpoints
 * Validates Requirements: 1.1, 1.3, 1.4, 1.5
 */

const request = require('supertest');
const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const { Pool } = require('pg');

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

const BASE_URL = 'http://localhost:5001';

describe('Employee CRUD Endpoints', () => {
  let testRestaurant;
  let testEmployee;

  beforeAll(async () => {
    // Create a test restaurant
    testRestaurant = await prisma.restaurant.create({
      data: {
        name: 'Test Restaurant for Employees',
        slug: 'test-restaurant-employees-' + Date.now(),
        country: 'IN',
        currency: 'INR',
        emoji: '🍽️',
        cuisine: 'Test',
        rating: 4.5,
        deliveryTime: '30 mins',
        subscriptionStatus: 'active'
      }
    });
  });

  afterAll(async () => {
    // Clean up test data
    if (testEmployee) {
      await prisma.employee.deleteMany({
        where: { restaurantId: testRestaurant.id }
      });
    }
    await prisma.restaurant.delete({
      where: { id: testRestaurant.id }
    });
    await prisma.$disconnect();
    await pool.end();
  });

  describe('POST /api/restaurants/:slug/employees', () => {
    it('should create a new employee with valid data', async () => {
      const response = await request(BASE_URL)
        .post(`/api/restaurants/${testRestaurant.slug}/employees`)
        .send({
          name: 'John Doe',
          email: 'john.doe@test.com',
          phone: '+1234567890',
          role: 'WAITER'
        })
        .expect(201);

      expect(response.body).toHaveProperty('id');
      expect(response.body.name).toBe('John Doe');
      expect(response.body.email).toBe('john.doe@test.com');
      expect(response.body.role).toBe('WAITER');
      expect(response.body.isActive).toBe(true);
      expect(response.body.permissions).toContain('orders.view');

      testEmployee = response.body;
    });

    it('should reject employee creation with missing required fields', async () => {
      const response = await request(BASE_URL)
        .post(`/api/restaurants/${testRestaurant.slug}/employees`)
        .send({
          name: 'Jane Doe'
          // Missing email and role
        })
        .expect(400);

      expect(response.body.error).toContain('Required fields');
    });

    it('should reject employee creation with invalid role', async () => {
      const response = await request(BASE_URL)
        .post(`/api/restaurants/${testRestaurant.slug}/employees`)
        .send({
          name: 'Jane Doe',
          email: 'jane.doe@test.com',
          role: 'INVALID_ROLE'
        })
        .expect(400);

      expect(response.body.error).toContain('Invalid role');
    });

    it('should reject employee creation with invalid email format', async () => {
      const response = await request(BASE_URL)
        .post(`/api/restaurants/${testRestaurant.slug}/employees`)
        .send({
          name: 'Jane Doe',
          email: 'invalid-email',
          role: 'WAITER'
        })
        .expect(400);

      expect(response.body.error).toContain('Invalid email format');
    });

    it('should reject duplicate email for same restaurant', async () => {
      const response = await request(BASE_URL)
        .post(`/api/restaurants/${testRestaurant.slug}/employees`)
        .send({
          name: 'Another John',
          email: 'john.doe@test.com', // Same email as first employee
          role: 'KITCHEN_STAFF'
        })
        .expect(400);

      expect(response.body.error).toContain('Email already exists');
    });
  });

  describe('GET /api/restaurants/:slug/employees', () => {
    it('should return all employees for a restaurant', async () => {
      const response = await request(BASE_URL)
        .get(`/api/restaurants/${testRestaurant.slug}/employees`)
        .expect(200);

      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBeGreaterThan(0);
      expect(response.body[0]).toHaveProperty('id');
      expect(response.body[0]).toHaveProperty('name');
      expect(response.body[0]).toHaveProperty('email');
      expect(response.body[0]).toHaveProperty('role');
    });

    it('should return 404 for non-existent restaurant', async () => {
      const response = await request(BASE_URL)
        .get('/api/restaurants/non-existent-slug/employees')
        .expect(404);

      expect(response.body.error).toContain('Restaurant not found');
    });
  });

  describe('PATCH /api/employees/:employeeId', () => {
    it('should update employee name', async () => {
      const response = await request(BASE_URL)
        .patch(`/api/employees/${testEmployee.id}`)
        .send({
          name: 'John Updated'
        })
        .expect(200);

      expect(response.body.name).toBe('John Updated');
      expect(response.body.email).toBe(testEmployee.email); // Email unchanged
    });

    it('should update employee role and permissions', async () => {
      const response = await request(BASE_URL)
        .patch(`/api/employees/${testEmployee.id}`)
        .send({
          role: 'MANAGER'
        })
        .expect(200);

      expect(response.body.role).toBe('MANAGER');
      expect(response.body.permissions).toContain('analytics.view');
      expect(response.body.permissions.length).toBeGreaterThan(3);
    });

    it('should reject invalid role update', async () => {
      const response = await request(BASE_URL)
        .patch(`/api/employees/${testEmployee.id}`)
        .send({
          role: 'INVALID_ROLE'
        })
        .expect(400);

      expect(response.body.error).toContain('Invalid role');
    });

    it('should return 404 for non-existent employee', async () => {
      const response = await request(BASE_URL)
        .patch('/api/employees/non-existent-id')
        .send({
          name: 'Test'
        })
        .expect(404);

      expect(response.body.error).toContain('Employee not found');
    });
  });

  describe('POST /api/employees/:employeeId/deactivate', () => {
    it('should deactivate an active employee', async () => {
      const response = await request(BASE_URL)
        .post(`/api/employees/${testEmployee.id}/deactivate`)
        .expect(200);

      expect(response.body.isActive).toBe(false);
      expect(response.body.deactivatedAt).toBeTruthy();
    });

    it('should reject deactivating already deactivated employee', async () => {
      const response = await request(BASE_URL)
        .post(`/api/employees/${testEmployee.id}/deactivate`)
        .expect(400);

      expect(response.body.error).toContain('already deactivated');
    });

    it('should return 404 for non-existent employee', async () => {
      const response = await request(BASE_URL)
        .post('/api/employees/non-existent-id/deactivate')
        .expect(404);

      expect(response.body.error).toContain('Employee not found');
    });
  });

  describe('POST /api/employees/:employeeId/activate', () => {
    it('should activate a deactivated employee', async () => {
      const response = await request(BASE_URL)
        .post(`/api/employees/${testEmployee.id}/activate`)
        .expect(200);

      expect(response.body.isActive).toBe(true);
      expect(response.body.deactivatedAt).toBeNull();
    });

    it('should reject activating already active employee', async () => {
      const response = await request(BASE_URL)
        .post(`/api/employees/${testEmployee.id}/activate`)
        .expect(400);

      expect(response.body.error).toContain('already active');
    });

    it('should return 404 for non-existent employee', async () => {
      const response = await request(BASE_URL)
        .post('/api/employees/non-existent-id/activate')
        .expect(404);

      expect(response.body.error).toContain('Employee not found');
    });
  });

  describe('DELETE /api/employees/:employeeId', () => {
    it('should delete an employee', async () => {
      const response = await request(BASE_URL)
        .delete(`/api/employees/${testEmployee.id}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toContain('deleted successfully');

      // Verify employee is deleted
      const deletedEmployee = await prisma.employee.findUnique({
        where: { id: testEmployee.id }
      });
      expect(deletedEmployee).toBeNull();

      testEmployee = null; // Clear reference for cleanup
    });

    it('should return 404 for non-existent employee', async () => {
      const response = await request(BASE_URL)
        .delete('/api/employees/non-existent-id')
        .expect(404);

      expect(response.body.error).toContain('Employee not found');
    });
  });

  describe('Role-based permissions', () => {
    it('should assign correct permissions for KITCHEN_STAFF role', async () => {
      const response = await request(BASE_URL)
        .post(`/api/restaurants/${testRestaurant.slug}/employees`)
        .send({
          name: 'Kitchen Staff',
          email: 'kitchen@test.com',
          role: 'KITCHEN_STAFF'
        })
        .expect(201);

      expect(response.body.permissions).toEqual(['orders.view', 'orders.edit', 'menu.view']);

      // Cleanup
      await prisma.employee.delete({ where: { id: response.body.id } });
    });

    it('should assign correct permissions for ADMIN role', async () => {
      const response = await request(BASE_URL)
        .post(`/api/restaurants/${testRestaurant.slug}/employees`)
        .send({
          name: 'Admin User',
          email: 'admin@test.com',
          role: 'ADMIN'
        })
        .expect(201);

      expect(response.body.permissions).toContain('employees.manage');
      expect(response.body.permissions).toContain('settings.edit');
      expect(response.body.permissions).toContain('theme.edit');

      // Cleanup
      await prisma.employee.delete({ where: { id: response.body.id } });
    });
  });
});
