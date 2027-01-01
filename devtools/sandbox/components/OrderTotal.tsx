import { useSnapshot } from 'onyxia/valtio'
import { checkout$ } from '../app/checkout'
import styles from './order.module.css'

export function OrderTotal() {
  const state = useSnapshot(checkout$)

  return (
    <div className={styles.total}>
      {state.status === 'declined' && <span role="alert">Payment declined. Please try again.</span>}
      <strong>Total {state.express ? '$96.00' : '$84.00'}</strong>
      <button
        type="button"
        onClick={() => checkout$.placeOrder()}
        disabled={state.status === 'placed'}
      >
        {state.status === 'placed'
          ? 'Order placed'
          : state.status === 'declined'
            ? 'Try again'
            : 'Place order'}
      </button>
    </div>
  )
}
