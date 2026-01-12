import { describe, test, expect } from 'vitest'
import { errorLogger } from './errorLogger'

// Feature: error-handling-data-validation, Property 17: Error Logging Completeness
// Feature: error-handling-data-validation, Property 18: Error Classification

describe('Error Logger - Property Tests', () => {
  beforeEach(() => {
    errorLogger.clearLogs()
  })

  test('Property 17: Error Logging Completeness - logs all error details', () => {
    const error = new Error('Test error')
    error.stack = 'Error stack trace'
    
    errorLogger.log(error, { userId: '123', action: 'test' })
    
    const logs = errorLogger.getLogs()
    expect(logs.length).toBe(1)
    expect(logs[0].message).toBe('Test error')
    expect(logs[0].stack).toBe('Error stack trace')
    expect(logs[0].context.userId).toBe('123')
    expect(logs[0].context.action).toBe('test')
  })

  test('Property 18: Error Classification - classifies expected vs unexpected errors', () => {
    const expectedError = { code: 'NOT_FOUND', message: '404 error' }
    const unexpectedError = { code: 'DATABASE_ERROR', message: '500 error' }
    
    errorLogger.log(expectedError)
    errorLogger.log(unexpectedError)
    
    const expectedLogs = errorLogger.getLogsByClassification('expected')
    const unexpectedLogs = errorLogger.getLogsByClassification('unexpected')
    
    expect(expectedLogs.length).toBe(1)
    expect(unexpectedLogs.length).toBe(1)
  })

  test('logs API request failures with context', () => {
    const error = new Error('API error')
    
    errorLogger.logApiError('/api/test', 'GET', 500, error, { restaurantId: '456' })
    
    const logs = errorLogger.getLogs()
    expect(logs[0].context.apiUrl).toBe('/api/test')
    expect(logs[0].context.apiMethod).toBe('GET')
    expect(logs[0].context.apiStatus).toBe(500)
  })

  test('logs user actions with context', () => {
    const error = new Error('User action error')
    
    errorLogger.logUserAction('place_order', error, { orderId: '789' })
    
    const logs = errorLogger.getLogs()
    expect(logs[0].context.userAction).toBe('place_order')
    expect(logs[0].context.orderId).toBe('789')
  })

  test('assigns correct severity levels', () => {
    const criticalError = new TypeError('Critical error')
    const highError = { status: 500, message: 'Server error' }
    const mediumError = { code: 'NETWORK_ERROR', message: 'Network error' }
    const lowError = { status: 404, message: 'Not found' }
    
    errorLogger.log(criticalError)
    errorLogger.log(highError)
    errorLogger.log(mediumError)
    errorLogger.log(lowError)
    
    const logs = errorLogger.getLogs()
    expect(logs[0].severity).toBe('critical')
    expect(logs[1].severity).toBe('high')
    expect(logs[2].severity).toBe('medium')
    expect(logs[3].severity).toBe('low')
  })

  test('maintains maximum log limit', () => {
    // Log more than maxLogs (100)
    for (let i = 0; i < 150; i++) {
      errorLogger.log(new Error(`Error ${i}`))
    }
    
    const logs = errorLogger.getLogs()
    expect(logs.length).toBeLessThanOrEqual(100)
  })
})
