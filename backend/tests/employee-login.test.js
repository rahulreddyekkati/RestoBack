/**
 * Employee Login Endpoint Tests
 * 
 * Task 4.1: Create employee login endpoint
 * Requirements: 10.1, 10.2, 10.5
 * 
 * Tests the POST /api/auth/employee-login endpoint
 */

const request = require('supertest');
const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const { Pool } = require('pg');
const bcrypt = require('bcryptjs');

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

describe('Employee Login Endpoint', () => {
  let testRestaurant;
  let testEmployee;
  const testPassword = 'TestPassword123!';

  beforeAll(async () => {
    // Create a test restaurant
    testRestaurant = await prisma.restaurant.create({
      data: {
        name: 'Test Restaurant for Employee Login',
        slug: `test-employee-login-${Date.now()}`,
        location: 'Test City',
        country: 'IN',
        currency: 'INR'
      }
    });

    // Create a test employee with password
    const passwordHash = await bcrypt.hash(testPassword, 10);
    testEmployee = await prisma.employee.create({
      data: {
        restaurantId: testRestaurant.id,
        name: 'Test Employee',
        email: `test-employee-${Date.now()}@example.com`,
        role: 'WAITER',
        permissions: ['orders.view', 'tables.view', 'waiter-calls.view', 'waiter-calls.acknowledge'],
        passwordHash,
        isActive: true
      }
    });
  });

  afterAll(async () => {
    // Clean up test data
    if (testEmployee) {
      await prisma.employee.delete({ where: { id: testEmployee.id } });
    }
    if (testRestaurant) {
      await prisma.restaurant.delete({ where: { id: testRestaurant.id } });
    }
    await prisma.$disconnect();
  });

  describe('POST /api/auth/employee-login', () => {
    test('should successfully login with valid credentials (Requirement 10.1)', async () => {
      const response = await request(BASE_URL)
        .post('/api/auth/employee-login')
        .send({
          email: testEmployee.email,
          password: testPassword
        });

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('employee');
      expect(response.body).toHaveProperty('restaurant');
      expect(response.body).toHaveProperty('session');

      // Verify employee data
      expect(response.body.employee.id).toBe(testEmployee.id);
      expect(response.body.employee.name).toBe(testEmployee.name);
      expect(response.body.employee.email).toBe(testEmployee.email);
      expect(response.body.employee.role).toBe(testEmployee.role);
      expect(response.body.employee.permissions).toEqual(testEmployee.permissions);

      // Verify restaurant data
      expect(response.body.restaurant.id).toBe(testRestaurant.id);
      expect(response.body.restaurant.name).toBe(testRestaurant.name);
      expect(response.body.restaurant.slug).toBe(testRestaurant.slug);

      // Verify session data
      expect(response.body.session.employeeId).toBe(testEmployee.id);
      expect(response.body.session.restaurantId).toBe(testRestaurant.id);
      expect(response.body.session.role).toBe(testEmployee.role);
      expect(response.body.session.permissions).toEqual(testEmployee.permissions);

      // Verify passwordHash is not returned
      expect(response.body.employee).not.toHaveProperty('passwordHash');
    });

    test('should reject login with invalid email (Requirement 10.2)', async () => {
      const response = await request(BASE_URL)
        .post('/api/auth/employee-login')
        .send({
          email: 'nonexistent@example.com',
          password: testPassword
        });

      expect(response.status).toBe(401);
      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toBe('Invalid email or password');
    });

    test('should reject login with invalid password (Requirement 10.2)', async () => {
      const response = await request(BASE_URL)
        .post('/api/auth/employee-login')
        .send({
          email: testEmployee.email,
          password: 'WrongPassword123!'
        });

      expect(response.status).toBe(401);
      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toBe('Invalid email or password');
    });

    test('should reject login when email is missing', async () => {
      const response = await request(BASE_URL)
        .post('/api/auth/employee-login')
        .send({
          password: testPassword
        });

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toBe('Email and password are required');
    });

    test('should reject login when password is missing', async () => {
      const response = await request(BASE_URL)
        .post('/api/auth/employee-login')
        .send({
          email: testEmployee.email
        });

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toBe('Email and password are required');
    });

    test('should reject login for deactivated employee (Requirement 10.3)', async () => {
      // Deactivate the employee
      await prisma.employee.update({
        where: { id: testEmployee.id },
        data: { isActive: false, deactivatedAt: new Date() }
      });

      const response = await request(BASE_URL)
        .post('/api/auth/employee-login')
        .send({
          email: testEmployee.email,
          password: testPassword
        });

      expect(response.status).toBe(403);
      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toBe('Account has been deactivated');

      // Reactivate the employee for other tests
      await prisma.employee.update({
        where: { id: testEmployee.id },
        data: { isActive: true, deactivatedAt: null }
      });
    });

    test('should reject login for employee without password set', async () => {
      // Create an employee without password
      const employeeWithoutPassword = await prisma.employee.create({
        data: {
          restaurantId: testRestaurant.id,
          name: 'Employee Without Password',
          email: `no-password-${Date.now()}@example.com`,
          role: 'KITCHEN_STAFF',
          permissions: ['orders.view', 'orders.edit', 'menu.view'],
          passwordHash: null,
          isActive: true
        }
      });

      const response = await request(BASE_URL)
        .post('/api/auth/employee-login')
        .send({
          email: employeeWithoutPassword.email,
          password: 'AnyPassword123!'
        });

      expect(response.status).toBe(401);
      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toBe('Invalid email or password');

      // Clean up
      await prisma.employee.delete({ where: { id: employeeWithoutPassword.id } });
    });

    test('should verify password is hashed with bcrypt (Requirement 10.5)', async () => {
      // Fetch the employee from database
      const employee = await prisma.employee.findUnique({
        where: { id: testEmployee.id }
      });

      // Verify passwordHash exists
      expect(employee.passwordHash).toBeTruthy();

      // Verify it's a bcrypt hash (starts with $2b$ or $2a$)
      expect(employee.passwordHash).toMatch(/^\$2[ab]\$/);

      // Verify the hash can be compared with bcrypt
      const isValid = await bcrypt.compare(testPassword, employee.passwordHash);
      expect(isValid).toBe(true);

      // Verify wrong password doesn't match
      const isInvalid = await bcrypt.compare('WrongPassword', employee.passwordHash);
      expect(isInvalid).toBe(false);
    });

    test('should work for different employee roles', async () => {
      const roles = ['KITCHEN_STAFF', 'WAITER', 'MANAGER', 'ADMIN'];
      
      for (const role of roles) {
        const passwordHash = await bcrypt.hash('TestPass123', 10);
        const employee = await prisma.employee.create({
          data: {
            restaurantId: testRestaurant.id,
            name: `Test ${role}`,
            email: `${role.toLowerCase()}-${Date.now()}@example.com`,
            role,
            permissions: ['orders.view'],
            passwordHash,
            isActive: true
          }
        });

        const response = await request(BASE_URL)
          .post('/api/auth/employee-login')
          .send({
            email: employee.email,
            password: 'TestPass123'
          });

        expect(response.status).toBe(200);
        expect(response.body.employee.role).toBe(role);

        // Clean up
        await prisma.employee.delete({ where: { id: employee.id } });
      }
    });
  });
});
