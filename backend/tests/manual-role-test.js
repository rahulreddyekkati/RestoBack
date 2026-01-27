/**
 * Manual Role Assignment Test Script
 * 
 * This script manually tests the role assignment logic by making HTTP requests
 * to the running server.
 */

const axios = require('axios');

const BASE_URL = 'http://localhost:5001';

async function testRoleAssignment() {
  console.log('🧪 Testing Role Assignment Logic\n');

  try {
    // Find an existing restaurant
    console.log('1. Finding a test restaurant...');
    const restaurantsResponse = await axios.get(`${BASE_URL}/api/restaurants`);
    const restaurant = restaurantsResponse.data[0];
    
    if (!restaurant) {
      console.error('❌ No restaurants found. Please create a restaurant first.');
      return;
    }
    
    console.log(`✅ Using restaurant: ${restaurant.name} (${restaurant.slug})\n`);

    // Test 1: Create employee with KITCHEN_STAFF role
    console.log('2. Creating KITCHEN_STAFF employee...');
    const kitchenStaff = await axios.post(
      `${BASE_URL}/api/restaurants/${restaurant.slug}/employees`,
      {
        name: 'Test Kitchen Staff',
        email: `kitchen-${Date.now()}@test.com`,
        role: 'KITCHEN_STAFF'
      }
    );
    
    console.log(`✅ Created: ${kitchenStaff.data.name}`);
    console.log(`   Role: ${kitchenStaff.data.role}`);
    console.log(`   Permissions: ${kitchenStaff.data.permissions.join(', ')}`);
    console.log(`   Expected: orders.view, orders.edit, menu.view`);
    
    const kitchenCorrect = 
      kitchenStaff.data.permissions.length === 3 &&
      kitchenStaff.data.permissions.includes('orders.view') &&
      kitchenStaff.data.permissions.includes('orders.edit') &&
      kitchenStaff.data.permissions.includes('menu.view');
    
    console.log(`   ${kitchenCorrect ? '✅ PASS' : '❌ FAIL'}\n`);

    // Test 2: Create employee with WAITER role
    console.log('3. Creating WAITER employee...');
    const waiter = await axios.post(
      `${BASE_URL}/api/restaurants/${restaurant.slug}/employees`,
      {
        name: 'Test Waiter',
        email: `waiter-${Date.now()}@test.com`,
        role: 'WAITER'
      }
    );
    
    console.log(`✅ Created: ${waiter.data.name}`);
    console.log(`   Role: ${waiter.data.role}`);
    console.log(`   Permissions: ${waiter.data.permissions.join(', ')}`);
    console.log(`   Expected: orders.view, tables.view, waiter-calls.view, waiter-calls.acknowledge`);
    
    const waiterCorrect = 
      waiter.data.permissions.length === 4 &&
      waiter.data.permissions.includes('orders.view') &&
      waiter.data.permissions.includes('tables.view') &&
      waiter.data.permissions.includes('waiter-calls.view') &&
      waiter.data.permissions.includes('waiter-calls.acknowledge');
    
    console.log(`   ${waiterCorrect ? '✅ PASS' : '❌ FAIL'}\n`);

    // Test 3: Update role from WAITER to MANAGER
    console.log('4. Updating WAITER to MANAGER...');
    const updated = await axios.patch(
      `${BASE_URL}/api/employees/${waiter.data.id}`,
      {
        role: 'MANAGER'
      }
    );
    
    console.log(`✅ Updated: ${updated.data.name}`);
    console.log(`   New Role: ${updated.data.role}`);
    console.log(`   New Permissions (${updated.data.permissions.length}): ${updated.data.permissions.join(', ')}`);
    
    const managerCorrect = 
      updated.data.role === 'MANAGER' &&
      updated.data.permissions.length === 9 &&
      updated.data.permissions.includes('analytics.view') &&
      updated.data.permissions.includes('menu.edit') &&
      !updated.data.permissions.includes('employees.manage');
    
    console.log(`   ${managerCorrect ? '✅ PASS - Permissions propagated correctly' : '❌ FAIL'}\n`);

    // Test 4: Create ADMIN employee
    console.log('5. Creating ADMIN employee...');
    const admin = await axios.post(
      `${BASE_URL}/api/restaurants/${restaurant.slug}/employees`,
      {
        name: 'Test Admin',
        email: `admin-${Date.now()}@test.com`,
        role: 'ADMIN'
      }
    );
    
    console.log(`✅ Created: ${admin.data.name}`);
    console.log(`   Role: ${admin.data.role}`);
    console.log(`   Permissions (${admin.data.permissions.length}): ${admin.data.permissions.join(', ')}`);
    
    const adminCorrect = 
      admin.data.permissions.length === 13 &&
      admin.data.permissions.includes('employees.manage') &&
      admin.data.permissions.includes('settings.edit') &&
      admin.data.permissions.includes('theme.edit');
    
    console.log(`   ${adminCorrect ? '✅ PASS' : '❌ FAIL'}\n`);

    // Cleanup
    console.log('6. Cleaning up test employees...');
    await axios.delete(`${BASE_URL}/api/employees/${kitchenStaff.data.id}`);
    await axios.delete(`${BASE_URL}/api/employees/${updated.data.id}`);
    await axios.delete(`${BASE_URL}/api/employees/${admin.data.id}`);
    console.log('✅ Cleanup complete\n');

    console.log('🎉 All role assignment tests completed successfully!');

  } catch (error) {
    console.error('❌ Test failed:', error.response?.data || error.message);
    process.exit(1);
  }
}

// Run the tests
testRoleAssignment();
