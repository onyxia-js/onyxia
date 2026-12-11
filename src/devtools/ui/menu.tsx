import {
  menu,
  type MenuContentProps,
  type MenuItemProps,
  type MenuOptions,
  type MenuTriggerProps,
} from '@ui-sdk/core/menu'

import type { ComponentProps, ReactElement, ReactNode } from 'react'
import { useId } from 'react'
import { createParts } from 'onyxia/ui-sdk/index.js'

const MenuParts = createParts(menu, {
  trigger: 'button',
  'context-trigger': 'div',
  content: 'div',
  item: 'button',
})

type ItemProps = Omit<
  MenuItemProps & ComponentProps<'button'>,
  'value' | 'onSelect'
> & {
  children?: ReactNode
  onClick?: () => void
}

function Item({ onClick, ...props }: ItemProps) {
  const value = useId()

  return <MenuParts.Item {...props} value={value} onSelect={onClick} />
}

function Root(props: MenuOptions & { children?: ReactNode }): ReactElement {
  return <MenuParts.Root {...props} />
}

function Trigger(
  props: MenuTriggerProps & ComponentProps<'button'>,
): ReactElement {
  return <MenuParts.Trigger {...props} />
}

function Popup(props: MenuContentProps & ComponentProps<'div'>): ReactElement {
  return <MenuParts.Content {...props} />
}

export const Menu: {
  Root: typeof Root
  Trigger: typeof Trigger
  Popup: typeof Popup
  Item: typeof Item
} = {
  Root,
  Trigger,
  Popup,
  Item,
}
