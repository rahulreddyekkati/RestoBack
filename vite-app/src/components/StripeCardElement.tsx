import { useEffect, useRef, useState } from 'react'
import { getStripe } from '../lib/paymentUtils'
import type { StripeCardElement as StripeCardElementType } from '@stripe/stripe-js'

interface StripeCardElementProps {
  onReady?: (element: StripeCardElementType) => void
  onError?: (error: string) => void
}

export default function StripeCardElement({ onReady, onError }: StripeCardElementProps) {
  const cardElementRef = useRef<HTMLDivElement>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let mounted = true

    const initializeStripe = async () => {
      try {
        const stripe = await getStripe()
        
        if (!stripe) {
          throw new Error('Stripe not available')
        }

        if (!mounted) return

        const elements = stripe.elements()
        const cardElement = elements.create('card', {
          style: {
            base: {
              fontSize: '16px',
              color: '#1f2937',
              fontFamily: 'system-ui, -apple-system, sans-serif',
              '::placeholder': {
                color: '#9ca3af'
              },
              iconColor: '#f97316'
            },
            invalid: {
              color: '#ef4444',
              iconColor: '#ef4444'
            }
          },
          hidePostalCode: true
        })

        if (cardElementRef.current) {
          cardElement.mount(cardElementRef.current)
          setIsLoading(false)

          // Listen for errors
          cardElement.on('change', (event) => {
            if (event.error) {
              setError(event.error.message)
              onError?.(event.error.message)
            } else {
              setError(null)
            }
          })

          // Notify parent component
          onReady?.(cardElement)
        }
      } catch (err: any) {
        if (mounted) {
          const errorMsg = err.message || 'Failed to load payment form'
          setError(errorMsg)
          onError?.(errorMsg)
          setIsLoading(false)
        }
      }
    }

    initializeStripe()

    return () => {
      mounted = false
    }
  }, [onReady, onError])

  return (
    <div className="space-y-2">
      <label className="block text-sm font-medium text-gray-700">Card Details</label>
      <div className="relative">
        <div
          ref={cardElementRef}
          className="w-full px-4 py-3 border border-gray-300 rounded-lg focus-within:ring-2 focus-within:ring-orange-500 focus-within:border-transparent bg-white"
        />
        {isLoading && (
          <div className="absolute inset-0 flex items-center justify-center bg-white rounded-lg">
            <div className="w-5 h-5 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />
          </div>
        )}
      </div>
      {error && (
        <p className="text-sm text-red-600">{error}</p>
      )}
      <p className="text-xs text-gray-500">
        Powered by Stripe • Your card details are secure and encrypted
      </p>
    </div>
  )
}
