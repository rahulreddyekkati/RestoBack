// Unit tests for error handling middleware
const { AppError, errorHandler, asyncHandler } = require('./errorHandler')

describe('Error Handler Middleware', () => {
  let req, res, next

  beforeEach(() => {
    req = {
      url: '/test',
      method: 'GET',
      body: {}
    }
    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn()
    }
    next = jest.fn()
    console.error = jest.fn() // Mock console.error
  })

  test('handles Prisma P2002 duplicate entry error', () => {
    const error = new Error('Unique constraint failed')
    error.code = 'P2002'

    errorHandler(error, req, res, next)

    expect(res.status).toHaveBeenCalledWith(409)
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      error: 'Duplicate entry',
      code: 'DUPLICATE_ENTRY'
    })
  })

  test('handles Prisma P2025 record not found error', () => {
    const error = new Error('Record not found')
    error.code = 'P2025'

    errorHandler(error, req, res, next)

    expect(res.status).toHaveBeenCalledWith(404)
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      error: 'Record not found',
      code: 'NOT_FOUND'
    })
  })

  test('handles generic Prisma errors', () => {
    const error = new Error('Database error')
    error.code = 'P1001'

    errorHandler(error, req, res, next)

    expect(res.status).toHaveBeenCalledWith(500)
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      error: 'Database error',
      code: 'DATABASE_ERROR'
    })
  })

  test('handles validation errors', () => {
    const error = new Error('Validation failed')
    error.name = 'ValidationError'
    error.errors = {
      field1: { message: 'Field 1 is required' },
      field2: { message: 'Field 2 is invalid' }
    }

    errorHandler(error, req, res, next)

    expect(res.status).toHaveBeenCalledWith(400)
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        code: 'VALIDATION_ERROR'
      })
    )
  })

  test('handles JWT errors', () => {
    const error = new Error('Invalid token')
    error.name = 'JsonWebTokenError'

    errorHandler(error, req, res, next)

    expect(res.status).toHaveBeenCalledWith(401)
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      error: 'Invalid token',
      code: 'INVALID_TOKEN'
    })
  })

  test('handles expired token errors', () => {
    const error = new Error('Token expired')
    error.name = 'TokenExpiredError'

    errorHandler(error, req, res, next)

    expect(res.status).toHaveBeenCalledWith(401)
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      error: 'Token expired',
      code: 'TOKEN_EXPIRED'
    })
  })

  test('handles generic errors with default 500 status', () => {
    const error = new Error('Something went wrong')

    errorHandler(error, req, res, next)

    expect(res.status).toHaveBeenCalledWith(500)
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        error: 'Something went wrong',
        code: 'INTERNAL_ERROR'
      })
    )
  })

  test('includes stack trace in development mode', () => {
    process.env.NODE_ENV = 'development'
    const error = new Error('Test error')

    errorHandler(error, req, res, next)

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        stack: expect.any(String)
      })
    )

    delete process.env.NODE_ENV
  })

  test('does not include stack trace in production mode', () => {
    process.env.NODE_ENV = 'production'
    const error = new Error('Test error')

    errorHandler(error, req, res, next)

    expect(res.json).toHaveBeenCalledWith(
      expect.not.objectContaining({
        stack: expect.any(String)
      })
    )

    delete process.env.NODE_ENV
  })

  test('AppError creates operational error with correct properties', () => {
    const error = new AppError('Test error', 400, 'TEST_ERROR')

    expect(error.message).toBe('Test error')
    expect(error.statusCode).toBe(400)
    expect(error.code).toBe('TEST_ERROR')
    expect(error.isOperational).toBe(true)
  })

  test('asyncHandler catches async errors', async () => {
    const asyncFn = async (req, res, next) => {
      throw new Error('Async error')
    }

    const wrappedFn = asyncHandler(asyncFn)
    await wrappedFn(req, res, next)

    expect(next).toHaveBeenCalledWith(expect.any(Error))
  })

  test('asyncHandler passes through successful async operations', async () => {
    const asyncFn = async (req, res, next) => {
      res.json({ success: true })
    }

    const wrappedFn = asyncHandler(asyncFn)
    await wrappedFn(req, res, next)

    expect(res.json).toHaveBeenCalledWith({ success: true })
    expect(next).not.toHaveBeenCalled()
  })

  test('logs error details', () => {
    const error = new Error('Test error')
    error.stack = 'Error stack trace'

    errorHandler(error, req, res, next)

    expect(console.error).toHaveBeenCalledWith(
      'Error:',
      expect.objectContaining({
        message: 'Test error',
        stack: 'Error stack trace',
        url: '/test',
        method: 'GET'
      })
    )
  })
})
