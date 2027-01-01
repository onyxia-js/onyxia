import { proxy } from 'onyxia/valtio'
import type { Checkout } from '../app/checkout'

export const checkout$ = proxy<Checkout>({
  express: false,
  status: 'ready',
  placeOrder() {
    checkout$.status = 'placed'
  },
})
