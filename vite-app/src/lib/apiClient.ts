// API Client with built-in error handling, retries, and validation

export interface ApiResponse<T> {
  success: boolean
  data?: T
  error?: ApiError
}

export interface ApiError {
  message: string
  code: string
  status: number
  details?: any
}

interface RequestConfig {
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE'
  url: string
  data?: any
  headers?: Record<string, string>
  timeout?: number
  retries?: number
  validateResponse?: (data: any) => boolean
}

class ApiClient {
  private baseURL: string
  private defaultTimeout: number = 10000
  private maxRetries: number = 3
  
  constructor(baseURL: string) {
    this.baseURL = baseURL
  }
  
  async request<T>(config: RequestConfig): Promise<ApiResponse<T>> {
    const controller = new AbortController()
    const timeoutId = setTimeout(
      () => controller.abort(),
      config.timeout || this.defaultTimeout
    )
    
    try {
      const response = await this.fetchWithRetry(config, controller.signal)
      clearTimeout(timeoutId)
      
      // Handle HTTP error status codes
      if (!response.ok) {
        return this.handleHttpError(response)
      }
      
      // Parse and validate response
      const data = await response.json()
      
      // Optional response validation
      if (config.validateResponse && !config.validateResponse(data)) {
        return {
          success: false,
          error: {
            message: 'Invalid response format',
            code: 'INVALID_RESPONSE',
            status: 0
          }
        }
      }
      
      return { success: true, data }
      
    } catch (error) {
      clearTimeout(timeoutId)
      return this.handleRequestError(error)
    }
  }
  
  private async fetchWithRetry(
    config: RequestConfig,
    signal: AbortSignal,
    attempt: number = 0
  ): Promise<Response> {
    try {
      return await fetch(`${this.baseURL}${config.url}`, {
        method: config.method,
        headers: {
          'Content-Type': 'application/json',
          ...config.headers
        },
        body: config.data ? JSON.stringify(config.data) : undefined,
        signal
      })
    } catch (error) {
      const retries = config.retries ?? this.maxRetries
      
      // Retry on network errors (not on abort)
      if (attempt < retries && this.isRetryableError(error)) {
        const delay = Math.min(1000 * Math.pow(2, attempt), 10000)
        await new Promise(resolve => setTimeout(resolve, delay))
        return this.fetchWithRetry(config, signal, attempt + 1)
      }
      
      throw error
    }
  }
  
  private isRetryableError(error: any): boolean {
    // Retry on network errors, not on aborts or client errors
    return (
      error.name !== 'AbortError' &&
      (error.name === 'TypeError' || error.message.includes('fetch'))
    )
  }
  
  private async handleHttpError(response: Response): Promise<ApiResponse<never>> {
    let errorMessage = 'An error occurred'
    let errorCode = 'UNKNOWN_ERROR'
    
    try {
      const errorData = await response.json()
      errorMessage = errorData.error || errorData.message || errorMessage
      errorCode = errorData.code || errorCode
    } catch {
      // If response body is not JSON, use status text
      errorMessage = response.statusText || errorMessage
    }
    
    // Map HTTP status to user-friendly messages
    if (response.status === 404) {
      errorMessage = 'Resource not found'
      errorCode = 'NOT_FOUND'
    } else if (response.status === 401) {
      errorMessage = 'Authentication required'
      errorCode = 'UNAUTHORIZED'
    } else if (response.status === 403) {
      errorMessage = 'Access denied'
      errorCode = 'FORBIDDEN'
    } else if (response.status >= 500) {
      errorMessage = 'Server error. Please try again later.'
      errorCode = 'SERVER_ERROR'
    }
    
    return {
      success: false,
      error: {
        message: errorMessage,
        code: errorCode,
        status: response.status
      }
    }
  }
  
  private handleRequestError(error: any): ApiResponse<never> {
    if (error.name === 'AbortError') {
      return {
        success: false,
        error: {
          message: 'Request timeout. Please check your connection.',
          code: 'TIMEOUT',
          status: 0
        }
      }
    }
    
    // Network error
    return {
      success: false,
      error: {
        message: 'Network error. Please check your connection.',
        code: 'NETWORK_ERROR',
        status: 0
      }
    }
  }
}

export const apiClient = new ApiClient(
  import.meta.env.VITE_API_URL || 'http://localhost:5001'
)
