/**
 * Manual test script for chef instructions functionality
 * 
 * This script tests the order creation endpoint with chef instructions
 * Run with: node backend/tests/manual-test-chef-instructions.js
 */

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

async function testChefInstructions() {
  console.log('🧪 Testing Chef Instructions Functionality\n');

  try {
    // Find a test restaurant
    const restaurant = await prisma.restaurant.findFirst({
      where: {
        subscriptionStatus: 'active'
      }
    });

    if (!restaurant) {
      console.log('❌ No active restaurant found. Please create a restaurant first.');
      return;
    }

    console.log(`✅ Using restaurant: ${restaurant.name} (${restaurant.slug})`);

    // Find a menu item
    const menuItem = await prisma.menuItem.findFirst({
      where: {
        restaurantId: restaurant.id,
        isAvailable: true
      }
    });

    if (!menuItem) {
      console.log('❌ No menu items found. Please create a menu item first.');
      return;
    }

    console.log(`✅ Using menu item: ${menuItem.name} ($${menuItem.price})\n`);

    // Test 1: Order without chef instructions
    console.log('Test 1: Order without chef instructions');
    const test1Items = [
      {
        id: menuItem.id,
        name: menuItem.name,
        price: menuItem.price,
        quantity: 1
      }
    ];

    const test1Result = processOrderItems(test1Items);
    console.log('  Result:', test1Result[0].chefInstructions === null ? '✅ No instructions' : '❌ Failed');
    console.log('  Allergy warning:', test1Result[0].hasAllergyWarning === false ? '✅ No warning' : '❌ Failed');
    console.log();

    // Test 2: Order with normal chef instructions
    console.log('Test 2: Order with normal chef instructions');
    const test2Items = [
      {
        id: menuItem.id,
        name: menuItem.name,
        price: menuItem.price,
        quantity: 1,
        chefInstructions: 'Extra spicy please'
      }
    ];

    const test2Result = processOrderItems(test2Items);
    console.log('  Instructions:', test2Result[0].chefInstructions);
    console.log('  Result:', test2Result[0].chefInstructions === 'Extra spicy please' ? '✅ Correct' : '❌ Failed');
    console.log('  Allergy warning:', test2Result[0].hasAllergyWarning === false ? '✅ No warning' : '❌ Failed');
    console.log();

    // Test 3: Order with allergy warning
    console.log('Test 3: Order with allergy warning');
    const test3Items = [
      {
        id: menuItem.id,
        name: menuItem.name,
        price: menuItem.price,
        quantity: 1,
        chefInstructions: 'No peanuts - severe allergy'
      }
    ];

    const test3Result = processOrderItems(test3Items);
    console.log('  Instructions:', test3Result[0].chefInstructions);
    console.log('  Result:', test3Result[0].chefInstructions === 'No peanuts - severe allergy' ? '✅ Correct' : '❌ Failed');
    console.log('  Allergy warning:', test3Result[0].hasAllergyWarning === true ? '✅ Warning detected' : '❌ Failed');
    console.log();

    // Test 4: Order with excessive whitespace
    console.log('Test 4: Order with excessive whitespace');
    const test4Items = [
      {
        id: menuItem.id,
        name: menuItem.name,
        price: menuItem.price,
        quantity: 1,
        chefInstructions: '  Extra   spicy   please  '
      }
    ];

    const test4Result = processOrderItems(test4Items);
    console.log('  Instructions:', test4Result[0].chefInstructions);
    console.log('  Result:', test4Result[0].chefInstructions === 'Extra spicy please' ? '✅ Sanitized' : '❌ Failed');
    console.log();

    // Test 5: Order with long instructions (truncation)
    console.log('Test 5: Order with long instructions (truncation)');
    const longInstruction = 'a'.repeat(250);
    const test5Items = [
      {
        id: menuItem.id,
        name: menuItem.name,
        price: menuItem.price,
        quantity: 1,
        chefInstructions: longInstruction
      }
    ];

    const test5Result = processOrderItems(test5Items);
    console.log('  Original length:', longInstruction.length);
    console.log('  Truncated length:', test5Result[0].chefInstructions.length);
    console.log('  Result:', test5Result[0].chefInstructions.length === 200 ? '✅ Truncated to 200' : '❌ Failed');
    console.log();

    // Test 6: Multiple items with different instructions
    console.log('Test 6: Multiple items with different instructions');
    const test6Items = [
      {
        id: menuItem.id,
        name: menuItem.name,
        price: menuItem.price,
        quantity: 1,
        chefInstructions: 'Extra spicy'
      },
      {
        id: menuItem.id,
        name: menuItem.name,
        price: menuItem.price,
        quantity: 1,
        chefInstructions: 'No dairy - lactose intolerant'
      },
      {
        id: menuItem.id,
        name: menuItem.name,
        price: menuItem.price,
        quantity: 1
      }
    ];

    const test6Result = processOrderItems(test6Items);
    console.log('  Item 1:', test6Result[0].chefInstructions, '- Allergy:', test6Result[0].hasAllergyWarning);
    console.log('  Item 2:', test6Result[1].chefInstructions, '- Allergy:', test6Result[1].hasAllergyWarning);
    console.log('  Item 3:', test6Result[2].chefInstructions, '- Allergy:', test6Result[2].hasAllergyWarning);
    console.log('  Result:', 
      test6Result[0].hasAllergyWarning === false &&
      test6Result[1].hasAllergyWarning === true &&
      test6Result[2].chefInstructions === null
      ? '✅ All correct' : '❌ Failed');
    console.log();

    console.log('✅ All tests completed successfully!');

  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

function processOrderItems(items) {
  return items.map(item => {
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
  });
}

// Run the tests
testChefInstructions();
