// Type guards and validators for runtime data validation

export interface MenuItem {
  id: string
  name: string
  description: string | null
  price: number
  imageUrl: string | null
  emoji: string | null
  isVegetarian: boolean
  isVegan: boolean
  isGlutenFree: boolean
  spiceLevel: number
  isAvailable?: boolean
}

export interface Category {
  id: string
  name: string
  sortOrder: number
  menuItems: MenuItem[]
}

export interface Restaurant {
  id: string
  name: string
  slug: string
  cuisine: string | null
  emoji: string | null
  rating: number | null
  deliveryTime: string | null
  themePrimary: string | null
  categories: Category[]
}

// Type guard for MenuItem
export function isMenuItem(obj: any): obj is MenuItem {
  return (
    obj &&
    typeof obj === 'object' &&
    typeof obj.id === 'string' &&
    typeof obj.name === 'string' &&
    typeof obj.price === 'number' &&
    typeof obj.isVegetarian === 'boolean' &&
    typeof obj.isVegan === 'boolean' &&
    typeof obj.isGlutenFree === 'boolean' &&
    typeof obj.spiceLevel === 'number'
  )
}

// Type guard for Category
export function isCategory(obj: any): obj is Category {
  return (
    obj &&
    typeof obj === 'object' &&
    typeof obj.id === 'string' &&
    typeof obj.name === 'string' &&
    typeof obj.sortOrder === 'number' &&
    Array.isArray(obj.menuItems) &&
    obj.menuItems.every(isMenuItem)
  )
}

// Type guard for Restaurant
export function isRestaurant(obj: any): obj is Restaurant {
  return (
    obj &&
    typeof obj === 'object' &&
    typeof obj.id === 'string' &&
    typeof obj.name === 'string' &&
    typeof obj.slug === 'string' &&
    Array.isArray(obj.categories) &&
    obj.categories.every(isCategory)
  )
}

// Validate restaurant response
export function validateRestaurantResponse(data: any): Restaurant | null {
  if (!isRestaurant(data)) {
    console.error('Invalid restaurant data:', data)
    return null
  }
  return data
}

// Safe array access
export function safeArrayAccess<T>(arr: T[] | undefined | null, index: number): T | undefined {
  if (!arr || !Array.isArray(arr) || index < 0 || index >= arr.length) {
    return undefined
  }
  return arr[index]
}

// Safe array map
export function safeMap<T, U>(
  arr: T[] | undefined | null,
  fn: (item: T, index: number) => U
): U[] {
  if (!arr || !Array.isArray(arr)) {
    return []
  }
  return arr.map(fn)
}

// Safe array filter
export function safeFilter<T>(
  arr: T[] | undefined | null,
  fn: (item: T, index: number) => boolean
): T[] {
  if (!arr || !Array.isArray(arr)) {
    return []
  }
  return arr.filter(fn)
}

// Safe array reduce
export function safeReduce<T, U>(
  arr: T[] | undefined | null,
  fn: (acc: U, item: T, index: number) => U,
  initialValue: U
): U {
  if (!arr || !Array.isArray(arr)) {
    return initialValue
  }
  return arr.reduce(fn, initialValue)
}

// Safe property access with default value
export function safeGet<T>(obj: any, path: string, defaultValue: T): T {
  const keys = path.split('.')
  let result = obj
  
  for (const key of keys) {
    if (result === null || result === undefined || typeof result !== 'object') {
      return defaultValue
    }
    result = result[key]
  }
  
  return result !== undefined ? result : defaultValue
}
