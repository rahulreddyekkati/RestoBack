import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import bcrypt from "bcryptjs";
import * as dotenv from "dotenv";

// Load environment variables
dotenv.config();

const pool = new Pool({
    connectionString: process.env.DATABASE_URL!,
});

const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
    console.log("🌱 Starting seed...");

    // Create sample restaurants with diverse themes
    const kitchenPinHash = await bcrypt.hash("1234", 10);

    // Restaurant 1: Italian Restaurant
    const italian = await prisma.restaurant.upsert({
        where: { slug: "bella-italia" },
        update: {},
        create: {
            name: "Bella Italia",
            slug: "bella-italia",
            country: "USA",
            currency: "USD",
            cuisine: "Italian",
            emoji: "🇮🇹",
            rating: 4.7,
            deliveryTime: "25-35 mins",
            logoUrl: null,
            themePrimary: "#DC2626",
            themeAccent: "#16A34A",
            subscriptionStatus: "active",
            subscriptionPlan: "pro-monthly",
            kitchenPinHash,
            kitchenPinUpdatedAt: new Date(),
        },
    });

    // Restaurant 2: Mexican Restaurant
    const mexican = await prisma.restaurant.upsert({
        where: { slug: "el-mariachi" },
        update: {},
        create: {
            name: "El Mariachi",
            slug: "el-mariachi",
            country: "USA",
            currency: "USD",
            cuisine: "Mexican",
            emoji: "🌮",
            rating: 4.5,
            deliveryTime: "20-30 mins",
            logoUrl: null,
            themePrimary: "#EA580C",
            themeAccent: "#EAB308",
            subscriptionStatus: "active",
            subscriptionPlan: "pro-monthly",
            kitchenPinHash,
            kitchenPinUpdatedAt: new Date(),
        },
    });

    // Restaurant 3: Asian Fusion
    const asian = await prisma.restaurant.upsert({
        where: { slug: "dragon-wok" },
        update: {},
        create: {
            name: "Dragon Wok",
            slug: "dragon-wok",
            country: "USA",
            currency: "USD",
            cuisine: "Asian Fusion",
            emoji: "🐉",
            rating: 4.8,
            deliveryTime: "30-40 mins",
            logoUrl: null,
            themePrimary: "#DC2626",
            themeAccent: "#F59E0B",
            subscriptionStatus: "active",
            subscriptionPlan: "pro-monthly",
            kitchenPinHash,
            kitchenPinUpdatedAt: new Date(),
        },
    });

    console.log("✅ Created restaurants:", italian.name, mexican.name, asian.name);

    // ===== BELLA ITALIA (Italian) =====
    const italianCategories = {
        appetizers: await prisma.category.create({
            data: { restaurantId: italian.id, name: "Antipasti", sortOrder: 1 },
        }),
        pasta: await prisma.category.create({
            data: { restaurantId: italian.id, name: "Pasta", sortOrder: 2 },
        }),
        pizza: await prisma.category.create({
            data: { restaurantId: italian.id, name: "Pizza", sortOrder: 3 },
        }),
        desserts: await prisma.category.create({
            data: { restaurantId: italian.id, name: "Dolci", sortOrder: 4 },
        }),
        beverages: await prisma.category.create({
            data: { restaurantId: italian.id, name: "Bevande", sortOrder: 5 },
        }),
    };

    const italianItems = [
        // Antipasti
        { categoryId: italianCategories.appetizers.id, name: "Bruschetta", imageUrl: "https://images.unsplash.com/photo-1572695157366-5e585ab2b69f?w=400&h=400&fit=crop", description: "Toasted bread with tomatoes and basil", price: 7.99, isVegetarian: true, isVegan: true },
        { categoryId: italianCategories.appetizers.id, name: "Caprese Salad", imageUrl: "https://images.unsplash.com/photo-1608897013039-887f21d8c804?w=400&h=400&fit=crop", description: "Fresh mozzarella, tomatoes, and basil", price: 9.99, isVegetarian: true, isGlutenFree: true },
        { categoryId: italianCategories.appetizers.id, name: "Garlic Bread", imageUrl: "https://images.unsplash.com/photo-1573140401552-388e3ead0b5e?w=400&h=400&fit=crop", description: "Toasted bread with garlic butter", price: 5.99, isVegetarian: true },
        { categoryId: italianCategories.appetizers.id, name: "Fried Calamari", imageUrl: "https://images.unsplash.com/photo-1599487488170-d11ec9c172f0?w=400&h=400&fit=crop", description: "Crispy squid rings with lemon", price: 11.99 },

        // Pasta
        { categoryId: italianCategories.pasta.id, name: "Spaghetti Carbonara", imageUrl: "https://images.unsplash.com/photo-1612874742237-6526221588e3?w=400&h=400&fit=crop", description: "Creamy pasta with bacon and parmesan", price: 16.99 },
        { categoryId: italianCategories.pasta.id, name: "Penne Arrabbiata", imageUrl: "https://images.unsplash.com/photo-1621996346565-e3dbc646d9a9?w=400&h=400&fit=crop", description: "Spicy tomato sauce pasta", price: 14.99, isVegetarian: true, isVegan: true, spiceLevel: 3 },
        { categoryId: italianCategories.pasta.id, name: "Fettuccine Alfredo", imageUrl: "https://images.unsplash.com/photo-1645112411341-6c4fd023714a?w=400&h=400&fit=crop", description: "Rich cream and parmesan sauce", price: 15.99, isVegetarian: true },
        { categoryId: italianCategories.pasta.id, name: "Lasagna Bolognese", imageUrl: "https://images.unsplash.com/photo-1574894709920-11b28e7367e3?w=400&h=400&fit=crop", description: "Layered pasta with meat sauce", price: 17.99 },
        { categoryId: italianCategories.pasta.id, name: "Ravioli", imageUrl: "https://images.unsplash.com/photo-1587740908075-9e245070dfaa?w=400&h=400&fit=crop", description: "Cheese-filled pasta with sage butter", price: 16.99, isVegetarian: true },

        // Pizza
        { categoryId: italianCategories.pizza.id, name: "Margherita", imageUrl: "https://images.unsplash.com/photo-1574071318508-1cdbab80d002?w=400&h=400&fit=crop", description: "Classic tomato, mozzarella, and basil", price: 13.99, isVegetarian: true },
        { categoryId: italianCategories.pizza.id, name: "Pepperoni", imageUrl: "https://images.unsplash.com/photo-1628840042765-356cda07504e?w=400&h=400&fit=crop", description: "Tomato sauce, mozzarella, and pepperoni", price: 15.99 },
        { categoryId: italianCategories.pizza.id, name: "Quattro Formaggi", imageUrl: "https://images.unsplash.com/photo-1571997478779-2adcbbe9ab2f?w=400&h=400&fit=crop", description: "Four cheese pizza", price: 16.99, isVegetarian: true },
        { categoryId: italianCategories.pizza.id, name: "Diavola", imageUrl: "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=400&h=400&fit=crop", description: "Spicy salami and chili", price: 16.99, spiceLevel: 2 },

        // Desserts
        { categoryId: italianCategories.desserts.id, name: "Tiramisu", imageUrl: "https://images.unsplash.com/photo-1571877227200-a0d98ea607e9?w=400&h=400&fit=crop", description: "Coffee-flavored Italian dessert", price: 7.99, isVegetarian: true },
        { categoryId: italianCategories.desserts.id, name: "Panna Cotta", imageUrl: "https://images.unsplash.com/photo-1488477181946-6428a0291777?w=400&h=400&fit=crop", description: "Creamy vanilla dessert", price: 6.99, isVegetarian: true, isGlutenFree: true },
        { categoryId: italianCategories.desserts.id, name: "Gelato", imageUrl: "https://images.unsplash.com/photo-1563805042-7684c019e1cb?w=400&h=400&fit=crop", description: "Italian ice cream", price: 5.99, isVegetarian: true, isGlutenFree: true },

        // Beverages
        { categoryId: italianCategories.beverages.id, name: "Espresso", imageUrl: "https://images.unsplash.com/photo-1510591509098-f4fdc6d0ff04?w=400&h=400&fit=crop", description: "Strong Italian coffee", price: 2.99, isVegetarian: true, isVegan: true, isGlutenFree: true },
        { categoryId: italianCategories.beverages.id, name: "Cappuccino", imageUrl: "https://images.unsplash.com/photo-1572442388796-11668a67e53d?w=400&h=400&fit=crop", description: "Espresso with steamed milk", price: 4.99, isVegetarian: true, isGlutenFree: true },
        { categoryId: italianCategories.beverages.id, name: "Italian Soda", imageUrl: "https://images.unsplash.com/photo-1546173159-315724a31696?w=400&h=400&fit=crop", description: "Sparkling water with syrup", price: 3.99, isVegetarian: true, isVegan: true, isGlutenFree: true },
    ];

    // ===== EL MARIACHI (Mexican) =====
    const mexicanCategories = {
        appetizers: await prisma.category.create({
            data: { restaurantId: mexican.id, name: "Antojitos", sortOrder: 1 },
        }),
        tacos: await prisma.category.create({
            data: { restaurantId: mexican.id, name: "Tacos", sortOrder: 2 },
        }),
        mains: await prisma.category.create({
            data: { restaurantId: mexican.id, name: "Platos Principales", sortOrder: 3 },
        }),
        desserts: await prisma.category.create({
            data: { restaurantId: mexican.id, name: "Postres", sortOrder: 4 },
        }),
        beverages: await prisma.category.create({
            data: { restaurantId: mexican.id, name: "Bebidas", sortOrder: 5 },
        }),
    };

    const mexicanItems = [
        // Antojitos
        { categoryId: mexicanCategories.appetizers.id, name: "Guacamole & Chips", emoji: "🥑", description: "Fresh avocado dip with tortilla chips", price: 8.99, isVegetarian: true, isVegan: true, isGlutenFree: true },
        { categoryId: mexicanCategories.appetizers.id, name: "Queso Fundido", emoji: "🧀", description: "Melted cheese with chorizo", price: 9.99, isVegetarian: false, isGlutenFree: true },
        { categoryId: mexicanCategories.appetizers.id, name: "Nachos Supreme", emoji: "🌮", description: "Loaded nachos with all toppings", price: 11.99 },
        { categoryId: mexicanCategories.appetizers.id, name: "Jalapeño Poppers", emoji: "🌶️", description: "Stuffed peppers with cheese", price: 7.99, isVegetarian: true, spiceLevel: 2 },

        // Tacos
        { categoryId: mexicanCategories.tacos.id, name: "Carne Asada Tacos", emoji: "🌮", description: "Grilled beef tacos", price: 12.99, isGlutenFree: true },
        { categoryId: mexicanCategories.tacos.id, name: "Fish Tacos", emoji: "🐟", description: "Battered fish with cabbage slaw", price: 13.99 },
        { categoryId: mexicanCategories.tacos.id, name: "Carnitas Tacos", emoji: "🥩", description: "Slow-cooked pork tacos", price: 12.99, isGlutenFree: true },
        { categoryId: mexicanCategories.tacos.id, name: "Veggie Tacos", emoji: "🥬", description: "Grilled vegetables and beans", price: 10.99, isVegetarian: true, isVegan: true, isGlutenFree: true },
        { categoryId: mexicanCategories.tacos.id, name: "Al Pastor Tacos", emoji: "🍍", description: "Marinated pork with pineapple", price: 13.99, isGlutenFree: true },

        // Mains
        { categoryId: mexicanCategories.mains.id, name: "Burrito Bowl", emoji: "🥙", description: "Rice, beans, meat, and toppings", price: 14.99, isGlutenFree: true },
        { categoryId: mexicanCategories.mains.id, name: "Enchiladas", emoji: "🫔", description: "Rolled tortillas with sauce", price: 15.99 },
        { categoryId: mexicanCategories.mains.id, name: "Quesadilla", emoji: "🧀", description: "Grilled cheese tortilla", price: 11.99, isVegetarian: true },
        { categoryId: mexicanCategories.mains.id, name: "Fajitas", emoji: "🍖", description: "Sizzling meat with peppers", price: 17.99, isGlutenFree: true },
        { categoryId: mexicanCategories.mains.id, name: "Chile Relleno", emoji: "🌶️", description: "Stuffed poblano pepper", price: 14.99, isVegetarian: true, spiceLevel: 2 },

        // Desserts
        { categoryId: mexicanCategories.desserts.id, name: "Churros", emoji: "🍩", description: "Fried dough with cinnamon sugar", price: 6.99, isVegetarian: true },
        { categoryId: mexicanCategories.desserts.id, name: "Flan", emoji: "🍮", description: "Caramel custard", price: 5.99, isVegetarian: true, isGlutenFree: true },
        { categoryId: mexicanCategories.desserts.id, name: "Tres Leches Cake", emoji: "🍰", description: "Three milk sponge cake", price: 7.99, isVegetarian: true },

        // Beverages
        { categoryId: mexicanCategories.beverages.id, name: "Horchata", emoji: "🥛", description: "Sweet rice milk drink", price: 3.99, isVegetarian: true, isVegan: true, isGlutenFree: true },
        { categoryId: mexicanCategories.beverages.id, name: "Jamaica", emoji: "🌺", description: "Hibiscus tea", price: 3.99, isVegetarian: true, isVegan: true, isGlutenFree: true },
        { categoryId: mexicanCategories.beverages.id, name: "Mexican Coke", emoji: "🥤", description: "Coke with cane sugar", price: 2.99, isVegetarian: true, isVegan: true, isGlutenFree: true },
    ];

    // ===== DRAGON WOK (Asian Fusion) =====
    const asianCategories = {
        appetizers: await prisma.category.create({
            data: { restaurantId: asian.id, name: "Dim Sum & Starters", sortOrder: 1 },
        }),
        noodles: await prisma.category.create({
            data: { restaurantId: asian.id, name: "Noodles", sortOrder: 2 },
        }),
        rice: await prisma.category.create({
            data: { restaurantId: asian.id, name: "Rice Dishes", sortOrder: 3 },
        }),
        mains: await prisma.category.create({
            data: { restaurantId: asian.id, name: "Main Courses", sortOrder: 4 },
        }),
        desserts: await prisma.category.create({
            data: { restaurantId: asian.id, name: "Desserts", sortOrder: 5 },
        }),
        beverages: await prisma.category.create({
            data: { restaurantId: asian.id, name: "Beverages", sortOrder: 6 },
        }),
    };

    const asianItems = [
        // Dim Sum & Starters
        { categoryId: asianCategories.appetizers.id, name: "Spring Rolls", emoji: "🥟", description: "Crispy vegetable rolls", price: 6.99, isVegetarian: true, isVegan: true },
        { categoryId: asianCategories.appetizers.id, name: "Dumplings", emoji: "🥟", description: "Steamed pork dumplings", price: 8.99 },
        { categoryId: asianCategories.appetizers.id, name: "Edamame", emoji: "🫛", description: "Steamed soybeans with salt", price: 5.99, isVegetarian: true, isVegan: true, isGlutenFree: true },
        { categoryId: asianCategories.appetizers.id, name: "Gyoza", emoji: "🥟", description: "Pan-fried dumplings", price: 7.99 },
        { categoryId: asianCategories.appetizers.id, name: "Bao Buns", emoji: "🥟", description: "Steamed buns with pork belly", price: 9.99 },

        // Noodles
        { categoryId: asianCategories.noodles.id, name: "Pad Thai", emoji: "🍜", description: "Thai stir-fried noodles", price: 13.99, isGlutenFree: true },
        { categoryId: asianCategories.noodles.id, name: "Ramen", emoji: "🍜", description: "Japanese noodle soup", price: 14.99 },
        { categoryId: asianCategories.noodles.id, name: "Lo Mein", emoji: "🍝", description: "Chinese stir-fried noodles", price: 12.99 },
        { categoryId: asianCategories.noodles.id, name: "Pho", emoji: "🍲", description: "Vietnamese beef noodle soup", price: 13.99, isGlutenFree: true },
        { categoryId: asianCategories.noodles.id, name: "Dan Dan Noodles", emoji: "🌶️", description: "Spicy Sichuan noodles", price: 12.99, spiceLevel: 3 },

        // Rice Dishes
        { categoryId: asianCategories.rice.id, name: "Fried Rice", emoji: "🍚", description: "Wok-fried rice with vegetables", price: 11.99, isGlutenFree: true },
        { categoryId: asianCategories.rice.id, name: "Bibimbap", emoji: "🍱", description: "Korean mixed rice bowl", price: 14.99, isGlutenFree: true },
        { categoryId: asianCategories.rice.id, name: "Chicken Teriyaki Bowl", emoji: "🍗", description: "Grilled chicken over rice", price: 13.99, isGlutenFree: true },
        { categoryId: asianCategories.rice.id, name: "Curry Rice", emoji: "🍛", description: "Japanese curry with rice", price: 12.99, spiceLevel: 1 },

        // Main Courses
        { categoryId: asianCategories.mains.id, name: "General Tso's Chicken", emoji: "🍗", description: "Sweet and spicy fried chicken", price: 15.99, spiceLevel: 2 },
        { categoryId: asianCategories.mains.id, name: "Kung Pao Chicken", emoji: "🌶️", description: "Spicy chicken with peanuts", price: 15.99, spiceLevel: 3 },
        { categoryId: asianCategories.mains.id, name: "Sweet & Sour Pork", emoji: "🍖", description: "Crispy pork in tangy sauce", price: 16.99 },
        { categoryId: asianCategories.mains.id, name: "Mongolian Beef", emoji: "🥩", description: "Beef with scallions", price: 17.99, isGlutenFree: true },
        { categoryId: asianCategories.mains.id, name: "Mapo Tofu", emoji: "🌶️", description: "Spicy tofu in chili sauce", price: 13.99, isVegetarian: true, isVegan: true, spiceLevel: 3 },
        { categoryId: asianCategories.mains.id, name: "Orange Chicken", emoji: "🍊", description: "Crispy chicken in orange sauce", price: 15.99 },

        // Desserts
        { categoryId: asianCategories.desserts.id, name: "Mochi Ice Cream", emoji: "🍡", description: "Japanese rice cake with ice cream", price: 6.99, isVegetarian: true, isGlutenFree: true },
        { categoryId: asianCategories.desserts.id, name: "Mango Sticky Rice", emoji: "🥭", description: "Sweet rice with mango", price: 7.99, isVegetarian: true, isVegan: true, isGlutenFree: true },
        { categoryId: asianCategories.desserts.id, name: "Fried Banana", emoji: "🍌", description: "Crispy fried banana with honey", price: 5.99, isVegetarian: true, isVegan: true },

        // Beverages
        { categoryId: asianCategories.beverages.id, name: "Green Tea", emoji: "🍵", description: "Hot or iced green tea", price: 2.99, isVegetarian: true, isVegan: true, isGlutenFree: true },
        { categoryId: asianCategories.beverages.id, name: "Bubble Tea", emoji: "🧋", description: "Milk tea with tapioca pearls", price: 5.99, isVegetarian: true, isGlutenFree: true },
        { categoryId: asianCategories.beverages.id, name: "Thai Iced Tea", emoji: "🧋", description: "Sweet Thai tea with milk", price: 4.99, isVegetarian: true, isGlutenFree: true },
    ];

    // Insert all menu items
    const allItems = [...italianItems, ...mexicanItems, ...asianItems];

    for (const item of allItems) {
        await prisma.menuItem.create({
            data: {
                restaurantId: item.categoryId.includes(italian.id) ? italian.id :
                    item.categoryId.includes(mexican.id) ? mexican.id : asian.id,
                ...item,
            },
        });
    }

    console.log(`✅ Created ${allItems.length} menu items across all restaurants`);

    console.log(`✅ Created ${allItems.length} menu items across all restaurants`);

    // Create tables for each restaurant
    const tableNumbers = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

    for (const restaurant of [italian, mexican, asian]) {
        for (const number of tableNumbers) {
            await prisma.table.create({
                data: {
                    restaurantId: restaurant.id,
                    number,
                    label: `Table ${number}`,
                },
            });
        }
    }

    console.log(`✅ Created ${tableNumbers.length * 3} tables across all restaurants`);

    console.log("\n🎉 Seed completed successfully!");
    console.log("\n📝 Sample Data:");
    console.log(`   🇮🇹 ${italian.name} (${italian.slug})`);
    console.log(`   🌮 ${mexican.name} (${mexican.slug})`);
    console.log(`   🐉 ${asian.name} (${asian.slug})`);
    console.log(`   Kitchen PIN: 1234`);
    console.log(`   Frontend: http://localhost:3000`);
    console.log(`   Backend API: http://localhost:5001`);
}

main()
    .catch((e) => {
        console.error("❌ Seed failed:", e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
        await pool.end();
    });
