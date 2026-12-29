import { describe, it, expect, vi, afterEach } from 'vitest'
import { cleanup, render, screen, within, waitForElementToBeRemoved } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { CartProvider } from '../context/CartContext'
import { OrderProvider } from '../context/OrderContext'
import TablePage from '../pages/TablePage'

vi.mock('../services/api', () => ({
  fetchTable: vi.fn(async (id) => ({ id, label: `Table ${id}`, kind: 'table', seats: 4 })),
  getActiveOrderForTable: vi.fn(async () => null),
  getOrder: vi.fn(),
  submitOrder: vi.fn(),
}))

const renderTable = () =>
  render(
    <MemoryRouter initialEntries={['/table/2']}>
      <CartProvider>
        <OrderProvider>
          <Routes>
            <Route path="/table/:tableId" element={<TablePage />} />
          </Routes>
        </OrderProvider>
      </CartProvider>
    </MemoryRouter>,
  )

afterEach(cleanup)

describe('the customer menu', () => {
  it('says which table the customer is at', () => {
    renderTable()
    expect(screen.getByText('Table 2')).toBeInTheDocument()
  })

  it('search looks through every category, and clearing it brings the category back', async () => {
    const user = userEvent.setup()
    renderTable()
    expect(screen.queryByText('Coca-Cola')).toBeNull() // Pizza is selected

    await user.type(screen.getByRole('textbox', { name: /search food/i }), 'coca')
    expect(screen.getByText('Results')).toBeInTheDocument()
    expect(screen.getByText('Coca-Cola')).toBeInTheDocument()
    expect(screen.queryByText('Margherita')).toBeNull()

    await user.click(screen.getByRole('button', { name: /close search/i }))
    expect(screen.getByText('Margherita')).toBeInTheDocument()
    expect(screen.queryByText('Coca-Cola')).toBeNull()
  })

  it('"See all" lists every dish, "Show less" goes back', async () => {
    const user = userEvent.setup()
    renderTable()
    await user.click(screen.getByRole('button', { name: /see all/i }))
    expect(screen.getByText('40 dishes')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /show less/i }))
    expect(screen.getByText('10 dishes')).toBeInTheDocument()
  })

  it('tapping a picture opens the details; the chosen quantity goes to the cart', async () => {
    const user = userEvent.setup()
    renderTable()

    await user.click(screen.getByRole('button', { name: /see details of margherita/i }))
    const sheet = screen.getByRole('dialog', { name: 'Margherita' })
    await user.click(within(sheet).getByRole('button', { name: /one more/i }))
    await user.click(within(sheet).getByRole('button', { name: /add to cart.*900 DH/i }))
    await waitForElementToBeRemoved(() => screen.queryByRole('dialog', { name: 'Margherita' }))

    const bar = screen.getByTestId('cart-bar')
    expect(within(bar).getByText('2 items')).toBeInTheDocument()
    expect(within(bar).getByText('900 DH')).toBeInTheDocument()
  })

  it('an empty cart offers no "Place order" button', () => {
    renderTable()
    expect(screen.getByText('Your cart is empty')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^place order$/i })).toBeNull()
  })

  it('a dish can be removed from the open cart', async () => {
    const user = userEvent.setup()
    renderTable()
    await user.click(screen.getByRole('button', { name: /^add margherita$/i }))
    await user.click(screen.getByRole('button', { name: /open your order/i }))
    await user.click(screen.getByRole('button', { name: /remove margherita/i }))
    expect(screen.getByText('Your cart is empty')).toBeInTheDocument()
  })
})
