import { useEffect, useState } from 'react'

interface RazorpayCheckoutProps {
  orderId: string
  amount: number
  currency: string
  onSuccess: (paymentId: string) => void
  onError: (error: string) => void
  onDismiss: () => void
  customerEmail?: string
  customerName?: string
}

// Declare Razorpay on window
declare global {
  interface Window {
    Razorpay: any
  }
}

export default function RazorpayCheckout({
  orderId,
  amount,
  currency,
  onSuccess,
  onError,
  onDismiss,
  customerEmail,
  customerName
}: RazorpayCheckoutProps) {
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    // Load Razorpay script
    const script = document.createElement('script')
    script.src = 'https://checkout.razorpay.com/v1/checkout.js'
    script.async = true
    
    script.onload = () => {
      setIsLoading(false)
      openRazorpayCheckout()
    }
    
    script.onerror = () => {
      const errorMsg = 'Failed to load Razorpay checkout'
      setError(errorMsg)
      setIsLoading(false)
      onError(errorMsg)
    }

    document.body.appendChild(script)

    return () => {
      // Cleanup script on unmount
      if (document.body.contains(script)) {
        document.body.removeChild(script)
      }
    }
  }, [])

  const openRazorpayCheckout = () => {
    try {
      const razorpayKey = import.meta.env.VITE_RAZORPAY_KEY_ID

      if (!razorpayKey) {
        throw new Error('Razorpay key not configured')
      }

      const options = {
        key: razorpayKey,
        order_id: orderId,
        amount: amount * 100, // Convert to paise
        currency: currency.toUpperCase(),
        name: 'Restaurant Payment',
        description: 'Order Payment',
        image: '/logo.png', // Optional: Add your logo
        prefill: {
          email: customerEmail || '',
          name: customerName || ''
        },
        theme: {
          color: '#f97316' // Orange-500
        },
        handler: function (response: any) {
          // Payment successful
          onSuccess(response.razorpay_payment_id)
        },
        modal: {
          ondismiss: function () {
            // User closed the checkout
            onDismiss()
          },
          escape: true,
          backdropclose: true
        }
      }

      const razorpay = new window.Razorpay(options)
      
      razorpay.on('payment.failed', function (response: any) {
        const errorMsg = response.error?.description || 'Payment failed'
        onError(errorMsg)
      })

      razorpay.open()
    } catch (err: any) {
      const errorMsg = err.message || 'Failed to open Razorpay checkout'
      setError(errorMsg)
      onError(errorMsg)
    }
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-4">
        <div className="flex gap-3">
          <div className="text-red-500 text-xl">❌</div>
          <div>
            <div className="font-medium text-red-900 mb-1">Payment Error</div>
            <div className="text-sm text-red-700">{error}</div>
          </div>
        </div>
      </div>
    )
  }

  if (isLoading) {
    return (
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <div className="flex gap-3 items-center">
          <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
          <div>
            <div className="font-medium text-blue-900">Loading Razorpay...</div>
            <div className="text-sm text-blue-700">Please wait</div>
          </div>
        </div>
      </div>
    )
  }

  return null
}
