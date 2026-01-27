/**
 * Employee Authentication Integration Tests
 * 
 * Tests the complete login-logout flow
 * Requirements: 10.1, 10.6
 */

const request = require('supertest');
const bcrypt = require('bcryptjs');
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

describe('Employee Authentication Integration', () => {
  let testRestaurant;
  let testEmployee;
  const testPassword = 'TestPassword123!';

  beforeAll(async () => {
    try {
      // Create test restaurant
      testRestaurant = await prisma.restaurant.create({
        data: {
          name: 'Test Restaurant for Auth Integration',
          slug: `test-auth-integration-${Date.now()}`,
          location: 'Test City',
          country: 'IN',
          currency: 'INR',
          mode: 'DINE_IN'
        }
      });

      // Create test employee with hashed password
      const passwordHash = await bcrypt.hash(testPassword, 10);
      testEmployee = await prisma.employee.create({
        data: {
          restaurantId: testRestaurant.id,
          name: 'Test Employee',
          email: `test-auth-${Date.now()}@example.com`,
          role: 'WAITER',
          permissions: ['orders.view', 'tables.view'],
          isActive: true,
          passwordHash: passwordHash
        }
      });
    } catch (error) {
      console.error('Setup error:', error);
      throw error;
    }
  });

  afterAll(async () => {
    try {
      // Clean up test data
      if (testEmployee) {
        await prisma.employee.delete({
          where: { id: testEmployee.id }
        }).catch(() => {});
      }

      if (testRestaurant) {
        await prisma.restaurant.delete({
          where: { id: testRestaurant.id }
        }).catch(() => {});
      }

      await prisma.$disconnect();
    } catch (error) {
      console.error('Cleanup error:', error);
    }
  });

  describe('Complete Login-Logout Flow', () => {
    test('should successfully login and then logout (Requirements 10.1, 10.6)', async () => {
      // Step 1: Login
      const loginResponse = await request(BASE_URL)
        .post('/api/auth/employee-login')
        .send({
          email: testEmployee.email,
          password: testPassword
        });

      expect(loginResponse.status).toBe(200);
      expect(loginResponse.body).toHaveProperty('session');
      expect(loginResponse.body.session).toHaveProperty('employeeId');

      const sessionData = loginResponse.body.session;

      // Step 2: Logout
      const logoutResponse = await request(BASE_URL)
        .post('/api/auth/employee-logout')
        .send({
          employeeId: sessionData.employeeId
        });

      expect(logoutResponse.status).toBe(200);
      expect(logoutResponse.body).toHaveProperty('success', true);
      expect(logoutResponse.body.message).toContain('Logged out successfully');
    });

    test('should handle multiple login-logout cycles', async () => {
      // First cycle
      let loginResponse = await request(BASE_URL)
        .post('/api/auth/employee-login')
        .send({
          email: testEmployee.email,
          password: testPassword
        });

      expect(loginResponse.status).toBe(200);

      let logoutResponse = await request(BASE_URL)
        .post('/api/auth/employee-logout')
        .send({
          employeeId: loginResponse.body.session.employeeId
        });

      expect(logoutResponse.status).toBe(200);

      // Second cycle
      loginResponse = await request(BASE_URL)
        .post('/api/auth/employee-login')
        .send({
          email: testEmployee.email,
          password: testPassword
        });

      expect(loginResponse.status).toBe(200);

      logoutResponse = await request(BASE_URL)
        .post('/api/auth/employee-logout')
        .send({
          employeeId: loginResponse.body.session.employeeId
        });

      expect(logoutResponse.status).toBe(200);
    });
  });
});
