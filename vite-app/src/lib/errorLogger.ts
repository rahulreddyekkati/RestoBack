// Error logging utility with context capture

export interface ErrorContext {
  timestamp: string
  url: string
  userAgent: string
  userId?: string
  restaurantId?: string
  [key: string]: any
}

export interface ErrorLog {
  message: string
  stack?: string
  code?: string
  context: ErrorContext
  classification: 'expected' | 'unexpected'
  severity: 'low' | 'medium' | 'high' | 'critical'
}

class ErrorLogger {
  private logs: ErrorLog[] = []
  private maxLogs: number = 100

  private getContext(additionalContext?: Record<string, any>): ErrorContext {
    return {
      timestamp: new Date().toISOString(),
      url: window.location.href,
      userAgent: navigator.userAgent,
      ...additionalContext
    }
  }

  private classifyError(error: any): 'expected' | 'unexpected' {
    // Expected errors: 404, validation errors, user errors
    if (error.code === 'NOT_FOUND' || error.code === 'VALIDATION_ERROR') {
      return 'expected'
    }
    
    if (error.status === 404 || error.status === 400) {
      return 'expected'
    }

    // Unexpected errors: 500, network errors, crashes
    return 'unexpected'
  }

  private getSeverity(error: any): 'low' | 'medium' | 'high' | 'critical' {
    // Critical: System crashes, data loss
    if (error.name === 'TypeError' || error.name === 'ReferenceError') {
      return 'critical'
    }

    // High: 500 errors, database errors
    if (error.status >= 500 || error.code === 'DATABASE_ERROR') {
      return 'high'
    }

    // Medium: Network errors, timeouts
    if (error.code === 'NETWORK_ERROR' || error.code === 'TIMEOUT') {
      return 'medium'
    }

    // Low: 404, validation errors
    return 'low'
  }

  log(error: any, additionalContext?: Record<string, any>): void {
    const errorLog: ErrorLog = {
      message: error.message || String(error),
      stack: error.stack,
      code: error.code,
      context: this.getContext(additionalContext),
      classification: this.classifyError(error),
      severity: this.getSeverity(error)
    }

    this.logs.push(errorLog)

    // Keep only the last maxLogs entries
    if (this.logs.length > this.maxLogs) {
      this.logs = this.logs.slice(-this.maxLogs)
    }

    // Log to console in development
    if (process.env.NODE_ENV === 'development') {
      console.error('Error logged:', errorLog)
    }

    // In production, send to error monitoring service
    if (process.env.NODE_ENV === 'production') {
      this.sendToMonitoringService(errorLog)
    }
  }

  logApiError(
    url: string,
    method: string,
    status: number,
    error: any,
    additionalContext?: Record<string, any>
  ): void {
    this.log(error, {
      ...additionalContext,
      apiUrl: url,
      apiMethod: method,
      apiStatus: status
    })
  }

  logUserAction(
    action: string,
    error: any,
    additionalContext?: Record<string, any>
  ): void {
    this.log(error, {
      ...additionalContext,
      userAction: action
    })
  }

  getLogs(): ErrorLog[] {
    return [...this.logs]
  }

  getLogsByClassification(classification: 'expected' | 'unexpected'): ErrorLog[] {
    return this.logs.filter(log => log.classification === classification)
  }

  getLogsBySeverity(severity: 'low' | 'medium' | 'high' | 'critical'): ErrorLog[] {
    return this.logs.filter(log => log.severity === severity)
  }

  clearLogs(): void {
    this.logs = []
  }

  private sendToMonitoringService(errorLog: ErrorLog): void {
    // In production, send to error monitoring service (e.g., Sentry, LogRocket)
    // For now, just log to console
    console.error('Would send to monitoring service:', errorLog)
    
    // Example: Send to Sentry
    // if (window.Sentry) {
    //   window.Sentry.captureException(new Error(errorLog.message), {
    //     extra: errorLog.context,
    //     tags: {
    //       classification: errorLog.classification,
    //       severity: errorLog.severity
    //     }
    //   })
    // }
  }
}

// Export singleton instance
export const errorLogger = new ErrorLogger()

// Helper function to log errors
export function logError(error: any, context?: Record<string, any>): void {
  errorLogger.log(error, context)
}

// Helper function to log API errors
export function logApiError(
  url: string,
  method: string,
  status: number,
  error: any,
  context?: Record<string, any>
): void {
  errorLogger.logApiError(url, method, status, error, context)
}

// Helper function to log user action errors
export function logUserActionError(
  action: string,
  error: any,
  context?: Record<string, any>
): void {
  errorLogger.logUserAction(action, error, context)
}
