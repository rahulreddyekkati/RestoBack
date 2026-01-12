import { useState, useCallback } from 'react'
import type { ValidationResult } from '../lib/formValidation'

export interface FieldValidation {
  validate: (value: any) => ValidationResult
  required?: boolean
}

export interface FormValidationConfig {
  [fieldName: string]: FieldValidation
}

export interface FormErrors {
  [fieldName: string]: string | undefined
}

export interface UseFormValidationResult {
  errors: FormErrors
  validateField: (fieldName: string, value: any) => boolean
  validateForm: (values: Record<string, any>) => boolean
  clearError: (fieldName: string) => void
  clearAllErrors: () => void
  hasErrors: boolean
}

export function useFormValidation(config: FormValidationConfig): UseFormValidationResult {
  const [errors, setErrors] = useState<FormErrors>({})

  const validateField = useCallback((fieldName: string, value: any): boolean => {
    const fieldConfig = config[fieldName]
    if (!fieldConfig) return true

    const result = fieldConfig.validate(value)
    
    setErrors(prev => ({
      ...prev,
      [fieldName]: result.isValid ? undefined : result.error
    }))

    return result.isValid
  }, [config])

  const validateForm = useCallback((values: Record<string, any>): boolean => {
    const newErrors: FormErrors = {}
    let isValid = true

    Object.keys(config).forEach(fieldName => {
      const fieldConfig = config[fieldName]
      const value = values[fieldName]
      
      const result = fieldConfig.validate(value)
      if (!result.isValid) {
        newErrors[fieldName] = result.error
        isValid = false
      }
    })

    setErrors(newErrors)
    return isValid
  }, [config])

  const clearError = useCallback((fieldName: string) => {
    setErrors(prev => {
      const newErrors = { ...prev }
      delete newErrors[fieldName]
      return newErrors
    })
  }, [])

  const clearAllErrors = useCallback(() => {
    setErrors({})
  }, [])

  const hasErrors = Object.values(errors).some(error => error !== undefined)

  return {
    errors,
    validateField,
    validateForm,
    clearError,
    clearAllErrors,
    hasErrors
  }
}
