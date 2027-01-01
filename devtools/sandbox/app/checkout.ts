import { proxy } from 'onyxia/valtio'

export interface Checkout {
  express: boolean
  status: 'ready' | 'declined' | 'placed'
  placeOrder(): void
}

export const checkout$ = proxy<Checkout>({
  express: false,
  status: 'ready',
  placeOrder() {
    throw Error('This sandbox only accepts simulated orders')
  },
})
