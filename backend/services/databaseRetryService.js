/**
 * Database Retry Service
 * 
 * Provides retry logic for database operations with exponential backoff
 * to handle transient failures and improve reliability.
 */

class DatabaseRetryService {
  constructor(maxRetries = 3, initialDelay = 1000) {
    this.maxRetries = maxRetries;
    this.initialDelay = initialDelay;
  }

  /**
   * Execute a database operation with retry logic
   * 
   * @param {Function} operation - Async function to execute
   * @param {string} operationName - Name of the operation for logging
   * @returns {Promise} Result of the operation
   */
  async executeWithRetry(operation, operationName = 'database operation') {
    let lastError;
    
    for (let attempt = 1; attempt <= this.maxRetries; attempt++) {
      try {
        const result = await operation();
        
        if (attempt > 1) {
          console.log(`✅ ${operationName} succeeded on attempt ${attempt}`);
        }
        
        return result;
      } catch (error) {
        lastError = error;
        
        // Check if error is retryable
        if (!this.isRetryableError(error)) {
          console.error(`❌ ${operationName} failed with non-retryable error:`, error.message);
          throw error;
        }
        
        if (attempt < this.maxRetries) {
          const delay = this.calculateDelay(attempt);
          console.warn(`⚠️ ${operationName} failed on attempt ${attempt}, retrying in ${delay}ms...`);
          await this.sleep(delay);
        } else {
          console.error(`❌ ${operationName} failed after ${this.maxRetries} attempts`);
        }
      }
    }
    
    throw lastError;
  }

  /**
   * Check if an error is retryable
   * 
   * @param {Error} error - The error to check
   * @returns {boolean} True if the error is retryable
   */
  isRetryableError(error) {
    // Retryable error codes
    const retryableCodes = [
      'P2024', // Timed out fetching a new connection from the connection pool
      'P2034', // Transaction failed due to a write conflict or a deadlock
      'P1001', // Can't reach database server
      'P1002', // The database server was reached but timed out
      'P1008', // Operations timed out
      'P1017', // Server has closed the connection
    ];

    // Check Prisma error codes
    if (error.code && retryableCodes.includes(error.code)) {
      return true;
    }

    // Check for connection errors
    if (error.message) {
      const retryableMessages = [
        'connection',
        'timeout',
        'ECONNREFUSED',
        'ETIMEDOUT',
        'ENOTFOUND',
        'deadlock',
        'lock timeout'
      ];

      const message = error.message.toLowerCase();
      return retryableMessages.some(msg => message.includes(msg));
    }

    return false;
  }

  /**
   * Calculate delay for exponential backoff
   * 
   * @param {number} attempt - Current attempt number
   * @returns {number} Delay in milliseconds
   */
  calculateDelay(attempt) {
    // Exponential backoff: initialDelay * 2^(attempt-1)
    // With jitter to prevent thundering herd
    const exponentialDelay = this.initialDelay * Math.pow(2, attempt - 1);
    const jitter = Math.random() * 0.3 * exponentialDelay; // 0-30% jitter
    return Math.min(exponentialDelay + jitter, 10000); // Cap at 10 seconds
  }

  /**
   * Sleep for specified milliseconds
   * 
   * @param {number} ms - Milliseconds to sleep
   * @returns {Promise} Promise that resolves after delay
   */
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Wrap Prisma client methods with retry logic
   * 
   * @param {Object} prisma - Prisma client instance
   * @returns {Object} Wrapped Prisma client
   */
  wrapPrismaClient(prisma) {
    const self = this;
    
    // Create a proxy for each model
    const wrappedPrisma = {};
    
    for (const modelName of Object.keys(prisma).filter(key => 
      typeof prisma[key] === 'object' && 
      prisma[key] !== null &&
      !key.startsWith('_') &&
      !key.startsWith('$')
    )) {
      wrappedPrisma[modelName] = new Proxy(prisma[modelName], {
        get(target, prop) {
          const original = target[prop];
          
          // Only wrap async methods
          if (typeof original === 'function') {
            return function(...args) {
              const result = original.apply(target, args);
              
              // If it's a promise, wrap with retry
              if (result && typeof result.then === 'function') {
                return self.executeWithRetry(
                  () => original.apply(target, args),
                  `${modelName}.${String(prop)}`
                );
              }
              
              return result;
            };
          }
          
          return original;
        }
      });
    }
    
    // Copy over special methods
    wrappedPrisma.$connect = prisma.$connect.bind(prisma);
    wrappedPrisma.$disconnect = prisma.$disconnect.bind(prisma);
    wrappedPrisma.$transaction = prisma.$transaction.bind(prisma);
    wrappedPrisma.$executeRaw = prisma.$executeRaw.bind(prisma);
    wrappedPrisma.$queryRaw = prisma.$queryRaw.bind(prisma);
    
    return wrappedPrisma;
  }
}

module.exports = DatabaseRetryService;
