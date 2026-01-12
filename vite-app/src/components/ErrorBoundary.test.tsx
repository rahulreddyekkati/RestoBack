import { describe, test, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import * as fc from 'fast-check'
import { ErrorBoundary } from './ErrorBoundary'
import { safeGet, safeMap } from '../lib/validators'

// Feature: error-handling-data-validation, Property 6: Render Function Safety
// For any component render function, when data properties are undefined or null,
// the component should render without crashing by using optional chaining and default values.

describe('ErrorBoundary - Render Function Safety', () => {
  test('Property 6: Render Function Safety - safe data access utilities handle undefined/null', () => {
    fc.assert(
      fc.property(
        fc.oneof(
          fc.constant(undefined),
          fc.constant(null),
          fc.object(),
          fc.array(fc.anything())
        ),
        fc.string(),
        fc.anything(),
        (data, path, defaultValue) => {
          // Test safeGet with various data types
          const result = safeGet(data, path, defaultValue)
          
          // Should never throw an error
          expect(() => safeGet(data, path, defaultValue)).not.toThrow()
          
          // Should return default value for undefined/null data
          if (data === undefined || data === null) {
            expect(result).toBe(defaultValue)
          }
        }
      ),
      { numRuns: 100 }
    )
  })

  test('Property 6: Render Function Safety - safe array operations handle undefined/null', () => {
    fc.assert(
      fc.property(
        fc.oneof(
          fc.constant(undefined),
          fc.constant(null),
          fc.array(fc.integer())
        ),
        (arr) => {
          // Test safeMap with various array types
          const result = safeMap(arr, (x) => x * 2)
          
          // Should never throw an error
          expect(() => safeMap(arr, (x) => x * 2)).not.toThrow()
          
          // Should return empty array for undefined/null
          if (arr === undefined || arr === null) {
            expect(result).toEqual([])
          } else {
            expect(result.length).toBe(arr.length)
          }
        }
      ),
      { numRuns: 100 }
    )
  })

  test('Property 6: Render Function Safety - ErrorBoundary renders without crashing', () => {
    fc.assert(
      fc.property(
        fc.oneof(
          fc.constant(undefined),
          fc.constant(null),
          fc.string(),
          fc.integer()
        ),
        (content) => {
          // ErrorBoundary should render children without crashing
          expect(() => {
            render(
              <ErrorBoundary>
                <div>{content !== null && content !== undefined ? String(content) : 'default'}</div>
              </ErrorBoundary>
            )
          }).not.toThrow()
        }
      ),
      { numRuns: 100 }
    )
  })

  test('Property 6: Render Function Safety - ErrorBoundary catches child component errors', () => {
    const ThrowingComponent = () => {
      throw new Error('Test error')
    }

    render(
      <ErrorBoundary>
        <ThrowingComponent />
      </ErrorBoundary>
    )

    // Should display error UI instead of crashing
    expect(screen.getByText('Something went wrong')).toBeDefined()
  })
})
