import { createRef } from 'react'
import { TextInput } from 'onyxia/controls'
import { createButton, createControl } from 'onyxia/pandacss'
import { SmoothCorners } from 'onyxia/smooth-corners'

const recipe = (variants?: { tone?: 'quiet' | 'loud' }) => variants?.tone ?? 'quiet'
const Button = createButton(recipe)
const Input = createControl(TextInput, recipe)
const Submit = createButton('submit')
const Field = createControl(TextInput, 'field')
const ref = createRef<HTMLButtonElement>()

const inputRef = createRef<HTMLInputElement>()

export function Form() {
  // @ts-expect-error Only declared recipe values are allowed.
  const badButton = <Button variants={{ tone: 'other' }} />
  // @ts-expect-error Only declared recipe axes are allowed.
  const badInput = <Input label="Name" variants={{ size: 'lg' }} />
  // @ts-expect-error Static classes have no variants.
  const badSubmit = <Submit variants={{ tone: 'quiet' }} />
  // @ts-expect-error Static classes have no variants.
  const badField = <Field label="Name" variants={{ tone: 'quiet' }} />

  return (
    <SmoothCorners className="panel" corners={{ radius: 8, smoothing: 0.6 }}>
      <Button ref={ref} variants={{ tone: 'loud' }} />
      <Input ref={inputRef} label="Name" variants={{ tone: 'quiet' }} />
      <Submit ref={ref} type="submit" unstyled />
      <Field ref={inputRef} label="Name" className="extra" />
    </SmoothCorners>
  )
}
