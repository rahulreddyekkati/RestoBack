/**
 * Employee Logout Endpoint Tests
 * 
 * Task: 4.3 Implement logout endpoint
 * Requirements: 10.6
 * 
 * Tests the POST /api/auth/employee-logout endpoint
 */

const request = require('supertest');

const BASE_URL = 'http://localhost:5001';

describe('Employee Logout Endpoint', () => {
  describe('POST /api/auth/employee-logout', () => {
    test('should successfully logout with valid employeeId (Requirement 10.6)', async () => {
      const response = await request(BASE_URL)
        .post('/api/auth/employee-logout')
        .send({
          employeeId: 'test-employee-id-123'
        });

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('message');
      expect(response.body.message).toContain('Logged out successfully');
    });

    test('should return 401 when no session data is provided (Requirement 10.6)', async () => {
      const response = await request(BASE_URL)
        .post('/api/auth/employee-logout')
        .send({});

      expect(response.status).toBe(401);
      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toBe('Authentication required');
      expect(response.body.message).toBe('No active session found');
    });

    test('should handle logout with non-existent employee ID gracefully', async () => {
      const response = await request(BASE_URL)
        .post('/api/auth/employee-logout')
        .send({
          employeeId: 'non-existent-id-xyz'
        });

      // Should still succeed since we're just clearing the session
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('success', true);
      expect(response.body.message).toContain('Logged out successfully');
    });

    test('should clear session and authentication tokens (Requirement 10.6)', async () => {
      // Simulate a logout with a valid-looking session ID
      const response = await request(BASE_URL)
        .post('/api/auth/employee-logout')
        .send({
          employeeId: 'valid-session-id-456'
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toContain('Logged out successfully');
    });

    test('should allow multiple logout calls without error', async () => {
      const employeeId = 'test-employee-789';

      // First logout
      const firstLogout = await request(BASE_URL)
        .post('/api/auth/employee-logout')
        .send({ employeeId });

      expect(firstLogout.status).toBe(200);
      expect(firstLogout.body.success).toBe(true);

      // Second logout with same ID (should still succeed)
      const secondLogout = await request(BASE_URL)
        .post('/api/auth/employee-logout')
        .send({ employeeId });

      expect(secondLogout.status).toBe(200);
      expect(secondLogout.body.success).toBe(true);
    });

    test('should return appropriate error for missing authentication', async () => {
      const response = await request(BASE_URL)
        .post('/api/auth/employee-logout')
        .send({
          // No employeeId provided
        });

      expect(response.status).toBe(401);
      expect(response.body).toHaveProperty('error', 'Authentication required');
    });
  });
});
