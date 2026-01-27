/**
 * Role Assignment Logic Tests
 * 
 * Tests for Task 2.3: Implement role assignment logic
 * Validates Requirements: 1.2, 1.6
 * 
 * This test suite verifies:
 * 1. Role-to-permissions mapping is correct for all roles
 * 2. Role assignment works correctly during employee creation
 * 3. Role updates properly propagate permission changes
 * 4. Permission sets match the design specification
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

// Expected permissions for each role (from design document)
const EXPECTED_PERMISSIONS = {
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

describe('Role Assignment Logic', () => {
  let testRestaurant;
  let testEmployees = [];

  beforeAll(async () => {
    // Create a test restaurant
    testRestaurant = await prisma.restaurant.create({
      data: {
        name: 'Test Restaurant for Role Assignment',
        slug: 'test-restaurant-roles-' + Date.now(),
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
    await prisma.employee.deleteMany({
      where: { restaurantId: testRestaurant.id }
    });
    await prisma.restaurant.delete({
      where: { id: testRestaurant.id }
    });
    await prisma.$disconnect();
    await pool.end();
  });

  afterEach(async () => {
    // Clean up employees created in each test
    if (testEmployees.length > 0) {
      await prisma.employee.deleteMany({
        where: {
          id: { in: testEmployees.map(e => e.id) }
        }
      });
      testEmployees = [];
    }
  });

  describe('Role-to-Permissions Mapping (Requirement 1.2)', () => {
    it('should assign correct permissions for KITCHEN_STAFF role', async () => {
      const response = await request(BASE_URL)
        .post(`/api/restaurants/${testRestaurant.slug}/employees`)
        .send({
          name: 'Kitchen Staff Member',
          email: 'kitchen-staff@test.com',
          role: 'KITCHEN_STAFF'
        })
        .expect(201);

      testEmployees.push(response.body);

      expect(response.body.role).toBe('KITCHEN_STAFF');
      expect(response.body.permissions).toEqual(EXPECTED_PERMISSIONS.KITCHEN_STAFF);
      expect(response.body.permissions).toHaveLength(3);
      
      // Verify specific permissions
      expect(response.body.permissions).toContain('orders.view');
      expect(response.body.permissions).toContain('orders.edit');
      expect(response.body.permissions).toContain('menu.view');
      
      // Verify no extra permissions
      expect(response.body.permissions).not.toContain('employees.manage');
      expect(response.body.permissions).not.toContain('analytics.view');
    });

    it('should assign correct permissions for WAITER role', async () => {
      const response = await request(BASE_URL)
        .post(`/api/restaurants/${testRestaurant.slug}/employees`)
        .send({
          name: 'Waiter Member',
          email: 'waiter@test.com',
          role: 'WAITER'
        })
        .expect(201);

      testEmployees.push(response.body);

      expect(response.body.role).toBe('WAITER');
      expect(response.body.permissions).toEqual(EXPECTED_PERMISSIONS.WAITER);
      expect(response.body.permissions).toHaveLength(4);
      
      // Verify specific permissions
      expect(response.body.permissions).toContain('orders.view');
      expect(response.body.permissions).toContain('tables.view');
      expect(response.body.permissions).toContain('waiter-calls.view');
      expect(response.body.permissions).toContain('waiter-calls.acknowledge');
      
      // Verify no extra permissions
      expect(response.body.permissions).not.toContain('orders.edit');
      expect(response.body.permissions).not.toContain('menu.edit');
    });

    it('should assign correct permissions for MANAGER role', async () => {
      const response = await request(BASE_URL)
        .post(`/api/restaurants/${testRestaurant.slug}/employees`)
        .send({
          name: 'Manager Member',
          email: 'manager@test.com',
          role: 'MANAGER'
        })
        .expect(201);

      testEmployees.push(response.body);

      expect(response.body.role).toBe('MANAGER');
      expect(response.body.permissions).toEqual(EXPECTED_PERMISSIONS.MANAGER);
      expect(response.body.permissions).toHaveLength(9);
      
      // Verify manager has elevated permissions
      expect(response.body.permissions).toContain('orders.delete');
      expect(response.body.permissions).toContain('menu.edit');
      expect(response.body.permissions).toContain('analytics.view');
      
      // Verify manager doesn't have admin-only permissions
      expect(response.body.permissions).not.toContain('employees.manage');
      expect(response.body.permissions).not.toContain('settings.edit');
      expect(response.body.permissions).not.toContain('theme.edit');
    });

    it('should assign correct permissions for ADMIN role', async () => {
      const response = await request(BASE_URL)
        .post(`/api/restaurants/${testRestaurant.slug}/employees`)
        .send({
          name: 'Admin Member',
          email: 'admin@test.com',
          role: 'ADMIN'
        })
        .expect(201);

      testEmployees.push(response.body);

      expect(response.body.role).toBe('ADMIN');
      expect(response.body.permissions).toEqual(EXPECTED_PERMISSIONS.ADMIN);
      expect(response.body.permissions).toHaveLength(13);
      
      // Verify admin has all permissions
      expect(response.body.permissions).toContain('employees.manage');
      expect(response.body.permissions).toContain('settings.edit');
      expect(response.body.permissions).toContain('theme.edit');
      expect(response.body.permissions).toContain('menu.delete');
      expect(response.body.permissions).toContain('analytics.view');
    });
  });

  describe('Role Assignment in Employee Creation (Requirement 1.2)', () => {
    it('should automatically assign permissions when creating employee', async () => {
      const response = await request(BASE_URL)
        .post(`/api/restaurants/${testRestaurant.slug}/employees`)
        .send({
          name: 'New Employee',
          email: 'new-employee@test.com',
          role: 'WAITER'
        })
        .expect(201);

      testEmployees.push(response.body);

      // Verify permissions are assigned immediately
      expect(response.body.permissions).toBeDefined();
      expect(Array.isArray(response.body.permissions)).toBe(true);
      expect(response.body.permissions.length).toBeGreaterThan(0);
    });

    it('should persist permissions to database', async () => {
      const response = await request(BASE_URL)
        .post(`/api/restaurants/${testRestaurant.slug}/employees`)
        .send({
          name: 'Persistent Employee',
          email: 'persistent@test.com',
          role: 'MANAGER'
        })
        .expect(201);

      testEmployees.push(response.body);

      // Fetch employee directly from database
      const dbEmployee = await prisma.employee.findUnique({
        where: { id: response.body.id }
      });

      expect(dbEmployee.permissions).toEqual(EXPECTED_PERMISSIONS.MANAGER);
    });
  });

  describe('Role Update with Permission Propagation (Requirement 1.6)', () => {
    it('should update permissions when role is changed from WAITER to MANAGER', async () => {
      // Create employee as WAITER
      const createResponse = await request(BASE_URL)
        .post(`/api/restaurants/${testRestaurant.slug}/employees`)
        .send({
          name: 'Promoted Employee',
          email: 'promoted@test.com',
          role: 'WAITER'
        })
        .expect(201);

      testEmployees.push(createResponse.body);

      const originalPermissions = createResponse.body.permissions;
      expect(originalPermissions).toEqual(EXPECTED_PERMISSIONS.WAITER);

      // Update role to MANAGER
      const updateResponse = await request(BASE_URL)
        .patch(`/api/employees/${createResponse.body.id}`)
        .send({
          role: 'MANAGER'
        })
        .expect(200);

      // Verify permissions were updated
      expect(updateResponse.body.role).toBe('MANAGER');
      expect(updateResponse.body.permissions).toEqual(EXPECTED_PERMISSIONS.MANAGER);
      expect(updateResponse.body.permissions).not.toEqual(originalPermissions);
      
      // Verify new permissions include manager-specific ones
      expect(updateResponse.body.permissions).toContain('analytics.view');
      expect(updateResponse.body.permissions).toContain('menu.edit');
    });

    it('should update permissions when role is changed from MANAGER to KITCHEN_STAFF', async () => {
      // Create employee as MANAGER
      const createResponse = await request(BASE_URL)
        .post(`/api/restaurants/${testRestaurant.slug}/employees`)
        .send({
          name: 'Demoted Employee',
          email: 'demoted@test.com',
          role: 'MANAGER'
        })
        .expect(201);

      testEmployees.push(createResponse.body);

      expect(createResponse.body.permissions).toEqual(EXPECTED_PERMISSIONS.MANAGER);

      // Update role to KITCHEN_STAFF
      const updateResponse = await request(BASE_URL)
        .patch(`/api/employees/${createResponse.body.id}`)
        .send({
          role: 'KITCHEN_STAFF'
        })
        .expect(200);

      // Verify permissions were reduced
      expect(updateResponse.body.role).toBe('KITCHEN_STAFF');
      expect(updateResponse.body.permissions).toEqual(EXPECTED_PERMISSIONS.KITCHEN_STAFF);
      
      // Verify manager permissions were removed
      expect(updateResponse.body.permissions).not.toContain('analytics.view');
      expect(updateResponse.body.permissions).not.toContain('menu.edit');
      expect(updateResponse.body.permissions).not.toContain('orders.delete');
    });

    it('should update permissions when role is changed to ADMIN', async () => {
      // Create employee as WAITER
      const createResponse = await request(BASE_URL)
        .post(`/api/restaurants/${testRestaurant.slug}/employees`)
        .send({
          name: 'Future Admin',
          email: 'future-admin@test.com',
          role: 'WAITER'
        })
        .expect(201);

      testEmployees.push(createResponse.body);

      // Update role to ADMIN
      const updateResponse = await request(BASE_URL)
        .patch(`/api/employees/${createResponse.body.id}`)
        .send({
          role: 'ADMIN'
        })
        .expect(200);

      // Verify all admin permissions are granted
      expect(updateResponse.body.role).toBe('ADMIN');
      expect(updateResponse.body.permissions).toEqual(EXPECTED_PERMISSIONS.ADMIN);
      expect(updateResponse.body.permissions).toContain('employees.manage');
      expect(updateResponse.body.permissions).toContain('settings.edit');
      expect(updateResponse.body.permissions).toContain('theme.edit');
    });

    it('should persist permission changes to database after role update', async () => {
      // Create employee
      const createResponse = await request(BASE_URL)
        .post(`/api/restaurants/${testRestaurant.slug}/employees`)
        .send({
          name: 'Persistence Test',
          email: 'persistence-test@test.com',
          role: 'WAITER'
        })
        .expect(201);

      testEmployees.push(createResponse.body);

      // Update role
      await request(BASE_URL)
        .patch(`/api/employees/${createResponse.body.id}`)
        .send({
          role: 'MANAGER'
        })
        .expect(200);

      // Fetch directly from database
      const dbEmployee = await prisma.employee.findUnique({
        where: { id: createResponse.body.id }
      });

      expect(dbEmployee.role).toBe('MANAGER');
      expect(dbEmployee.permissions).toEqual(EXPECTED_PERMISSIONS.MANAGER);
    });

    it('should not change permissions if role is not updated', async () => {
      // Create employee
      const createResponse = await request(BASE_URL)
        .post(`/api/restaurants/${testRestaurant.slug}/employees`)
        .send({
          name: 'Unchanged Role',
          email: 'unchanged@test.com',
          role: 'WAITER'
        })
        .expect(201);

      testEmployees.push(createResponse.body);

      const originalPermissions = createResponse.body.permissions;

      // Update only name, not role
      const updateResponse = await request(BASE_URL)
        .patch(`/api/employees/${createResponse.body.id}`)
        .send({
          name: 'Updated Name'
        })
        .expect(200);

      // Verify permissions remain unchanged
      expect(updateResponse.body.permissions).toEqual(originalPermissions);
      expect(updateResponse.body.role).toBe('WAITER');
    });
  });

  describe('Permission Propagation Edge Cases', () => {
    it('should handle multiple role changes correctly', async () => {
      // Create employee
      const createResponse = await request(BASE_URL)
        .post(`/api/restaurants/${testRestaurant.slug}/employees`)
        .send({
          name: 'Multiple Changes',
          email: 'multiple-changes@test.com',
          role: 'KITCHEN_STAFF'
        })
        .expect(201);

      testEmployees.push(createResponse.body);

      // First change: KITCHEN_STAFF -> WAITER
      const update1 = await request(BASE_URL)
        .patch(`/api/employees/${createResponse.body.id}`)
        .send({ role: 'WAITER' })
        .expect(200);

      expect(update1.body.permissions).toEqual(EXPECTED_PERMISSIONS.WAITER);

      // Second change: WAITER -> MANAGER
      const update2 = await request(BASE_URL)
        .patch(`/api/employees/${createResponse.body.id}`)
        .send({ role: 'MANAGER' })
        .expect(200);

      expect(update2.body.permissions).toEqual(EXPECTED_PERMISSIONS.MANAGER);

      // Third change: MANAGER -> ADMIN
      const update3 = await request(BASE_URL)
        .patch(`/api/employees/${createResponse.body.id}`)
        .send({ role: 'ADMIN' })
        .expect(200);

      expect(update3.body.permissions).toEqual(EXPECTED_PERMISSIONS.ADMIN);
    });

    it('should handle role update with other field updates', async () => {
      // Create employee
      const createResponse = await request(BASE_URL)
        .post(`/api/restaurants/${testRestaurant.slug}/employees`)
        .send({
          name: 'Combined Update',
          email: 'combined@test.com',
          phone: '+1234567890',
          role: 'WAITER'
        })
        .expect(201);

      testEmployees.push(createResponse.body);

      // Update role, name, and phone simultaneously
      const updateResponse = await request(BASE_URL)
        .patch(`/api/employees/${createResponse.body.id}`)
        .send({
          name: 'Updated Name',
          phone: '+9876543210',
          role: 'MANAGER'
        })
        .expect(200);

      // Verify all fields updated correctly
      expect(updateResponse.body.name).toBe('Updated Name');
      expect(updateResponse.body.phone).toBe('+9876543210');
      expect(updateResponse.body.role).toBe('MANAGER');
      expect(updateResponse.body.permissions).toEqual(EXPECTED_PERMISSIONS.MANAGER);
    });
  });

  describe('Role Validation (Requirement 1.6)', () => {
    it('should support all predefined roles', async () => {
      const roles = ['KITCHEN_STAFF', 'WAITER', 'MANAGER', 'ADMIN'];
      
      for (const role of roles) {
        const response = await request(BASE_URL)
          .post(`/api/restaurants/${testRestaurant.slug}/employees`)
          .send({
            name: `${role} Employee`,
            email: `${role.toLowerCase()}@test.com`,
            role: role
          })
          .expect(201);

        testEmployees.push(response.body);

        expect(response.body.role).toBe(role);
        expect(response.body.permissions).toEqual(EXPECTED_PERMISSIONS[role]);
      }
    });

    it('should reject invalid role during creation', async () => {
      const response = await request(BASE_URL)
        .post(`/api/restaurants/${testRestaurant.slug}/employees`)
        .send({
          name: 'Invalid Role Employee',
          email: 'invalid@test.com',
          role: 'SUPER_ADMIN'
        })
        .expect(400);

      expect(response.body.error).toContain('Invalid role');
    });

    it('should reject invalid role during update', async () => {
      // Create employee
      const createResponse = await request(BASE_URL)
        .post(`/api/restaurants/${testRestaurant.slug}/employees`)
        .send({
          name: 'Valid Employee',
          email: 'valid@test.com',
          role: 'WAITER'
        })
        .expect(201);

      testEmployees.push(createResponse.body);

      // Try to update with invalid role
      const updateResponse = await request(BASE_URL)
        .patch(`/api/employees/${createResponse.body.id}`)
        .send({
          role: 'INVALID_ROLE'
        })
        .expect(400);

      expect(updateResponse.body.error).toContain('Invalid role');
    });
  });
});
