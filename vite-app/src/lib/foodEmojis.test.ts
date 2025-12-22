import { describe, it, expect } from 'vitest';
import { getFoodEmoji, getDietaryIcon, getSpiceEmoji, FOOD_EMOJIS } from './foodEmojis';

describe('getFoodEmoji', () => {
  it('should return correct emoji for appetizers category', () => {
    const emoji = getFoodEmoji('appetizers', 0);
    expect(FOOD_EMOJIS.appetizers).toContain(emoji);
  });

  it('should return correct emoji for pasta category', () => {
    const emoji = getFoodEmoji('pasta', 0);
    expect(FOOD_EMOJIS.pasta).toContain(emoji);
  });

  it('should return correct emoji for pizza category', () => {
    const emoji = getFoodEmoji('pizza', 0);
    expect(FOOD_EMOJIS.pizza).toContain(emoji);
  });

  it('should return correct emoji for desserts category', () => {
    const emoji = getFoodEmoji('desserts', 0);
    expect(FOOD_EMOJIS.desserts).toContain(emoji);
  });

  it('should return correct emoji for beverages category', () => {
    const emoji = getFoodEmoji('beverages', 0);
    expect(FOOD_EMOJIS.beverages).toContain(emoji);
  });

  it('should handle case-insensitive category names', () => {
    const emoji1 = getFoodEmoji('APPETIZERS', 0);
    const emoji2 = getFoodEmoji('Appetizers', 0);
    const emoji3 = getFoodEmoji('appetizers', 0);
    
    expect(FOOD_EMOJIS.appetizers).toContain(emoji1);
    expect(FOOD_EMOJIS.appetizers).toContain(emoji2);
    expect(FOOD_EMOJIS.appetizers).toContain(emoji3);
  });

  it('should handle category names with special characters', () => {
    const emoji = getFoodEmoji('Dim Sum & Starters', 0);
    // Should match 'appetizers' or return default
    expect(emoji).toBeTruthy();
  });

  it('should return default emoji for unknown category', () => {
    const emoji = getFoodEmoji('unknown-category', 0);
    expect(FOOD_EMOJIS.default).toContain(emoji);
  });

  it('should wrap around index using modulo for large indices', () => {
    const category = 'appetizers';
    const arrayLength = FOOD_EMOJIS.appetizers.length;
    
    const emoji1 = getFoodEmoji(category, 0);
    const emoji2 = getFoodEmoji(category, arrayLength);
    const emoji3 = getFoodEmoji(category, arrayLength * 2);
    
    // All should return the same emoji (index 0)
    expect(emoji1).toBe(emoji2);
    expect(emoji2).toBe(emoji3);
  });

  it('should return different emojis for different indices in same category', () => {
    const category = 'appetizers';
    const emoji1 = getFoodEmoji(category, 0);
    const emoji2 = getFoodEmoji(category, 1);
    
    // Should be different (unless category only has 1 emoji)
    if (FOOD_EMOJIS.appetizers.length > 1) {
      expect(emoji1).not.toBe(emoji2);
    }
  });

  it('should handle index 0 correctly', () => {
    const emoji = getFoodEmoji('appetizers', 0);
    expect(emoji).toBe(FOOD_EMOJIS.appetizers[0]);
  });

  it('should handle missing index parameter (defaults to 0)', () => {
    const emoji = getFoodEmoji('appetizers');
    expect(emoji).toBe(FOOD_EMOJIS.appetizers[0]);
  });
});

describe('getDietaryIcon', () => {
  it('should return correct icon for vegetarian', () => {
    expect(getDietaryIcon('vegetarian')).toBe('🌱');
  });

  it('should return correct icon for vegan', () => {
    expect(getDietaryIcon('vegan')).toBe('🌿');
  });

  it('should return correct icon for gluten-free with hyphen', () => {
    expect(getDietaryIcon('gluten-free')).toBe('🌾');
  });

  it('should return correct icon for gluten-free with space', () => {
    expect(getDietaryIcon('gluten free')).toBe('🌾');
  });

  it('should return correct icon for gluten-free without space', () => {
    expect(getDietaryIcon('glutenfree')).toBe('🌾');
  });

  it('should return correct icon for spicy', () => {
    expect(getDietaryIcon('spicy')).toBe('🌶️');
  });

  it('should return correct icon for hot', () => {
    expect(getDietaryIcon('hot')).toBe('🔥');
  });

  it('should handle case-insensitive tags', () => {
    expect(getDietaryIcon('VEGETARIAN')).toBe('🌱');
    expect(getDietaryIcon('Vegan')).toBe('🌿');
    expect(getDietaryIcon('SPICY')).toBe('🌶️');
  });

  it('should return empty string for unknown tag', () => {
    expect(getDietaryIcon('unknown')).toBe('');
  });

  it('should return empty string for empty tag', () => {
    expect(getDietaryIcon('')).toBe('');
  });
});

describe('getSpiceEmoji', () => {
  it('should return empty string for spice level 0', () => {
    expect(getSpiceEmoji(0)).toBe('');
  });

  it('should return one pepper for spice level 1', () => {
    expect(getSpiceEmoji(1)).toBe('🌶️');
  });

  it('should return two peppers for spice level 2', () => {
    expect(getSpiceEmoji(2)).toBe('🌶️🌶️');
  });

  it('should return three peppers for spice level 3', () => {
    expect(getSpiceEmoji(3)).toBe('🌶️🌶️🌶️');
  });

  it('should return three peppers for spice level greater than 3', () => {
    expect(getSpiceEmoji(4)).toBe('🌶️🌶️🌶️');
    expect(getSpiceEmoji(10)).toBe('🌶️🌶️🌶️');
  });

  it('should handle negative spice levels', () => {
    expect(getSpiceEmoji(-1)).toBe('');
  });
});
