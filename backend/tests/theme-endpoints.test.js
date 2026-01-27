const request = require('supertest');
const express = require('express');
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

// Create test app
const app = express();
app.use(express.json());

// Add prisma to app.locals
app.locals.prisma = prisma;
app.locals.io = {
  to: () => ({
    emit: () => {}
  })
};

// Import theme routes
const themeRoutes = require('../routes/theme');
app.use('/api', themeRoutes);

describe('Theme Management Endpoints', () => {
  let testRestaurant;

  beforeAll(async () => {
    // Create a test restaurant
    testRestaurant = await prisma.restaurant.create({
      data: {
        name: 'Theme Test Restaurant',
        slug: 'theme-test-restaurant',
        country: 'IN',
        currency: 'INR',
        emoji: '🍽️',
        cuisine: 'Test',
        subscriptionStatus: 'active'
      }
    });
  });

  afterAll(async () => {
    // Clean up test data
    await prisma.menuTheme.deleteMany({
      where: { restaurantId: testRestaurant.id }
    });
    await prisma.restaurant.delete({
      where: { id: testRestaurant.id }
    });
    await prisma.$disconnect();
  });

  afterEach(async () => {
    // Clean up theme after each test
    await prisma.menuTheme.deleteMany({
      where: { restaurantId: testRestaurant.id }
    });
  });

  describe('GET /api/restaurants/:slug/theme', () => {
    it('should return default theme when no theme exists', async () => {
      const response = await request(app)
        .get(`/api/restaurants/${testRestaurant.slug}/theme`)
        .expect(200);

      expect(response.body).toMatchObject({
        primaryColor: '#667eea',
        secondaryColor: '#764ba2',
        backgroundColor: '#ffffff',
        textColor: '#333333',
        accentColor: '#f59e0b',
        headingFont: 'Inter',
        bodyFont: 'Inter',
        fontSize: 'medium',
        layoutStyle: 'grid',
        cardStyle: 'modern',
        borderRadius: 'medium',
        showLogo: true,
        logoPosition: 'center'
      });
    });

    it('should return existing theme', async () => {
      // Create a theme
      const theme = await prisma.menuTheme.create({
        data: {
          restaurantId: testRestaurant.id,
          primaryColor: '#ff0000',
          secondaryColor: '#00ff00',
          backgroundColor: '#ffffff',
          textColor: '#000000',
          accentColor: '#0000ff',
          headingFont: 'Roboto',
          bodyFont: 'Lato',
          fontSize: 'large',
          layoutStyle: 'list',
          cardStyle: 'classic',
          borderRadius: 'small',
          showLogo: false,
          logoPosition: 'left',
          isDraft: false,
          publishedAt: new Date()
        }
      });

      const response = await request(app)
        .get(`/api/restaurants/${testRestaurant.slug}/theme`)
        .expect(200);

      expect(response.body).toMatchObject({
        id: theme.id,
        primaryColor: '#ff0000',
        secondaryColor: '#00ff00',
        headingFont: 'Roboto',
        bodyFont: 'Lato',
        fontSize: 'large',
        layoutStyle: 'list'
      });
    });

    it('should return 404 for non-existent restaurant', async () => {
      const response = await request(app)
        .get('/api/restaurants/non-existent-slug/theme')
        .expect(404);

      expect(response.body.error).toBe('Restaurant not found');
    });
  });

  describe('POST /api/restaurants/:slug/theme', () => {
    it('should create theme with default values', async () => {
      const response = await request(app)
        .post(`/api/restaurants/${testRestaurant.slug}/theme`)
        .send({})
        .expect(201);

      expect(response.body).toMatchObject({
        restaurantId: testRestaurant.id,
        primaryColor: '#667eea',
        secondaryColor: '#764ba2',
        backgroundColor: '#ffffff',
        textColor: '#333333',
        accentColor: '#f59e0b'
      });

      // Verify in database
      const theme = await prisma.menuTheme.findUnique({
        where: { restaurantId: testRestaurant.id }
      });
      expect(theme).toBeTruthy();
    });

    it('should create theme with custom values', async () => {
      const response = await request(app)
        .post(`/api/restaurants/${testRestaurant.slug}/theme`)
        .send({
          primaryColor: '#ff5733',
          secondaryColor: '#33ff57',
          backgroundColor: '#f0f0f0',
          textColor: '#222222',
          accentColor: '#3357ff',
          headingFont: 'Montserrat',
          bodyFont: 'Open Sans',
          fontSize: 'large',
          layoutStyle: 'card',
          cardStyle: 'minimal',
          borderRadius: 'large',
          showLogo: false,
          logoPosition: 'right'
        })
        .expect(201);

      expect(response.body).toMatchObject({
        primaryColor: '#ff5733',
        secondaryColor: '#33ff57',
        headingFont: 'Montserrat',
        bodyFont: 'Open Sans',
        fontSize: 'large',
        layoutStyle: 'card',
        cardStyle: 'minimal',
        borderRadius: 'large',
        showLogo: false,
        logoPosition: 'right'
      });
    });

    it('should reject invalid hex color format', async () => {
      const response = await request(app)
        .post(`/api/restaurants/${testRestaurant.slug}/theme`)
        .send({
          primaryColor: 'invalid-color'
        })
        .expect(400);

      expect(response.body.error).toBe('Validation failed');
      expect(response.body.details).toContain('Invalid color format for primaryColor. Use hex format (#RRGGBB)');
    });

    it('should reject poor color contrast', async () => {
      const response = await request(app)
        .post(`/api/restaurants/${testRestaurant.slug}/theme`)
        .send({
          textColor: '#cccccc',
          backgroundColor: '#dddddd'
        })
        .expect(400);

      expect(response.body.error).toBe('Validation failed');
      expect(response.body.details).toContain('Color combination does not meet accessibility requirements (minimum 4.5:1 contrast ratio)');
    });

    it('should reject invalid font', async () => {
      const response = await request(app)
        .post(`/api/restaurants/${testRestaurant.slug}/theme`)
        .send({
          headingFont: 'InvalidFont'
        })
        .expect(400);

      expect(response.body.error).toBe('Validation failed');
      expect(response.body.details[0]).toContain('Invalid heading font');
    });

    it('should reject invalid layout style', async () => {
      const response = await request(app)
        .post(`/api/restaurants/${testRestaurant.slug}/theme`)
        .send({
          layoutStyle: 'invalid'
        })
        .expect(400);

      expect(response.body.error).toBe('Validation failed');
      expect(response.body.details[0]).toContain('Invalid layout style');
    });

    it('should return 400 if theme already exists', async () => {
      // Create initial theme
      await prisma.menuTheme.create({
        data: {
          restaurantId: testRestaurant.id
        }
      });

      const response = await request(app)
        .post(`/api/restaurants/${testRestaurant.slug}/theme`)
        .send({})
        .expect(400);

      expect(response.body.error).toBe('Theme already exists. Use PATCH to update.');
    });

    it('should return 404 for non-existent restaurant', async () => {
      const response = await request(app)
        .post('/api/restaurants/non-existent-slug/theme')
        .send({})
        .expect(404);

      expect(response.body.error).toBe('Restaurant not found');
    });
  });

  describe('PATCH /api/restaurants/:slug/theme', () => {
    it('should update existing theme', async () => {
      // Create initial theme
      await prisma.menuTheme.create({
        data: {
          restaurantId: testRestaurant.id,
          primaryColor: '#667eea',
          isDraft: false,
          publishedAt: new Date()
        }
      });

      const response = await request(app)
        .patch(`/api/restaurants/${testRestaurant.slug}/theme`)
        .send({
          primaryColor: '#ff0000',
          headingFont: 'Roboto'
        })
        .expect(200);

      expect(response.body).toMatchObject({
        primaryColor: '#ff0000',
        headingFont: 'Roboto'
      });

      // Verify in database
      const theme = await prisma.menuTheme.findUnique({
        where: { restaurantId: testRestaurant.id }
      });
      expect(theme.primaryColor).toBe('#ff0000');
      expect(theme.headingFont).toBe('Roboto');
    });

    it('should create theme if it does not exist', async () => {
      const response = await request(app)
        .patch(`/api/restaurants/${testRestaurant.slug}/theme`)
        .send({
          primaryColor: '#ff0000'
        })
        .expect(200);

      expect(response.body).toMatchObject({
        primaryColor: '#ff0000'
      });

      // Verify in database
      const theme = await prisma.menuTheme.findUnique({
        where: { restaurantId: testRestaurant.id }
      });
      expect(theme).toBeTruthy();
    });

    it('should update publishedAt when isDraft is set to false', async () => {
      // Create draft theme
      await prisma.menuTheme.create({
        data: {
          restaurantId: testRestaurant.id,
          isDraft: true,
          publishedAt: null
        }
      });

      const response = await request(app)
        .patch(`/api/restaurants/${testRestaurant.slug}/theme`)
        .send({
          isDraft: false
        })
        .expect(200);

      expect(response.body.isDraft).toBe(false);
      expect(response.body.publishedAt).toBeTruthy();
    });

    it('should clear publishedAt when isDraft is set to true', async () => {
      // Create published theme
      await prisma.menuTheme.create({
        data: {
          restaurantId: testRestaurant.id,
          isDraft: false,
          publishedAt: new Date()
        }
      });

      const response = await request(app)
        .patch(`/api/restaurants/${testRestaurant.slug}/theme`)
        .send({
          isDraft: true
        })
        .expect(200);

      expect(response.body.isDraft).toBe(true);
      expect(response.body.publishedAt).toBeNull();
    });

    it('should reject invalid color format', async () => {
      const response = await request(app)
        .patch(`/api/restaurants/${testRestaurant.slug}/theme`)
        .send({
          primaryColor: 'not-a-color'
        })
        .expect(400);

      expect(response.body.error).toBe('Validation failed');
    });

    it('should return 404 for non-existent restaurant', async () => {
      const response = await request(app)
        .patch('/api/restaurants/non-existent-slug/theme')
        .send({})
        .expect(404);

      expect(response.body.error).toBe('Restaurant not found');
    });
  });

  describe('POST /api/restaurants/:slug/theme/reset', () => {
    it('should reset existing theme to defaults', async () => {
      // Create custom theme
      await prisma.menuTheme.create({
        data: {
          restaurantId: testRestaurant.id,
          primaryColor: '#ff0000',
          secondaryColor: '#00ff00',
          headingFont: 'Roboto',
          layoutStyle: 'list',
          isDraft: true
        }
      });

      const response = await request(app)
        .post(`/api/restaurants/${testRestaurant.slug}/theme/reset`)
        .expect(200);

      expect(response.body).toMatchObject({
        primaryColor: '#667eea',
        secondaryColor: '#764ba2',
        backgroundColor: '#ffffff',
        textColor: '#333333',
        accentColor: '#f59e0b',
        headingFont: 'Inter',
        bodyFont: 'Inter',
        fontSize: 'medium',
        layoutStyle: 'grid',
        cardStyle: 'modern',
        borderRadius: 'medium',
        showLogo: true,
        logoPosition: 'center',
        isDraft: false
      });

      expect(response.body.publishedAt).toBeTruthy();
    });

    it('should create default theme if none exists', async () => {
      const response = await request(app)
        .post(`/api/restaurants/${testRestaurant.slug}/theme/reset`)
        .expect(200);

      expect(response.body).toMatchObject({
        primaryColor: '#667eea',
        secondaryColor: '#764ba2',
        headingFont: 'Inter',
        layoutStyle: 'grid'
      });

      // Verify in database
      const theme = await prisma.menuTheme.findUnique({
        where: { restaurantId: testRestaurant.id }
      });
      expect(theme).toBeTruthy();
    });

    it('should return 404 for non-existent restaurant', async () => {
      const response = await request(app)
        .post('/api/restaurants/non-existent-slug/theme/reset')
        .expect(404);

      expect(response.body.error).toBe('Restaurant not found');
    });
  });

  describe('Theme Validation', () => {
    it('should accept valid color contrast', async () => {
      const response = await request(app)
        .post(`/api/restaurants/${testRestaurant.slug}/theme`)
        .send({
          textColor: '#000000',
          backgroundColor: '#ffffff'
        })
        .expect(201);

      expect(response.body.textColor).toBe('#000000');
      expect(response.body.backgroundColor).toBe('#ffffff');
    });

    it('should validate all color fields', async () => {
      const response = await request(app)
        .post(`/api/restaurants/${testRestaurant.slug}/theme`)
        .send({
          primaryColor: 'invalid',
          secondaryColor: 'invalid',
          backgroundColor: 'invalid',
          textColor: 'invalid',
          accentColor: 'invalid'
        })
        .expect(400);

      expect(response.body.details.length).toBe(5);
    });

    it('should validate font size enum', async () => {
      const response = await request(app)
        .post(`/api/restaurants/${testRestaurant.slug}/theme`)
        .send({
          fontSize: 'extra-large'
        })
        .expect(400);

      expect(response.body.details[0]).toContain('Invalid font size');
    });

    it('should validate card style enum', async () => {
      const response = await request(app)
        .post(`/api/restaurants/${testRestaurant.slug}/theme`)
        .send({
          cardStyle: 'futuristic'
        })
        .expect(400);

      expect(response.body.details[0]).toContain('Invalid card style');
    });

    it('should validate border radius enum', async () => {
      const response = await request(app)
        .post(`/api/restaurants/${testRestaurant.slug}/theme`)
        .send({
          borderRadius: 'extra-large'
        })
        .expect(400);

      expect(response.body.details[0]).toContain('Invalid border radius');
    });

    it('should validate logo position enum', async () => {
      const response = await request(app)
        .post(`/api/restaurants/${testRestaurant.slug}/theme`)
        .send({
          logoPosition: 'top'
        })
        .expect(400);

      expect(response.body.details[0]).toContain('Invalid logo position');
    });

    it('should validate showLogo boolean', async () => {
      const response = await request(app)
        .post(`/api/restaurants/${testRestaurant.slug}/theme`)
        .send({
          showLogo: 'yes'
        })
        .expect(400);

      expect(response.body.details[0]).toContain('showLogo must be a boolean value');
    });
  });

  describe('POST /api/restaurants/:slug/theme/preview', () => {
    it('should save theme as draft with isDraft=true', async () => {
      const response = await request(app)
        .post(`/api/restaurants/${testRestaurant.slug}/theme/preview`)
        .send({
          primaryColor: '#ff5733',
          secondaryColor: '#33ff57',
          headingFont: 'Roboto'
        })
        .expect(200);

      expect(response.body).toMatchObject({
        primaryColor: '#ff5733',
        secondaryColor: '#33ff57',
        headingFont: 'Roboto',
        isDraft: true
      });
      expect(response.body.publishedAt).toBeNull();

      // Verify in database
      const theme = await prisma.menuTheme.findUnique({
        where: { restaurantId: testRestaurant.id }
      });
      expect(theme.isDraft).toBe(true);
      expect(theme.publishedAt).toBeNull();
    });

    it('should update existing theme as draft', async () => {
      // Create initial published theme
      await prisma.menuTheme.create({
        data: {
          restaurantId: testRestaurant.id,
          primaryColor: '#667eea',
          isDraft: false,
          publishedAt: new Date()
        }
      });

      const response = await request(app)
        .post(`/api/restaurants/${testRestaurant.slug}/theme/preview`)
        .send({
          primaryColor: '#ff0000'
        })
        .expect(200);

      expect(response.body.primaryColor).toBe('#ff0000');
      expect(response.body.isDraft).toBe(true);
      expect(response.body.publishedAt).toBeNull();
    });

    it('should validate theme data before saving preview', async () => {
      const response = await request(app)
        .post(`/api/restaurants/${testRestaurant.slug}/theme/preview`)
        .send({
          primaryColor: 'invalid-color'
        })
        .expect(400);

      expect(response.body.error).toBe('Validation failed');
      expect(response.body.details).toContain('Invalid color format for primaryColor. Use hex format (#RRGGBB)');
    });

    it('should reject poor color contrast in preview', async () => {
      const response = await request(app)
        .post(`/api/restaurants/${testRestaurant.slug}/theme/preview`)
        .send({
          textColor: '#cccccc',
          backgroundColor: '#dddddd'
        })
        .expect(400);

      expect(response.body.error).toBe('Validation failed');
      expect(response.body.details).toContain('Color combination does not meet accessibility requirements (minimum 4.5:1 contrast ratio)');
    });

    it('should return 404 for non-existent restaurant', async () => {
      const response = await request(app)
        .post('/api/restaurants/non-existent-slug/theme/preview')
        .send({})
        .expect(404);

      expect(response.body.error).toBe('Restaurant not found');
    });
  });

  describe('POST /api/restaurants/:slug/theme/publish', () => {
    it('should publish existing draft theme', async () => {
      // Create draft theme
      await prisma.menuTheme.create({
        data: {
          restaurantId: testRestaurant.id,
          primaryColor: '#ff5733',
          isDraft: true,
          publishedAt: null
        }
      });

      const response = await request(app)
        .post(`/api/restaurants/${testRestaurant.slug}/theme/publish`)
        .send({})
        .expect(200);

      expect(response.body.isDraft).toBe(false);
      expect(response.body.publishedAt).toBeTruthy();
      expect(response.body.primaryColor).toBe('#ff5733');

      // Verify in database
      const theme = await prisma.menuTheme.findUnique({
        where: { restaurantId: testRestaurant.id }
      });
      expect(theme.isDraft).toBe(false);
      expect(theme.publishedAt).toBeTruthy();
    });

    it('should publish theme with additional updates', async () => {
      // Create draft theme
      await prisma.menuTheme.create({
        data: {
          restaurantId: testRestaurant.id,
          primaryColor: '#667eea',
          isDraft: true,
          publishedAt: null
        }
      });

      const response = await request(app)
        .post(`/api/restaurants/${testRestaurant.slug}/theme/publish`)
        .send({
          primaryColor: '#ff0000',
          headingFont: 'Roboto'
        })
        .expect(200);

      expect(response.body).toMatchObject({
        primaryColor: '#ff0000',
        headingFont: 'Roboto',
        isDraft: false
      });
      expect(response.body.publishedAt).toBeTruthy();
    });

    it('should validate theme data before publishing', async () => {
      // Create draft theme
      await prisma.menuTheme.create({
        data: {
          restaurantId: testRestaurant.id,
          isDraft: true,
          publishedAt: null
        }
      });

      const response = await request(app)
        .post(`/api/restaurants/${testRestaurant.slug}/theme/publish`)
        .send({
          primaryColor: 'invalid-color'
        })
        .expect(400);

      expect(response.body.error).toBe('Validation failed');
    });

    it('should return 404 if no theme exists to publish', async () => {
      const response = await request(app)
        .post(`/api/restaurants/${testRestaurant.slug}/theme/publish`)
        .send({})
        .expect(404);

      expect(response.body.error).toBe('No theme found to publish');
    });

    it('should return 404 for non-existent restaurant', async () => {
      const response = await request(app)
        .post('/api/restaurants/non-existent-slug/theme/publish')
        .send({})
        .expect(404);

      expect(response.body.error).toBe('Restaurant not found');
    });

    it('should update publishedAt timestamp on publish', async () => {
      // Create draft theme
      const oldDate = new Date('2020-01-01');
      await prisma.menuTheme.create({
        data: {
          restaurantId: testRestaurant.id,
          isDraft: false,
          publishedAt: oldDate
        }
      });

      const response = await request(app)
        .post(`/api/restaurants/${testRestaurant.slug}/theme/publish`)
        .send({})
        .expect(200);

      expect(response.body.isDraft).toBe(false);
      expect(new Date(response.body.publishedAt).getTime()).toBeGreaterThan(oldDate.getTime());
    });
  });

  describe('Requirements Validation', () => {
    // Validates: Requirements 3.1, 3.2, 3.4
    it('should allow customization of color scheme, fonts, and layout style', async () => {
      const response = await request(app)
        .post(`/api/restaurants/${testRestaurant.slug}/theme`)
        .send({
          // Color scheme (Requirement 3.2)
          primaryColor: '#667eea',
          secondaryColor: '#764ba2',
          backgroundColor: '#ffffff',
          
          // Font choices (Requirement 3.3)
          headingFont: 'Montserrat',
          bodyFont: 'Open Sans',
          
          // Layout style (Requirement 3.4)
          layoutStyle: 'grid'
        })
        .expect(201);

      expect(response.body).toMatchObject({
        primaryColor: '#667eea',
        secondaryColor: '#764ba2',
        backgroundColor: '#ffffff',
        headingFont: 'Montserrat',
        bodyFont: 'Open Sans',
        layoutStyle: 'grid'
      });
    });

    // Validates: Requirements 3.5, 3.6, 3.7
    it('should support preview, save, and publish workflow', async () => {
      // Step 1: Save as preview (draft)
      const previewResponse = await request(app)
        .post(`/api/restaurants/${testRestaurant.slug}/theme/preview`)
        .send({
          primaryColor: '#ff5733',
          headingFont: 'Roboto'
        })
        .expect(200);

      expect(previewResponse.body.isDraft).toBe(true);
      expect(previewResponse.body.publishedAt).toBeNull();

      // Step 2: Publish the theme
      const publishResponse = await request(app)
        .post(`/api/restaurants/${testRestaurant.slug}/theme/publish`)
        .send({})
        .expect(200);

      expect(publishResponse.body.isDraft).toBe(false);
      expect(publishResponse.body.publishedAt).toBeTruthy();
      expect(publishResponse.body.primaryColor).toBe('#ff5733');
    });
  });
});
