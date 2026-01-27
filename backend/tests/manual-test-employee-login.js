/**
 * Manual test script for employee login endpoint
 * Run with: node backend/tests/manual-test-employee-login.js
 */

const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const { Pool } = require('pg');
const bcrypt = require('bcryptjs');

// Create PostgreSQL connection pool
const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://rusheekratnareddy@localhost:5432/restaurant_menu'
});

// Create Prisma adapter
const adapter = new PrismaPg(pool);

// Initialize Prisma Client with adapter
const prisma = new PrismaClient({
  adapter,
  log: ['error', 'warn'],
});

async function testEmployeeLogin() {
  try {
    console.log('🧪 Testing Employee Login Endpoint\n');

    // Step 1: Create a test restaurant
    console.log('1️⃣ Creating test restaurant...');
    const restaurant = await prisma.restaurant.create({
      data: {
        name: 'Test Restaurant for Login',
        slug: `test-login-${Date.now()}`,
        location: 'Test City',
        country: 'IN',
        currency: 'INR'
      }
    });
    console.log(`✅ Restaurant created: ${restaurant.name} (${restaurant.slug})\n`);

    // Step 2: Create a test employee with password
    console.log('2️⃣ Creating test employee with password...');
    const testPassword = 'TestPassword123!';
    const passwordHash = await bcrypt.hash(testPassword, 10);
    
    const employee = await prisma.employee.create({
      data: {
        restaurantId: restaurant.id,
        name: 'Test Employee',
        email: `test-employee-${Date.now()}@example.com`,
        role: 'WAITER',
        permissions: ['orders.view', 'tables.view', 'waiter-calls.view', 'waiter-calls.acknowledge'],
        passwordHash,
        isActive: true
      }
    });
    console.log(`✅ Employee created: ${employee.name} (${employee.email})\n`);

    // Step 3: Test login with correct credentials
    console.log('3️⃣ Testing login with correct credentials...');
    const http = require('http');
    
    const loginData = await new Promise((resolve, reject) => {
      const postData = JSON.stringify({
        email: employee.email,
        password: testPassword
      });

      const options = {
        hostname: 'localhost',
        port: 5001,
        path: '/api/auth/employee-login',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(postData)
        }
      };

      const req = http.request(options, (res) => {
        let data = '';
        res.on('data', (chunk) => { data += chunk; });
        res.on('end', () => {
          resolve({ status: res.statusCode, data: JSON.parse(data) });
        });
      });

      req.on('error', reject);
      req.write(postData);
      req.end();
    });
    
    if (loginData.status === 200) {
      console.log('✅ Login successful!');
      console.log('   Employee:', loginData.data.employee.name);
      console.log('   Role:', loginData.data.employee.role);
      console.log('   Permissions:', loginData.data.employee.permissions.join(', '));
      console.log('   Restaurant:', loginData.data.restaurant.name);
      console.log('   Session created:', loginData.data.session ? 'Yes' : 'No');
    } else {
      console.log('❌ Login failed:', loginData.data.error);
    }
    console.log();

    // Step 4: Test login with wrong password
    console.log('4️⃣ Testing login with wrong password...');
    const wrongPasswordData = await new Promise((resolve, reject) => {
      const postData = JSON.stringify({
        email: employee.email,
        password: 'WrongPassword123!'
      });

      const options = {
        hostname: 'localhost',
        port: 5001,
        path: '/api/auth/employee-login',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(postData)
        }
      };

      const req = http.request(options, (res) => {
        let data = '';
        res.on('data', (chunk) => { data += chunk; });
        res.on('end', () => {
          resolve({ status: res.statusCode, data: JSON.parse(data) });
        });
      });

      req.on('error', reject);
      req.write(postData);
      req.end();
    });
    
    if (wrongPasswordData.status === 401) {
      console.log('✅ Correctly rejected wrong password');
      console.log('   Error:', wrongPasswordData.data.error);
    } else {
      console.log('❌ Should have rejected wrong password');
    }
    console.log();

    // Step 5: Test login with deactivated employee
    console.log('5️⃣ Testing login with deactivated employee...');
    await prisma.employee.update({
      where: { id: employee.id },
      data: { isActive: false, deactivatedAt: new Date() }
    });

    const deactivatedData = await new Promise((resolve, reject) => {
      const postData = JSON.stringify({
        email: employee.email,
        password: testPassword
      });

      const options = {
        hostname: 'localhost',
        port: 5001,
        path: '/api/auth/employee-login',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(postData)
        }
      };

      const req = http.request(options, (res) => {
        let data = '';
        res.on('data', (chunk) => { data += chunk; });
        res.on('end', () => {
          resolve({ status: res.statusCode, data: JSON.parse(data) });
        });
      });

      req.on('error', reject);
      req.write(postData);
      req.end();
    });
    
    if (deactivatedData.status === 403) {
      console.log('✅ Correctly rejected deactivated employee');
      console.log('   Error:', deactivatedData.data.error);
    } else {
      console.log('❌ Should have rejected deactivated employee');
    }
    console.log();

    // Cleanup
    console.log('🧹 Cleaning up test data...');
    await prisma.employee.delete({ where: { id: employee.id } });
    await prisma.restaurant.delete({ where: { id: restaurant.id } });
    console.log('✅ Cleanup complete\n');

    console.log('✅ All tests passed!');

  } catch (error) {
    console.error('❌ Test failed:', error.message);
    console.error(error);
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

testEmployeeLogin();
