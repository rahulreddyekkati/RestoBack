import { useState, useEffect, useCallback, useRef } from 'react'
import { apiClient, ApiResponse } from '../lib/apiClient'

interface UseApiQueryOptions<T> {
  url: string
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'
  data?: any
  enabled?: boolean
  refetchInterval?: number
  onSuccess?: (data: T) => void
  onError?: (error: any) => void
  validateResponse?: (data: any) => boolean
}

interface UseApiQueryResult<T> {
  data: T | null
  loading: boolean
  error: string | null
  refetch: () => Promise<void>
  reset: () => void
}

export function useApiQuery<T>(
  options: UseApiQueryOptions<T>
): UseApiQueryResult<T> {
  const [data, setData] = useState<T | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const abortControllerRef = useRef<AbortController | null>(null)
  const isMountedRef = useRef(true)

  const fetchData = useCallback(async () => {
    // Cancel previous request if still in flight
    if (abortControllerRef.current) {
      abortControllerRef.current.abort()
    }

    abortControllerRef.current = new AbortController()
    setLoading(true)
    setError(null)

    const response: ApiResponse<T> = await apiClient.request({
      method: options.method || 'GET',
      url: options.url,
      data: options.data,
      validateResponse: options.validateResponse
    })

    // Only update state if component is still mounted
    if (!isMountedRef.current) return

    if (response.success && response.data) {
      setData(response.data)
      setError(null)
      options.onSuccess?.(response.data)
    } else {
      setData(null)
      setError(response.error?.message || 'An error occurred')
      options.onError?.(response.error)
    }

    setLoading(false)
  }, [options.url, options.method, options.data])

  const reset = useCallback(() => {
    setData(null)
    setError(null)
    setLoading(false)
  }, [])

  useEffect(() => {
    isMountedRef.current = true

    if (options.enabled !== false) {
      fetchData()
    }

    // Set up refetch interval if specified
    let intervalId: NodeJS.Timeout | null = null
    if (options.refetchInterval && options.enabled !== false) {
      intervalId = setInterval(fetchData, options.refetchInterval)
    }

    return () => {
      isMountedRef.current = false
      if (abortControllerRef.current) {
        abortControllerRef.current.abort()
      }
      if (intervalId) {
        clearInterval(intervalId)
      }
    }
  }, [fetchData, options.enabled, options.refetchInterval])

  return {
    data,
    loading,
    error,
    refetch: fetchData,
    reset
  }
}
