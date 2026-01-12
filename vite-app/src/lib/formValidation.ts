// Form validation utilities

export interface ValidationResult {
  isValid: boolean
  error?: string
}

// Validate required field
export function validateRequired(value: any): ValidationResult {
  if (value === null || value === undefined || value === '') {
    return { isValid: false, error: 'This field is required' }
  }
  if (typeof value === 'string' && value.trim() === '') {
    return { isValid: false, error: 'This field is required' }
  }
  return { isValid: true }
}

// Validate email format
export function validateEmail(email: string): ValidationResult {
  if (!email) {
    return { isValid: false, error: 'Email is required' }
  }
  
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  if (!emailRegex.test(email)) {
    return { isValid: false, error: 'Please enter a valid email address' }
  }
  
  return { isValid: true }
}

// Validate password strength
export function validatePassword(password: string): ValidationResult {
  if (!password) {
    return { isValid: false, error: 'Password is required' }
  }
  
  if (password.length < 8) {
    return { isValid: false, error: 'Password must be at least 8 characters long' }
  }
  
  if (!/[A-Z]/.test(password)) {
    return { isValid: false, error: 'Password must contain at least one uppercase letter' }
  }
  
  if (!/[a-z]/.test(password)) {
    return { isValid: false, error: 'Password must contain at least one lowercase letter' }
  }
  
  if (!/[0-9]/.test(password)) {
    return { isValid: false, error: 'Password must contain at least one number' }
  }
  
  return { isValid: true }
}

// Validate numeric range
export function validateRange(value: number, min: number, max: number): ValidationResult {
  if (isNaN(value)) {
    return { isValid: false, error: 'Please enter a valid number' }
  }
  
  if (value < min || value > max) {
    return { isValid: false, error: `Value must be between ${min} and ${max}` }
  }
  
  return { isValid: true }
}

// Validate phone number
export function validatePhone(phone: string): ValidationResult {
  if (!phone) {
    return { isValid: false, error: 'Phone number is required' }
  }
  
  const phoneRegex = /^[\d\s\-\+\(\)]+$/
  if (!phoneRegex.test(phone)) {
    return { isValid: false, error: 'Please enter a valid phone number' }
  }
  
  if (phone.replace(/\D/g, '').length < 10) {
    return { isValid: false, error: 'Phone number must be at least 10 digits' }
  }
  
  return { isValid: true }
}

// Validate URL
export function validateUrl(url: string): ValidationResult {
  if (!url) {
    return { isValid: false, error: 'URL is required' }
  }
  
  try {
    new URL(url)
    return { isValid: true }
  } catch {
    return { isValid: false, error: 'Please enter a valid URL' }
  }
}

// Validate minimum length
export function validateMinLength(value: string, minLength: number): ValidationResult {
  if (!value) {
    return { isValid: false, error: 'This field is required' }
  }
  
  if (value.length < minLength) {
    return { isValid: false, error: `Must be at least ${minLength} characters long` }
  }
  
  return { isValid: true }
}

// Validate maximum length
export function validateMaxLength(value: string, maxLength: number): ValidationResult {
  if (value && value.length > maxLength) {
    return { isValid: false, error: `Must be no more than ${maxLength} characters long` }
  }
  
  return { isValid: true }
}

// Validate match (e.g., password confirmation)
export function validateMatch(value1: string, value2: string, fieldName: string = 'field'): ValidationResult {
  if (value1 !== value2) {
    return { isValid: false, error: `${fieldName} does not match` }
  }
  
  return { isValid: true }
}
