import { ReactNode } from 'react'

interface ErrorMessageProps {
  message: string
  title?: string
  icon?: ReactNode
  className?: string
}

export function ErrorMessage({ 
  message, 
  title = 'Error', 
  icon,
  className = '' 
}: ErrorMessageProps) {
  return (
    <div className={`bg-red-50 border border-red-200 rounded-lg p-4 ${className}`}>
      <div className="flex items-start gap-3">
        <div className="flex-shrink-0 text-2xl">
          {icon || '❌'}
        </div>
        <div className="flex-1">
          <h3 className="text-sm font-semibold text-red-800 mb-1">
            {title}
          </h3>
          <p className="text-sm text-red-700">
            {message}
          </p>
        </div>
      </div>
    </div>
  )
}
