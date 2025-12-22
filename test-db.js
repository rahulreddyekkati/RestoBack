require('dotenv').config();
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient({
  log: ['query', 'error', 'warn'],
});

async function main() {
  try {
    console.log('Testing database connection...');
    const restaurants = await prisma.restaurant.findMany();
    console.log('✅ Database connected successfully!');
    console.log(`Found ${restaurants.length} restaurants`);
  } catch (error) {
    console.error('❌ Database connection failed:', error.message);
  } finally {
    await prisma.$disconnect();
  }
}

main();
