// Error handling middleware for Express

class AppError extends Error {
  constructor(message, statusCode, code = 'UNKNOWN_ERROR') {
    super(message)
    this.statusCode = statusCode
    this.code = code
    this.isOperational = true
    Error.captureStackTrace(this, this.constructor)
  }
}

// Error handler middleware
function errorHandler(err, req, res, next) {
  let error = { ...err }
  error.message = err.message

  // Log error for debugging
  console.error('Error:', {
    message: err.message,
    stack: err.stack,
    url: req.url,
    method: req.method,
    body: req.body
  })

  // Prisma errors
  if (err.code === 'P2002') {
    error = new AppError('Duplicate entry', 409, 'DUPLICATE_ENTRY')
  } else if (err.code === 'P2025') {
    error = new AppError('Record not found', 404, 'NOT_FOUND')
  } else if (err.code?.startsWith('P')) {
    error = new AppError('Database error', 500, 'DATABASE_ERROR')
  }

  // Validation errors
  if (err.name === 'ValidationError') {
    const message = Object.values(err.errors).map(e => e.message).join(', ')
    error = new AppError(message, 400, 'VALIDATION_ERROR')
  }

  // JWT errors
  if (err.name === 'JsonWebTokenError') {
    error = new AppError('Invalid token', 401, 'INVALID_TOKEN')
  } else if (err.name === 'TokenExpiredError') {
    error = new AppError('Token expired', 401, 'TOKEN_EXPIRED')
  }

  // Default to 500 server error
  const statusCode = error.statusCode || 500
  const code = error.code || 'INTERNAL_ERROR'

  res.status(statusCode).json({
    success: false,
    error: error.message || 'Internal server error',
    code: code,
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  })
}

// Async handler wrapper to catch errors in async route handlers
function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next)
  }
}

module.exports = { AppError, errorHandler, asyncHandler }
