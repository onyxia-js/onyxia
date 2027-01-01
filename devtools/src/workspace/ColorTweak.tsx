import { Popover as PopoverParts } from 'one/ui'
import { One } from 'one'
import { useEffect, useRef, useState } from 'react'
import {
  ColorArea,
  ColorField,
  ColorPicker,
  ColorSlider,
  ColorSwatch,
  useColorPickerContext,
} from 'onyxia/controls'

import { cx } from 'onyxia/cx'
import styles from '../ui/devtools.module.css'
import { Icon } from '../ui/Icon.js'

export function ColorTweak({
  dirty,
  revert,
  ...color
}: ColorProps & { dirty: boolean; revert(): void }) {
  const [expanded, setExpanded] = useState(false)

  return (
    <div>
      <div className={cx(styles.editorRow, dirty && styles.dirty)}>
        <span className={styles.fill}>{color.name}</span>
        <div className={styles.editorValue}>
          <TweakColor {...color} expanded={expanded} toggle={() => setExpanded(!expanded)} />
        </div>
        <button
          className={cx(styles.button, styles.iconButton, styles.revert)}
          type="button"
          aria-label={`Revert ${color.name}`}
          disabled={color.disabled || !dirty}
          onClick={revert}
        >
          <Icon name="revert" />
        </button>
      </div>
      {expanded && <InlineColor {...color} close={() => setExpanded(false)} />}
    </div>
  )
}

interface ColorProps {
  name: string
  value: string
  disabled: boolean
  commit(value: string): void
}

function TweakColor({
  expanded,
  toggle,
  ...color
}: ColorProps & { expanded: boolean; toggle(): void }) {
  const { name, value, disabled } = color
  const trigger = {
    className: cx(styles.button, styles.tweakColor),
    'aria-label': `Edit ${name}, ${value}`,
    disabled,
    children: (
      <>
        <span className={styles.tweakSwatch} style={{ backgroundColor: value }} />
        <code>{value}</code>
      </>
    ),
  }

  // A native popover near the bottom of the inspector can place the hex field outside the window.
  if (One.platform !== 'web') {
    return <button type="button" {...trigger} aria-expanded={expanded} onClick={toggle} />
  }

  return (
    <PopoverParts.Root>
      <PopoverParts.Trigger {...trigger} />
      <PopoverParts.Viewport>
        <PopoverParts.Popup
          className={cx(styles.menu, styles.tweakColorPopup)}
          side="bottom"
          align="end"
        >
          <div className={styles.inline}>
            <PopoverParts.Title className={cx(styles.editorHeading, styles.fill)}>
              {name}
            </PopoverParts.Title>
            <PopoverParts.Close
              aria-label="Close color picker"
              className={cx(styles.button, styles.iconButton)}
            >
              <Icon name="close" />
            </PopoverParts.Close>
          </div>
          <ColorEditor {...color} />
        </PopoverParts.Popup>
      </PopoverParts.Viewport>
    </PopoverParts.Root>
  )
}

function InlineColor({ close, ...color }: ColorProps & { close(): void }) {
  const panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    panel.current?.scrollIntoView({ block: 'nearest' })
  }, [])

  return (
    <div ref={panel} className={cx(styles.tweakColorPopup, styles.inlineColor)}>
      <ColorEditor {...color} close={close} />
    </div>
  )
}

function ColorEditor({ name, value, disabled, commit, close }: ColorProps & { close?(): void }) {
  const [preview, setPreview] = useState<string>()

  return (
    <ColorPicker
      label={name}
      format="hex"
      value={preview ?? value}
      className={styles.colorControls}
      disabled={disabled}
      onValueChange={setPreview}
      onValueCommit={(next) => {
        setPreview(undefined)
        if (next !== value) {
          commit(next)
        }
      }}
    >
      <ColorArea className={styles.colorArea} />
      <ColorChannels />
      <div className={styles.inline}>
        <ColorSwatch className={styles.colorSample} />
        <ColorField />
        {close && (
          <button type="button" className={styles.button} onClick={close}>
            <Icon name="check" />
            <span>Done</span>
          </button>
        )}
      </div>
    </ColorPicker>
  )
}

function ColorChannels() {
  const { color, text } = useColorPickerContext()

  return (
    <>
      <div className={styles.colorChannel} data-testid="hue-channel">
        <span>Hue</span>
        <ColorSlider className={cx(styles.fill, styles.hue)} label="Hue" />
        <span>{Math.round(color.h)}°</span>
      </div>
      <div
        className={styles.colorChannel}
        data-testid="opacity-channel"
        style={{ '--dt-opaque-color': text.slice(0, 7) } as One.CSSProperties}
      >
        <span>Opacity</span>
        <ColorSlider className={cx(styles.fill, styles.alpha)} channel="alpha" label="Opacity" />
        <span>{Math.round(color.a * 100)}%</span>
      </div>
    </>
  )
}
