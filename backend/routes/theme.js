const express = require('express');
const router = express.Router();

// Theme validation service
class ThemeService {
  // Validate color contrast
  validateContrast(foreground, background) {
    const ratio = this.calculateContrastRatio(foreground, background);
    return ratio >= 4.5;
  }
  
  // Calculate contrast ratio
  calculateContrastRatio(color1, color2) {
    const l1 = this.getLuminance(color1);
    const l2 = this.getLuminance(color2);
    const lighter = Math.max(l1, l2);
    const darker = Math.min(l1, l2);
    return (lighter + 0.05) / (darker + 0.05);
  }
  
  // Get relative luminance
  getLuminance(hexColor) {
    const rgb = this.hexToRgb(hexColor);
    if (!rgb) return 0;
    
    const [r, g, b] = rgb.map(val => {
      val = val / 255;
      return val <= 0.03928 
        ? val / 12.92 
        : Math.pow((val + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  
  // Convert hex to RGB
  hexToRgb(hex) {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result ? [
      parseInt(result[1], 16),
      parseInt(result[2], 16),
      parseInt(result[3], 16)
    ] : null;
  }
  
  // Validate hex color format
  isValidHexColor(color) {
    return /^#[0-9A-F]{6}$/i.test(color);
  }
  
  // Generate CSS variables from theme
  generateCSSVariables(theme) {
    return {
      '--color-primary': theme.primaryColor,
      '--color-secondary': theme.secondaryColor,
      '--color-background': theme.backgroundColor,
      '--color-text': theme.textColor,
      '--color-accent': theme.accentColor,
      '--font-heading': theme.headingFont,
      '--font-body': theme.bodyFont,
      '--border-radius': this.getBorderRadiusValue(theme.borderRadius)
    };
  }
  
  getBorderRadiusValue(size) {
    const values = {
      none: '0px',
      small: '4px',
      medium: '8px',
      large: '16px'
    };
    return values[size] || values.medium;
  }
}

const themeService = new ThemeService();

// Available fonts
const AVAILABLE_FONTS = [
  'Inter',
  'Roboto',
  'Open Sans',
  'Lato',
  'Montserrat',
  'Poppins',
  'Playfair Display',
  'Merriweather',
  'Raleway',
  'Ubuntu'
];

// Valid enum values
const VALID_FONT_SIZES = ['small', 'medium', 'large'];
const VALID_LAYOUT_STYLES = ['grid', 'list', 'card'];
const VALID_CARD_STYLES = ['modern', 'classic', 'minimal'];
const VALID_BORDER_RADIUS = ['none', 'small', 'medium', 'large'];
const VALID_LOGO_POSITIONS = ['left', 'center', 'right'];

// Validation helper
function validateThemeData(data) {
  const errors = [];

  // Validate colors if provided
  const colorFields = ['primaryColor', 'secondaryColor', 'backgroundColor', 'textColor', 'accentColor'];
  for (const field of colorFields) {
    if (data[field] && !themeService.isValidHexColor(data[field])) {
      errors.push(`Invalid color format for ${field}. Use hex format (#RRGGBB)`);
    }
  }

  // Validate contrast if both text and background colors are provided
  if (data.textColor && data.backgroundColor) {
    if (!themeService.validateContrast(data.textColor, data.backgroundColor)) {
      errors.push('Color combination does not meet accessibility requirements (minimum 4.5:1 contrast ratio)');
    }
  }

  // Validate fonts
  if (data.headingFont && !AVAILABLE_FONTS.includes(data.headingFont)) {
    errors.push(`Invalid heading font. Must be one of: ${AVAILABLE_FONTS.join(', ')}`);
  }
  if (data.bodyFont && !AVAILABLE_FONTS.includes(data.bodyFont)) {
    errors.push(`Invalid body font. Must be one of: ${AVAILABLE_FONTS.join(', ')}`);
  }

  // Validate font size
  if (data.fontSize && !VALID_FONT_SIZES.includes(data.fontSize)) {
    errors.push(`Invalid font size. Must be one of: ${VALID_FONT_SIZES.join(', ')}`);
  }

  // Validate layout style
  if (data.layoutStyle && !VALID_LAYOUT_STYLES.includes(data.layoutStyle)) {
    errors.push(`Invalid layout style. Must be one of: ${VALID_LAYOUT_STYLES.join(', ')}`);
  }

  // Validate card style
  if (data.cardStyle && !VALID_CARD_STYLES.includes(data.cardStyle)) {
    errors.push(`Invalid card style. Must be one of: ${VALID_CARD_STYLES.join(', ')}`);
  }

  // Validate border radius
  if (data.borderRadius && !VALID_BORDER_RADIUS.includes(data.borderRadius)) {
    errors.push(`Invalid border radius. Must be one of: ${VALID_BORDER_RADIUS.join(', ')}`);
  }

  // Validate logo position
  if (data.logoPosition && !VALID_LOGO_POSITIONS.includes(data.logoPosition)) {
    errors.push(`Invalid logo position. Must be one of: ${VALID_LOGO_POSITIONS.join(', ')}`);
  }

  // Validate showLogo
  if (data.showLogo !== undefined && typeof data.showLogo !== 'boolean') {
    errors.push('showLogo must be a boolean value');
  }

  return errors;
}

// GET /api/restaurants/:slug/theme - Get current theme
router.get('/restaurants/:slug/theme', async (req, res) => {
  try {
    const { slug } = req.params;
    const prisma = req.app.locals.prisma;

    // Find restaurant by slug
    const restaurant = await prisma.restaurant.findUnique({
      where: { slug },
      select: { id: true, name: true }
    });

    if (!restaurant) {
      return res.status(404).json({ error: 'Restaurant not found' });
    }

    // Get theme for restaurant
    let theme = await prisma.menuTheme.findUnique({
      where: { restaurantId: restaurant.id }
    });

    // If no theme exists, return default theme
    if (!theme) {
      theme = {
        restaurantId: restaurant.id,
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
        isDraft: false,
        publishedAt: null,
        createdAt: new Date(),
        updatedAt: new Date()
      };
    }

    res.json(theme);
  } catch (error) {
    console.error('Error fetching theme:', error);
    res.status(500).json({ error: 'Failed to fetch theme' });
  }
});

// POST /api/restaurants/:slug/theme - Create theme
router.post('/restaurants/:slug/theme', async (req, res) => {
  try {
    const { slug } = req.params;
    const prisma = req.app.locals.prisma;

    // Find restaurant by slug
    const restaurant = await prisma.restaurant.findUnique({
      where: { slug },
      select: { id: true, name: true }
    });

    if (!restaurant) {
      return res.status(404).json({ error: 'Restaurant not found' });
    }

    // Check if theme already exists
    const existingTheme = await prisma.menuTheme.findUnique({
      where: { restaurantId: restaurant.id }
    });

    if (existingTheme) {
      return res.status(400).json({ error: 'Theme already exists. Use PATCH to update.' });
    }

    // Validate theme data
    const validationErrors = validateThemeData(req.body);
    if (validationErrors.length > 0) {
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: validationErrors 
      });
    }

    // Create theme with provided data or defaults
    const themeData = {
      restaurantId: restaurant.id,
      primaryColor: req.body.primaryColor || '#667eea',
      secondaryColor: req.body.secondaryColor || '#764ba2',
      backgroundColor: req.body.backgroundColor || '#ffffff',
      textColor: req.body.textColor || '#333333',
      accentColor: req.body.accentColor || '#f59e0b',
      headingFont: req.body.headingFont || 'Inter',
      bodyFont: req.body.bodyFont || 'Inter',
      fontSize: req.body.fontSize || 'medium',
      layoutStyle: req.body.layoutStyle || 'grid',
      cardStyle: req.body.cardStyle || 'modern',
      borderRadius: req.body.borderRadius || 'medium',
      showLogo: req.body.showLogo !== undefined ? req.body.showLogo : true,
      logoPosition: req.body.logoPosition || 'center',
      isDraft: req.body.isDraft !== undefined ? req.body.isDraft : false,
      publishedAt: req.body.isDraft ? null : new Date()
    };

    const theme = await prisma.menuTheme.create({
      data: themeData
    });

    console.log(`✅ Theme created for restaurant: ${restaurant.name}`);

    res.status(201).json(theme);
  } catch (error) {
    console.error('Error creating theme:', error);
    res.status(500).json({ error: 'Failed to create theme' });
  }
});

// PATCH /api/restaurants/:slug/theme - Update theme
router.patch('/restaurants/:slug/theme', async (req, res) => {
  try {
    const { slug } = req.params;
    const prisma = req.app.locals.prisma;

    // Find restaurant by slug
    const restaurant = await prisma.restaurant.findUnique({
      where: { slug },
      select: { id: true, name: true }
    });

    if (!restaurant) {
      return res.status(404).json({ error: 'Restaurant not found' });
    }

    // Validate theme data
    const validationErrors = validateThemeData(req.body);
    if (validationErrors.length > 0) {
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: validationErrors 
      });
    }

    // Prepare update data (only include provided fields)
    const updateData = {};
    const allowedFields = [
      'primaryColor', 'secondaryColor', 'backgroundColor', 'textColor', 'accentColor',
      'headingFont', 'bodyFont', 'fontSize',
      'layoutStyle', 'cardStyle', 'borderRadius',
      'showLogo', 'logoPosition', 'isDraft'
    ];

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updateData[field] = req.body[field];
      }
    }

    // Update publishedAt if isDraft is being set to false
    if (req.body.isDraft === false) {
      updateData.publishedAt = new Date();
    } else if (req.body.isDraft === true) {
      updateData.publishedAt = null;
    }

    // Check if theme exists
    const existingTheme = await prisma.menuTheme.findUnique({
      where: { restaurantId: restaurant.id }
    });

    let theme;
    if (existingTheme) {
      // Update existing theme
      theme = await prisma.menuTheme.update({
        where: { restaurantId: restaurant.id },
        data: updateData
      });
      console.log(`✅ Theme updated for restaurant: ${restaurant.name}`);
    } else {
      // Create new theme if it doesn't exist
      const themeData = {
        restaurantId: restaurant.id,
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
        isDraft: false,
        publishedAt: new Date(),
        ...updateData
      };

      theme = await prisma.menuTheme.create({
        data: themeData
      });
      console.log(`✅ Theme created for restaurant: ${restaurant.name}`);
    }

    // Emit real-time event for theme update
    const io = req.app.locals.io;
    if (io) {
      io.to(`restaurant:${restaurant.id}`).emit('theme:updated', theme);
    }

    res.json(theme);
  } catch (error) {
    console.error('Error updating theme:', error);
    res.status(500).json({ error: 'Failed to update theme' });
  }
});

// POST /api/restaurants/:slug/theme/preview - Save theme as draft
router.post('/restaurants/:slug/theme/preview', async (req, res) => {
  try {
    const { slug } = req.params;
    const prisma = req.app.locals.prisma;

    // Find restaurant by slug
    const restaurant = await prisma.restaurant.findUnique({
      where: { slug },
      select: { id: true, name: true }
    });

    if (!restaurant) {
      return res.status(404).json({ error: 'Restaurant not found' });
    }

    // Validate theme data
    const validationErrors = validateThemeData(req.body);
    if (validationErrors.length > 0) {
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: validationErrors 
      });
    }

    // Prepare theme data with isDraft=true and no publishedAt
    const themeData = {
      restaurantId: restaurant.id,
      primaryColor: req.body.primaryColor || '#667eea',
      secondaryColor: req.body.secondaryColor || '#764ba2',
      backgroundColor: req.body.backgroundColor || '#ffffff',
      textColor: req.body.textColor || '#333333',
      accentColor: req.body.accentColor || '#f59e0b',
      headingFont: req.body.headingFont || 'Inter',
      bodyFont: req.body.bodyFont || 'Inter',
      fontSize: req.body.fontSize || 'medium',
      layoutStyle: req.body.layoutStyle || 'grid',
      cardStyle: req.body.cardStyle || 'modern',
      borderRadius: req.body.borderRadius || 'medium',
      showLogo: req.body.showLogo !== undefined ? req.body.showLogo : true,
      logoPosition: req.body.logoPosition || 'center',
      isDraft: true,
      publishedAt: null
    };

    // Check if theme exists
    const existingTheme = await prisma.menuTheme.findUnique({
      where: { restaurantId: restaurant.id }
    });

    let theme;
    if (existingTheme) {
      // Update existing theme as draft
      theme = await prisma.menuTheme.update({
        where: { restaurantId: restaurant.id },
        data: themeData
      });
      console.log(`📝 Theme draft saved for restaurant: ${restaurant.name}`);
    } else {
      // Create new theme as draft
      theme = await prisma.menuTheme.create({
        data: themeData
      });
      console.log(`📝 Theme draft created for restaurant: ${restaurant.name}`);
    }

    // Emit real-time event for preview update
    const io = req.app.locals.io;
    if (io) {
      io.to(`restaurant:${restaurant.id}`).emit('theme:preview-updated', theme);
    }

    res.json(theme);
  } catch (error) {
    console.error('Error saving theme preview:', error);
    res.status(500).json({ error: 'Failed to save theme preview' });
  }
});

// POST /api/restaurants/:slug/theme/publish - Publish theme
router.post('/restaurants/:slug/theme/publish', async (req, res) => {
  try {
    const { slug } = req.params;
    const prisma = req.app.locals.prisma;

    // Find restaurant by slug
    const restaurant = await prisma.restaurant.findUnique({
      where: { slug },
      select: { id: true, name: true }
    });

    if (!restaurant) {
      return res.status(404).json({ error: 'Restaurant not found' });
    }

    // Get existing theme
    const existingTheme = await prisma.menuTheme.findUnique({
      where: { restaurantId: restaurant.id }
    });

    if (!existingTheme) {
      return res.status(404).json({ error: 'No theme found to publish' });
    }

    // Validate theme data if provided in request body
    if (Object.keys(req.body).length > 0) {
      const validationErrors = validateThemeData(req.body);
      if (validationErrors.length > 0) {
        return res.status(400).json({ 
          error: 'Validation failed', 
          details: validationErrors 
        });
      }
    }

    // Prepare update data
    const updateData = {
      isDraft: false,
      publishedAt: new Date()
    };

    // Include any additional theme updates from request body
    const allowedFields = [
      'primaryColor', 'secondaryColor', 'backgroundColor', 'textColor', 'accentColor',
      'headingFont', 'bodyFont', 'fontSize',
      'layoutStyle', 'cardStyle', 'borderRadius',
      'showLogo', 'logoPosition'
    ];

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updateData[field] = req.body[field];
      }
    }

    // Update theme to published state
    const theme = await prisma.menuTheme.update({
      where: { restaurantId: restaurant.id },
      data: updateData
    });

    console.log(`✅ Theme published for restaurant: ${restaurant.name}`);

    // Emit real-time event for theme publication
    const io = req.app.locals.io;
    if (io) {
      io.to(`restaurant:${restaurant.id}`).emit('theme:published', theme);
    }

    res.json(theme);
  } catch (error) {
    console.error('Error publishing theme:', error);
    res.status(500).json({ error: 'Failed to publish theme' });
  }
});

// POST /api/restaurants/:slug/theme/reset - Reset to default theme
router.post('/restaurants/:slug/theme/reset', async (req, res) => {
  try {
    const { slug } = req.params;
    const prisma = req.app.locals.prisma;

    // Find restaurant by slug
    const restaurant = await prisma.restaurant.findUnique({
      where: { slug },
      select: { id: true, name: true }
    });

    if (!restaurant) {
      return res.status(404).json({ error: 'Restaurant not found' });
    }

    // Default theme data
    const defaultThemeData = {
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
      isDraft: false,
      publishedAt: new Date()
    };

    // Check if theme exists
    const existingTheme = await prisma.menuTheme.findUnique({
      where: { restaurantId: restaurant.id }
    });

    let theme;
    if (existingTheme) {
      // Update to default values
      theme = await prisma.menuTheme.update({
        where: { restaurantId: restaurant.id },
        data: defaultThemeData
      });
      console.log(`🔄 Theme reset to default for restaurant: ${restaurant.name}`);
    } else {
      // Create with default values
      theme = await prisma.menuTheme.create({
        data: {
          restaurantId: restaurant.id,
          ...defaultThemeData
        }
      });
      console.log(`✅ Default theme created for restaurant: ${restaurant.name}`);
    }

    // Emit real-time event for theme reset
    const io = req.app.locals.io;
    if (io) {
      io.to(`restaurant:${restaurant.id}`).emit('theme:reset', theme);
    }

    res.json(theme);
  } catch (error) {
    console.error('Error resetting theme:', error);
    res.status(500).json({ error: 'Failed to reset theme' });
  }
});

module.exports = router;
