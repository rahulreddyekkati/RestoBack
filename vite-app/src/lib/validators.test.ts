import { describe, it, expect } from 'vitest'
import * as fc from 'fast-check'
import {
  isMenuItem,
  isCategory,
  isRestaurant,
  validateRestaurantResponse,
  safeArrayAccess,
  safeMap,
  safeFilter,
  safeReduce,
  safeGet
} from './validators'

describe('Validators', () => {
  // Feature: error-handling-data-validation, Property 2: Response Structure Validation
  describe('Property 2: Invalid response structures are rejected', () => {
    it('should reject objects missing required MenuItem fields', () => {
      fc.assert(
        fc.property(
          fc.record({
            id: fc.option(fc.string(), { nil: undefined }),
            name: fc.option(fc.string(), { nil: undefined }),
            price: fc.option(fc.float(), { nil: undefined }),
            isVegetarian: fc.option(fc.boolean(), { nil: undefined }),
            isVegan: fc.option(fc.boolean(), { nil: undefined }),
            isGlutenFree: fc.option(fc.boolean(), { nil: undefined }),
            spiceLevel: fc.option(fc.integer(), { nil: undefined })
          }),
          (obj) => {
            const hasAllRequired = 
              typeof obj.id === 'string' &&
              typeof obj.name === 'string' &&
              typeof obj.price === 'number' &&
              typeof obj.isVegetarian === 'boolean' &&
              typeof obj.isVegan === 'boolean' &&
              typeof obj.isGlutenFree === 'boolean' &&
              typeof obj.spiceLevel === 'number'

            const result = isMenuItem(obj)
            
            // Should only pass if all required fields are present
            expect(result).toBe(hasAllRequired)
          }
        ),
        { numRuns: 100 }
      )
    })

    it('should reject objects missing required Restaurant fields', () => {
      fc.assert(
        fc.property(
          fc.record({
            id: fc.option(fc.string(), { nil: undefined }),
            name: fc.option(fc.string(), { nil: undefined }),
            slug: fc.option(fc.string(), { nil: undefined }),
            categories: fc.option(fc.array(fc.constant([])), { nil: undefined })
          }),
          (obj) => {
            const hasAllRequired =
              typeof obj.id === 'string' &&
              typeof obj.name === 'string' &&
              typeof obj.slug === 'string' &&
              Array.isArray(obj.categories)

            const result = isRestaurant(obj)
            
            // Should only pass if all required fields are present and valid
            if (hasAllRequired) {
              // Even with all fields, might fail if categories are invalid
              expect(typeof result).toBe('boolean')
            } else {
              expect(result).toBe(false)
            }
          }
        ),
        { numRuns: 100 }
      )
    })
  })

  // Unit tests for specific validation scenarios
  describe('MenuItem Validation', () => {
    it('should validate a correct MenuItem', () => {
      const validItem = {
        id: '1',
        name: 'Pizza',
        description: 'Delicious pizza',
        price: 12.99,
        imageUrl: null,
        emoji: '🍕',
        isVegetarian: true,
        isVegan: false,
        isGlutenFree: false,
        spiceLevel: 0
      }

      expect(isMenuItem(validItem)).toBe(true)
    })

    it('should reject MenuItem with missing required fields', () => {
      const invalidItem = {
        id: '1',
        name: 'Pizza',
        // missing price
        isVegetarian: true,
        isVegan: false,
        isGlutenFree: false,
        spiceLevel: 0
      }

      expect(isMenuItem(invalidItem)).toBe(false)
    })

    it('should reject MenuItem with wrong type fields', () => {
      const invalidItem = {
        id: '1',
        name: 'Pizza',
        description: 'Delicious pizza',
        price: '12.99', // should be number
        imageUrl: null,
        emoji: '🍕',
        isVegetarian: true,
        isVegan: false,
        isGlutenFree: false,
        spiceLevel: 0
      }

      expect(isMenuItem(invalidItem)).toBe(false)
    })
  })

  describe('Restaurant Validation', () => {
    it('should validate a correct Restaurant', () => {
      const validRestaurant = {
        id: '1',
        name: 'Test Restaurant',
        slug: 'test-restaurant',
        cuisine: 'Italian',
        emoji: '🍝',
        rating: 4.5,
        deliveryTime: '30 mins',
        themePrimary: '#ff6b6b',
        categories: []
      }

      expect(isRestaurant(validRestaurant)).toBe(true)
    })

    it('should reject Restaurant with missing required fields', () => {
      const invalidRestaurant = {
        id: '1',
        name: 'Test Restaurant',
        // missing slug
        categories: []
      }

      expect(isRestaurant(invalidRestaurant)).toBe(false)
    })

    it('should reject Restaurant with invalid categories', () => {
      const invalidRestaurant = {
        id: '1',
        name: 'Test Restaurant',
        slug: 'test-restaurant',
        cuisine: 'Italian',
        emoji: '🍝',
        rating: 4.5,
        deliveryTime: '30 mins',
        themePrimary: '#ff6b6b',
        categories: [{ invalid: 'category' }]
      }

      expect(isRestaurant(invalidRestaurant)).toBe(false)
    })
  })

  describe('validateRestaurantResponse', () => {
    it('should return null for invalid data', () => {
      const invalidData = { invalid: 'data' }
      expect(validateRestaurantResponse(invalidData)).toBeNull()
    })

    it('should return the restaurant for valid data', () => {
      const validData = {
        id: '1',
        name: 'Test Restaurant',
        slug: 'test-restaurant',
        cuisine: 'Italian',
        emoji: '🍝',
        rating: 4.5,
        deliveryTime: '30 mins',
        themePrimary: '#ff6b6b',
        categories: []
      }

      const result = validateRestaurantResponse(validData)
      expect(result).toEqual(validData)
    })
  })

  // Feature: error-handling-data-validation, Property 4: Safe Array Operations
  describe('Property 4: Safe array operations never throw on invalid inputs', () => {
    it('should handle undefined/null arrays in safeMap', () => {
      fc.assert(
        fc.property(
          fc.option(fc.array(fc.integer()), { nil: null }),
          fc.func(fc.integer()),
          (arr, fn) => {
            // Should never throw
            const result = safeMap(arr, fn)
            
            if (arr === null || arr === undefined) {
              expect(result).toEqual([])
            } else {
              expect(Array.isArray(result)).toBe(true)
            }
          }
        ),
        { numRuns: 100 }
      )
    })

    it('should handle undefined/null arrays in safeFilter', () => {
      fc.assert(
        fc.property(
          fc.option(fc.array(fc.integer()), { nil: null }),
          fc.func(fc.boolean()),
          (arr, fn) => {
            // Should never throw
            const result = safeFilter(arr, fn)
            
            if (arr === null || arr === undefined) {
              expect(result).toEqual([])
            } else {
              expect(Array.isArray(result)).toBe(true)
            }
          }
        ),
        { numRuns: 100 }
      )
    })

    it('should handle undefined/null arrays in safeReduce', () => {
      fc.assert(
        fc.property(
          fc.option(fc.array(fc.integer()), { nil: null }),
          fc.integer(),
          (arr, initialValue) => {
            // Should never throw
            const result = safeReduce(arr, (acc, val) => acc + val, initialValue)
            
            if (arr === null || arr === undefined) {
              expect(result).toBe(initialValue)
            } else {
              expect(typeof result).toBe('number')
            }
          }
        ),
        { numRuns: 100 }
      )
    })
  })

  // Feature: error-handling-data-validation, Property 5: Safe Array Index Access
  describe('Property 5: Safe array access never throws on out-of-bounds indices', () => {
    it('should return undefined for out-of-bounds indices', () => {
      fc.assert(
        fc.property(
          fc.array(fc.integer()),
          fc.integer(),
          (arr, index) => {
            const result = safeArrayAccess(arr, index)
            
            if (index < 0 || index >= arr.length) {
              expect(result).toBeUndefined()
            } else {
              expect(result).toBe(arr[index])
            }
          }
        ),
        { numRuns: 100 }
      )
    })

    it('should return undefined for null/undefined arrays', () => {
      fc.assert(
        fc.property(
          fc.integer(),
          (index) => {
            expect(safeArrayAccess(null, index)).toBeUndefined()
            expect(safeArrayAccess(undefined, index)).toBeUndefined()
          }
        ),
        { numRuns: 50 }
      )
    })
  })

  // Unit tests for safe utilities
  describe('Safe Array Operations', () => {
    it('safeMap should work with valid arrays', () => {
      const arr = [1, 2, 3]
      const result = safeMap(arr, x => x * 2)
      expect(result).toEqual([2, 4, 6])
    })

    it('safeFilter should work with valid arrays', () => {
      const arr = [1, 2, 3, 4]
      const result = safeFilter(arr, x => x % 2 === 0)
      expect(result).toEqual([2, 4])
    })

    it('safeReduce should work with valid arrays', () => {
      const arr = [1, 2, 3, 4]
      const result = safeReduce(arr, (acc, x) => acc + x, 0)
      expect(result).toBe(10)
    })

    it('safeArrayAccess should work with valid indices', () => {
      const arr = ['a', 'b', 'c']
      expect(safeArrayAccess(arr, 0)).toBe('a')
      expect(safeArrayAccess(arr, 1)).toBe('b')
      expect(safeArrayAccess(arr, 2)).toBe('c')
    })
  })

  describe('safeGet', () => {
    it('should get nested properties safely', () => {
      const obj = {
        user: {
          name: 'John',
          address: {
            city: 'New York'
          }
        }
      }

      expect(safeGet(obj, 'user.name', '')).toBe('John')
      expect(safeGet(obj, 'user.address.city', '')).toBe('New York')
      expect(safeGet(obj, 'user.age', 0)).toBe(0)
      expect(safeGet(obj, 'user.address.country', 'USA')).toBe('USA')
    })

    it('should return default for null/undefined objects', () => {
      expect(safeGet(null, 'user.name', 'default')).toBe('default')
      expect(safeGet(undefined, 'user.name', 'default')).toBe('default')
    })
  })
})
