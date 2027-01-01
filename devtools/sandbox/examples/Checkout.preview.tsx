import { useEffect, useState } from 'react'
import { usePreview } from '@onyxia-js/devtools/preview'
import { useSnapshot } from 'onyxia/valtio'
import { checkout$ } from '../app/checkout'
import { OrderTotal } from '../components/OrderTotal'
import styles from './checkout.module.css'

function Order({ sheet }: { sheet: boolean }) {
  const scope = usePreview()
  const state = useSnapshot(checkout$)
  const [open, show] = useState(sheet)
  const [draft, choose] = useState(false)

  useEffect(
    () =>
      scope.register('Decline payment', () => {
        checkout$.status = 'declined'
      }),
    [scope],
  )

  useEffect(() => scope.log('Payment ' + state.status), [scope, state.status])

  function apply(express: boolean) {
    checkout$.express = express
    scope.log(express ? 'Express shipping' : 'Standard shipping')
    show(false)
  }

  const options = (
    <div data-preview-component="ShippingOptions" className={styles.choices}>
      {[false, true].map((express) => (
        <button
          key={String(express)}
          type="button"
          aria-pressed={(sheet ? draft : state.express) === express}
          onClick={() => (sheet ? choose(express) : apply(express))}
        >
          {express ? 'Express shipping · $12' : 'Standard shipping · Free'}
        </button>
      ))}
    </div>
  )

  return (
    <section className={styles.order}>
      <h1>Checkout</h1>
      <div className={styles.product} data-preview-component="OrderItem">
        <div className={styles.art} />
        <div>
          <strong>Low Tide</strong>
          <p>Fine art print, 30 × 40 cm</p>
          <p>Natural oak frame</p>$84.00
        </div>
      </div>
      <strong>Delivery method</strong>
      {sheet ? (
        <button
          type="button"
          onClick={() => {
            choose(state.express)
            show(true)
          }}
        >
          {state.express ? 'Express shipping' : 'Standard shipping'} · Change
        </button>
      ) : (
        options
      )}
      <div className={styles.summary} data-preview-component="OrderTotal">
        <OrderTotal />
      </div>
      {open && (
        <div className={styles.overlay}>
          <div className={styles.sheet} data-preview-component="DeliverySheet">
            <strong>Delivery method</strong>
            {options}
            <button type="button" onClick={() => apply(draft)}>
              Apply selection
            </button>
            <button type="button" onClick={() => show(false)}>
              Cancel
            </button>
          </div>
        </div>
      )}
    </section>
  )
}

export function Inline() {
  return <Order sheet={false} />
}

export function Sheet() {
  return <Order sheet />
}
