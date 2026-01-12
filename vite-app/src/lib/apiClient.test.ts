import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import * as fc from 'fast-check'
import { apiClient, ApiResponse } from './apiClient'

describe('API Client', () => {
  let fetchMock: any

  beforeEach(() => {
    fetchMock = vi.fn()
    global.fetch = fetchMock
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  // Feature: error-handling-data-validation, Property 1: HTTP Status Code Handling
  describe('Property 1: HTTP status codes are categorized correctly', () => {
    it('should categorize HTTP status codes correctly across all valid codes', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 100, max: 599 }),
          async (statusCode) => {
            // Mock fetch to return the status code
            fetchMock.mockResolvedValueOnce({
              ok: statusCode >= 200 && statusCode < 300,
              status: statusCode,
              statusText: `Status ${statusCode}`,
              json: async () => ({ error: 'Test error' })
            })

            const response = await apiClient.request({
              method: 'GET',
              url: '/test',
              retries: 0
            })

            if (statusCode >= 200 && statusCode < 300) {
              // Success codes should succeed
              expect(response.success).toBe(true)
            } else if (statusCode === 404) {
              // 404 should be categorized as NOT_FOUND
              expect(response.success).toBe(false)
              expect(response.error?.code).toBe('NOT_FOUND')
              expect(response.error?.status).toBe(404)
            } else if (statusCode === 401) {
              // 401 should be categorized as UNAUTHORIZED
              expect(response.success).toBe(false)
              expect(response.error?.code).toBe('UNAUTHORIZED')
              expect(response.error?.status).toBe(401)
            } else if (statusCode === 403) {
              // 403 should be categorized as FORBIDDEN
              expect(response.success).toBe(false)
              expect(response.error?.code).toBe('FORBIDDEN')
              expect(response.error?.status).toBe(403)
            } else if (statusCode >= 500) {
              // 5xx should be categorized as SERVER_ERROR
              expect(response.success).toBe(false)
              expect(response.error?.code).toBe('SERVER_ERROR')
              expect(response.error?.status).toBe(statusCode)
            } else {
              // Other 4xx errors
              expect(response.success).toBe(false)
              expect(response.error?.status).toBe(statusCode)
            }
          }
        ),
        { numRuns: 100 }
      )
    })
  })

  // Feature: error-handling-data-validation, Property 3: JSON Parsing Error Handling
  describe('Property 3: JSON parsing errors are handled gracefully', () => {
    it('should handle malformed JSON without throwing', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.string(),
          async (malformedJson) => {
            // Mock fetch to return malformed JSON
            fetchMock.mockResolvedValueOnce({
              ok: true,
              status: 200,
              json: async () => {
                throw new SyntaxError('Unexpected token')
              }
            })

            const response = await apiClient.request({
              method: 'GET',
              url: '/test',
              retries: 0
            })

            // Should not throw, should return error response
            expect(response.success).toBe(false)
          }
        ),
        { numRuns: 50 }
      )
    })
  })

  // Unit tests for specific scenarios
  describe('HTTP Error Handling', () => {
    it('should handle 404 errors correctly', async () => {
      fetchMock.mockResolvedValueOnce({
        ok: false,
        status: 404,
        statusText: 'Not Found',
        json: async () => ({ error: 'Resource not found' })
      })

      const response = await apiClient.request({
        method: 'GET',
        url: '/test',
        retries: 0
      })

      expect(response.success).toBe(false)
      expect(response.error?.code).toBe('NOT_FOUND')
      expect(response.error?.message).toBe('Resource not found')
    })

    it('should handle 500 errors correctly', async () => {
      fetchMock.mockResolvedValueOnce({
        ok: false,
        status: 500,
        statusText: 'Internal Server Error',
        json: async () => ({ error: 'Server error' })
      })

      const response = await apiClient.request({
        method: 'GET',
        url: '/test',
        retries: 0
      })

      expect(response.success).toBe(false)
      expect(response.error?.code).toBe('SERVER_ERROR')
      expect(response.error?.message).toBe('Server error. Please try again later.')
    })
  })

  describe('Network Error Handling', () => {
    it('should handle network errors', async () => {
      fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))

      const response = await apiClient.request({
        method: 'GET',
        url: '/test',
        retries: 0
      })

      expect(response.success).toBe(false)
      expect(response.error?.code).toBe('NETWORK_ERROR')
    })

    it('should handle timeout errors', async () => {
      // Mock a slow request that will be aborted
      fetchMock.mockImplementationOnce(() => 
        new Promise((_, reject) => {
          setTimeout(() => {
            const error = new Error('The operation was aborted')
            error.name = 'AbortError'
            reject(error)
          }, 150)
        })
      )

      const response = await apiClient.request({
        method: 'GET',
        url: '/test',
        timeout: 100,
        retries: 0
      })

      expect(response.success).toBe(false)
      expect(response.error?.code).toBe('TIMEOUT')
    })
  })

  describe('Retry Logic', () => {
    it('should retry on network errors', async () => {
      fetchMock
        .mockRejectedValueOnce(new TypeError('Failed to fetch'))
        .mockRejectedValueOnce(new TypeError('Failed to fetch'))
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: async () => ({ data: 'success' })
        })

      const response = await apiClient.request({
        method: 'GET',
        url: '/test',
        retries: 2
      })

      expect(response.success).toBe(true)
      expect(fetchMock).toHaveBeenCalledTimes(3)
    })

    it('should not retry on 4xx errors', async () => {
      fetchMock.mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: async () => ({ error: 'Bad request' })
      })

      const response = await apiClient.request({
        method: 'GET',
        url: '/test',
        retries: 3
      })

      expect(response.success).toBe(false)
      expect(fetchMock).toHaveBeenCalledTimes(1)
    })
  })
})
