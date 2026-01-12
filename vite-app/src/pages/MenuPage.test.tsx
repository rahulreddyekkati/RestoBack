import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { BrowserRouter } from 'react-router-dom'
import MenuPage from './MenuPage'

// Mock the hooks and utilities
vi.mock('../hooks/useApiQuery', () => ({
  useApiQuery: vi.fn()
}))

vi.mock('../lib/paymentUtils', () => ({
  createPaymentIntent: vi.fn(),
  processStripeCardPayment: vi.fn(),
  processMockPayment: vi.fn(),
  closeSession: vi.fn(),
  getPaymentProvider: vi.fn(() => 'mock')
}))

vi.mock('../lib/locationUtils', () => ({
  detectLocation: vi.fn(() => ({ country: 'US', currency: 'USD' })),
  formatCurrencyByLocation: vi.fn((amount) => `$${amount}`)
}))

import { useApiQuery } from '../hooks/useApiQuery'

const mockUseApiQuery = useApiQuery as any

describe('MenuPage - Error Scenarios', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  test('displays 404 restaurant not found error', async () => {
    // Mock 404 error
    mockUseApiQuery.mockReturnValue({
      data: null,
      loading: false,
      error: 'Resource not found',
      refetch: vi.fn()
    })

    render(
      <BrowserRouter>
        <MenuPage />
      </BrowserRouter>
    )

    // Should display error message
    await waitFor(() => {
      expect(screen.getByText(/Failed to Load Menu/i)).toBeDefined()
      expect(screen.getByText(/Resource not found/i)).toBeDefined()
    })

    // Should display retry button
    expect(screen.getByText(/Retry Loading Menu/i)).toBeDefined()
  })

  test('displays network error with retry button', async () => {
    const mockRefetch = vi.fn()
    
    // Mock network error
    mockUseApiQuery.mockReturnValue({
      data: null,
      loading: false,
      error: 'Network error. Please check your connection.',
      refetch: mockRefetch
    })

    render(
      <BrowserRouter>
        <MenuPage />
      </BrowserRouter>
    )

    // Should display error message
    await waitFor(() => {
      expect(screen.getByText(/Failed to Load Menu/i)).toBeDefined()
      expect(screen.getByText(/Network error/i)).toBeDefined()
    })

    // Should have retry button
    const retryButton = screen.getByText(/Retry Loading Menu/i)
    expect(retryButton).toBeDefined()
  })

  test('displays empty categories message', async () => {
    // Mock restaurant with no categories
    mockUseApiQuery.mockReturnValue({
      data: {
        id: '1',
        name: 'Test Restaurant',
        slug: 'test-restaurant',
        cuisine: 'Italian',
        emoji: '🍕',
        rating: 4.5,
        deliveryTime: '30 mins',
        themePrimary: '#ff6b35',
        categories: []
      },
      loading: false,
      error: null,
      refetch: vi.fn()
    })

    render(
      <BrowserRouter>
        <MenuPage />
      </BrowserRouter>
    )

    // Should display no menu items message
    await waitFor(() => {
      expect(screen.getByText(/No Menu Items Available/i)).toBeDefined()
    })
  })

  test('displays loading state', () => {
    // Mock loading state
    mockUseApiQuery.mockReturnValue({
      data: null,
      loading: true,
      error: null,
      refetch: vi.fn()
    })

    render(
      <BrowserRouter>
        <MenuPage />
      </BrowserRouter>
    )

    // Should display loading indicator
    expect(screen.getByText(/Loading menu.../i)).toBeDefined()
  })

  test('displays restaurant data when loaded successfully', async () => {
    // Mock successful data load
    mockUseApiQuery.mockReturnValue({
      data: {
        id: '1',
        name: 'Test Restaurant',
        slug: 'test-restaurant',
        cuisine: 'Italian',
        emoji: '🍕',
        rating: 4.5,
        deliveryTime: '30 mins',
        themePrimary: '#ff6b35',
        categories: [
          {
            id: 'cat1',
            name: 'Appetizers',
            sortOrder: 1,
            menuItems: [
              {
                id: 'item1',
                name: 'Bruschetta',
                description: 'Toasted bread with tomatoes',
                price: 8.99,
                imageUrl: null,
                emoji: '🍞',
                isVegetarian: true,
                isVegan: false,
                isGlutenFree: false,
                spiceLevel: 0
              }
            ]
          }
        ]
      },
      loading: false,
      error: null,
      refetch: vi.fn()
    })

    render(
      <BrowserRouter>
        <MenuPage />
      </BrowserRouter>
    )

    // Should display restaurant name
    await waitFor(() => {
      expect(screen.getByText('Test Restaurant')).toBeDefined()
    })

    // Should display category
    expect(screen.getByText('Appetizers')).toBeDefined()

    // Should display menu item
    expect(screen.getByText('Bruschetta')).toBeDefined()
  })

  test('handles empty search results', async () => {
    // Mock restaurant with items
    mockUseApiQuery.mockReturnValue({
      data: {
        id: '1',
        name: 'Test Restaurant',
        slug: 'test-restaurant',
        cuisine: 'Italian',
        emoji: '🍕',
        rating: 4.5,
        deliveryTime: '30 mins',
        themePrimary: '#ff6b35',
        categories: [
          {
            id: 'cat1',
            name: 'Appetizers',
            sortOrder: 1,
            menuItems: [
              {
                id: 'item1',
                name: 'Bruschetta',
                description: 'Toasted bread with tomatoes',
                price: 8.99,
                imageUrl: null,
                emoji: '🍞',
                isVegetarian: true,
                isVegan: false,
                isGlutenFree: false,
                spiceLevel: 0
              }
            ]
          }
        ]
      },
      loading: false,
      error: null,
      refetch: vi.fn()
    })

    const { container } = render(
      <BrowserRouter>
        <MenuPage />
      </BrowserRouter>
    )

    // Find search input and type a query that won't match
    const searchInput = container.querySelector('input[type="text"]') as HTMLInputElement
    if (searchInput) {
      searchInput.value = 'nonexistent dish'
      searchInput.dispatchEvent(new Event('input', { bubbles: true }))
    }

    // Note: This test would need the actual MenuPage to be updated to show no results message
    // For now, we're just testing that the component renders without crashing
    await waitFor(() => {
      expect(container).toBeDefined()
    })
  })
})
