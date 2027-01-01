import { type ReactNode, type Ref, useLayoutEffect, useRef } from 'react'
import { useSelect } from 'onyxia/controls'
import { composeProps } from 'onyxia/polish'
import { cx } from 'onyxia/cx'
import { Icon } from './Icon.js'
import styles from './devtools.module.css'

interface MenuAction {
  label: string
  ariaLabel?: string
  run(): void
  content?: ReactNode
  current?: boolean
}

/** Keep command menus in the inspector, using the same focus and keyboard model as choices. */
export function Menu({
  ref,
  label,
  children,
  actions,
  align = 'end',
  above = false,
  compact = false,
}: {
  ref?: Ref<HTMLButtonElement>
  label: string
  children: ReactNode
  actions: MenuAction[]
  align?: 'start' | 'end'
  above?: boolean
  compact?: boolean
}) {
  const list = useRef<HTMLDivElement>(null)
  const current = actions.findIndex((action) => action.current)
  const menu = useSelect({
    label,
    presentation: 'popover',
    value: current < 0 ? null : String(current),
    options: actions.map(({ label }, index) => ({ label, value: String(index) })),
    onValueChange: (index) => actions[Number(index)]?.run(),
  })

  useLayoutEffect(() => {
    if (menu.open) {
      list.current?.focus()
    }
  }, [menu.open])

  return (
    <fieldset
      {...menu.rootProps}
      aria-labelledby={undefined}
      className={cx(styles.choice, styles.commandMenu)}
    >
      <button
        {...composeProps(menu.triggerProps, { ref })}
        role="button"
        aria-activedescendant={undefined}
        aria-haspopup="menu"
        aria-labelledby={undefined}
        aria-label={label}
        className={cx(styles.button, compact && styles.iconButton)}
      >
        {children}
      </button>
      {menu.open && (
        <div
          {...menu.listProps}
          role="menu"
          ref={list}
          tabIndex={-1}
          aria-activedescendant={menu.triggerProps['aria-activedescendant']}
          onKeyDown={menu.triggerProps.onKeyDown}
          aria-label={label}
          aria-labelledby={undefined}
          className={cx(
            styles.menu,
            styles.choiceList,
            align === 'start' && styles.menuStart,
            above && styles.choiceAbove,
          )}
        >
          {menu.rows.map((row, index) => {
            const action = actions[index]

            return (
              <button
                key={row.key}
                {...row.props}
                role="menuitem"
                aria-selected={undefined}
                aria-current={action.current}
                aria-label={action.ariaLabel ?? action.label}
                className={cx(styles.button, styles.menuItem)}
              >
                {action.content ?? action.label}
                {action.current && <Icon name="check" />}
              </button>
            )
          })}
        </div>
      )}
    </fieldset>
  )
}
