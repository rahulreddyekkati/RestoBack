// Food emoji mapping system for diverse visual representation

export const FOOD_EMOJIS = {
  appetizers: ['🥗', '🍞', '🧀', '🥖', '🍤', '🥟', '🦑', '🧄', '🫛'],
  pasta: ['🍝', '🌶️', '🧈', '🥘', '🥟'],
  pizza: ['🍕', '🧀', '🌶️'],
  mains: ['🍕', '🍝', '🍗', '🍔', '🌮', '🍜', '🍛', '🥘', '🍖', '🥩', '🍊'],
  tacos: ['🌮', '🐟', '🥩', '🥬', '🍍'],
  rice: ['🍚', '🍱', '🍗', '🍛'],
  noodles: ['🍜', '🍝', '🍲', '🌶️'],
  desserts: ['🍰', '🧁', '🍮', '🍨', '🍪', '🍡', '🥭', '🍌', '🍩'],
  beverages: ['🥤', '🧃', '☕', '🍵', '🥛', '🧋', '🌺'],
  default: ['🍽️', '🍴', '🥄']
} as const;

/**
 * Get a food emoji based on category and index
 * @param category - The menu category name
 * @param index - The index of the item in the category (for variety)
 * @returns A food emoji string
 */
export function getFoodEmoji(category: string, index: number = 0): string {
  // Normalize category name to lowercase and remove special characters
  const normalizedCategory = category.toLowerCase().replace(/[^a-z]/g, '');
  
  // Find matching category in FOOD_EMOJIS
  const categoryKey = Object.keys(FOOD_EMOJIS).find(key => 
    normalizedCategory.includes(key) || key.includes(normalizedCategory)
  );
  
  // Get emoji array for category or use default
  const emojiArray = categoryKey 
    ? FOOD_EMOJIS[categoryKey as keyof typeof FOOD_EMOJIS]
    : FOOD_EMOJIS.default;
  
  // Use modulo to wrap around if index exceeds array length
  return emojiArray[index % emojiArray.length];
}

/**
 * Get dietary tag icon
 * @param tag - The dietary tag type
 * @returns An emoji representing the dietary restriction
 */
export function getDietaryIcon(tag: string): string {
  const icons: Record<string, string> = {
    vegetarian: '🌱',
    vegan: '🌿',
    'gluten-free': '🌾',
    'gluten free': '🌾',
    glutenfree: '🌾',
    spicy: '🌶️',
    hot: '🔥'
  };
  
  return icons[tag.toLowerCase()] || '';
}

/**
 * Get spice level emoji
 * @param level - Spice level (0-3)
 * @returns Emoji representation of spice level
 */
export function getSpiceEmoji(level: number): string {
  if (level <= 0) return '';
  if (level === 1) return '🌶️';
  if (level === 2) return '🌶️🌶️';
  return '🌶️🌶️🌶️';
}
