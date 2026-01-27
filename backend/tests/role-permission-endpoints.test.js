/**
 * Role Permission Management Endpoints Tests
 * 
 * Tests for Task 3.3: Implement role permission management endpoints
 * Requirements validated: 2.7
 */

const request = require('supertest');
const BASE_URL = 'http://localhost:5001';

describe('Role Permission Management Endpoints', () => {
  describe('GET /api/roles', () => {
    it('should return all 4 roles', async () => {
      const response = await request(BASE_URL)
        .get('/api/roles')
        .expect(200);

      expect(response.body).toBeInstanceOf(Array);
      expect(response.body).toHaveLength(4);
      
      const roleNames = response.body.map(r => r.role);
      expect(roleNames).toContain('KITCHEN_STAFF');
      expect(roleNames).toContain('WAITER');
      expect(roleNames).toContain('MANAGER');
      expect(roleNames).toContain('ADMIN');
    });

    it('should return correct structure for each role', async () => {
      const response = await request(BASE_URL)
        .get('/api/roles')
        .expect(200);

      response.body.forEach(role => {
        expect(role).toHaveProperty('role');
        expect(role).toHaveProperty('name');
        expect(role).toHaveProperty('description');
        expect(role).toHaveProperty('permissions');
        expect(Array.isArray(role.permissions)).toBe(true);
      });
    });

    it('should return correct permissions for KITCHEN_STAFF', async () => {
      const response = await request(BASE_URL)
        .get('/api/roles')
        .expect(200);

      const role = response.body.find(r => r.role === 'KITCHEN_STAFF');
      expect(role.permissions).toEqual(['orders.view', 'orders.edit', 'menu.view']);
    });
  });

  describe('GET /api/roles/:role/permissions', () => {
    it('should return permissions for KITCHEN_STAFF', async () => {
      const response = await request(BASE_URL)
        .get('/api/roles/KITCHEN_STAFF/permissions')
        .expect(200);

      expect(response.body.role).toBe('KITCHEN_STAFF');
      expect(response.body.permissions).toEqual(['orders.view', 'orders.edit', 'menu.view']);
      expect(response.body.count).toBe(3);
    });

    it('should return permissions for WAITER', async () => {
      const response = await request(BASE_URL)
        .get('/api/roles/WAITER/permissions')
        .expect(200);

      expect(response.body.role).toBe('WAITER');
      expect(response.body.permissions).toContain('orders.view');
      expect(response.body.permissions).toContain('waiter-calls.view');
    });

    it('should return 400 for invalid role', async () => {
      const response = await request(BASE_URL)
        .get('/api/roles/INVALID_ROLE/permissions')
        .expect(400);

      expect(response.body.error).toContain('Invalid role');
    });
  });

  describe('PATCH /api/roles/:role/permissions', () => {
    it('should require authentication', async () => {
      const response = await request(BASE_URL)
        .patch('/api/roles/WAITER/permissions')
        .send({ permissions: ['orders.view'] })
        .expect(401);

      expect(response.body.error).toContain('Authentication required');
    });
  });

  describe('Role Permission Consistency', () => {
    it('all roles should have orders.view permission', async () => {
      const response = await request(BASE_URL)
        .get('/api/roles')
        .expect(200);

      response.body.forEach(role => {
        expect(role.permissions).toContain('orders.view');
      });
    });

    it('only ADMIN should have employees.manage', async () => {
      const response = await request(BASE_URL)
        .get('/api/roles')
        .expect(200);

      const admin = response.body.find(r => r.role === 'ADMIN');
      const others = response.body.filter(r => r.role !== 'ADMIN');

      expect(admin.permissions).toContain('employees.manage');
      others.forEach(role => {
        expect(role.permissions).not.toContain('employees.manage');
      });
    });
  });
});
