# DevTools workspace tabs

Experimental. The API may change before release.

The built-in workspace contribution for DevTools (live tweaks, live actions, app console logs, connected sessions)

## Usage

### Add the workspace module

Add the workspace module to your One config. When this config builds an app that imports `onyxia/tweaks`, production builds use the supplied defaults without running React hooks. Development builds keep live edits.

```ts
import { devtoolsPlugin } from '@onyxia-js/devtools'

export default {
  bun: {
    plugins: [devtoolsPlugin({ modules: ['@onyxia-js/devtools/workspace'] })],
  },
}
```

### Inspect a connected session

On macOS, open **Sessions** and select a connected app to inspect it. Use **Tweaks** to edit the app's registered settings, **Actions** to run a registered operation, and **Logs** to see console output from that session. Press **⌘F** or **Ctrl+F** from the project header, tab rail or panel to focus the active filter in **Logs**, **Tweaks**, **Actions** or **Styles**. Use **Clear filter** or press Escape in the field to see everything again. When picking an element, the first Escape cancels the picker and keeps the filter.

Enable console capture in the inspected app with `connectDevtoolsBridge({ ...options, captureConsole: true })` using the [bridge setup example](../bridge/README.md). For example, run `console.warn('Refresh took longer than expected')` in the connected app and search for `refresh` in Logs. Search by message, severity or displayed time. Choose **Show in context** to reveal the surrounding entries for a single match. With multiple matches, select a row first. From the search field, use the Up and Down arrows to cycle through matches and press Enter to open the current match in context. Double-clicking a match also opens its context. Tab enters the list once. Use Home and End to reach the first and last rows. Select a row to copy it or Shift-click a second row to select a range. With a log row focused, press **⌘A** then **⌘C** to copy all rows matching the current filter. Select **Clear filter** or press Escape in the search field to restore the full list. **Clear logs** appears when the filter is empty and removes all records for the current session. The viewer keeps up to 200 records per connected session while macOS DevTools is open.

```ts
import { connectDevtoolsBridge } from '@onyxia-js/devtools/bridge'

const disconnect = connectDevtoolsBridge({ ...options, captureConsole: true })
console.warn('Refresh took longer than expected')
```

### ![](../../../assets/readme-icons/player-play.svg)Run an action with arguments

Register a command in the inspected app. In **Actions**, use Up and Down to browse available commands. Choose **Set label**. Enter `Draft` in **label**, turn on **uppercase** and choose **Run action**. The editor uses the command’s field types and defaults. Choose an allowed value from a menu, edit nested fields directly, or use **Add item** to extend a list. For a group without predefined fields, enter a property name, choose a type and select **Add property**. You can also press Enter in the property name field. When you add a text or number field, you can start typing its value immediately. If you try to run with an unfinished property, the editor returns focus to its name. A list can contain different value types when the command leaves the item type open. For example, add `4.25` as **Number** and again as **Text**. The label beside each item shows which value the command receives. Check the limits beside each label. After a failed validation, the editor brings the first invalid field into view and focuses it for text, numbers and choices. If a list is too short, the editor focuses **Add item** and shows how many more items you need.

Use **Back to actions** or **Escape** to leave unfinished edits in memory for this session. The draft includes the name and type of an unfinished property and the type selected for the next list item. Choose the action again to resume, or **Discard draft** to restore its defaults. If the app temporarily disables the action, the reason appears above the fields. Your edits remain available when the action becomes ready again. A failed run keeps your edits for retry. A successful run clears the stored draft, so reopening starts from the defaults.

Open **Details** to inspect the returned label. Choose **Copy result** to copy the returned data or the message from a failed action. Changing the arguments hides the previous result. After returning to the list, use **Results** to reopen the latest outcome for a command. If the app removes an action or changes its input fields, DevTools closes the old editor, clears its draft and saved outcome, and ignores late replies. The app may still finish work that it already started.

```tsx
import { useState } from 'react'
import { useAppCommand } from 'onyxia/app-commands'

export function Label() {
  const [label, setLabel] = useState('New')

  useAppCommand({
    id: 'demo.set-label',
    title: 'Set label',
    effects: { summary: 'Changes the label', appState: true },
    input: {
      fields: {
        label: { type: 'string', description: 'Text to display' },
        uppercase: { type: 'boolean', default: false },
      },
    },
    result: { fields: { label: { type: 'string' } } },
    run(input) {
      const text = String(input.label)
      const next = input.uppercase ? text.toUpperCase() : text

      setLabel(next)
      return { label: next }
    },
  })

  return <span>{label}</span>
}
```

### Choose an editor for a tweak

Use `useTweak` inside the app’s [tweak scope](https://github.com/onyxia-js/onyxia/blob/main/src/tweaks/README.md) to choose an editor. Use the increase and decrease buttons to adjust by the configured step, including decimal steps. If you type `4` and choose Increase on a setting with step `1`, the app receives `5`. Correct or discard an invalid draft before using these buttons. A number with both bounds gets a slider alongside the exact-value input. In a text or number field, press **Enter** to apply your edit or **Escape** to discard the draft. Before the first override, the **Discard** button beside the field also clears the draft locally. Once an override is active, **Revert** restores the app default. Open a color swatch to see hue in degrees and opacity as a percentage. In the desktop viewer, the picker expands below the swatch. Choose **Done** to collapse it. Drag either slider or enter a hex value such as `#22334480` for 50% opacity. A boolean uses a switch. Sliders and color pickers send the new value when you release the pointer or commit a keyboard edit. Each control keeps its reset button.

Try changing **Radius** to 16. When the app accepts the edit, the footer shows `Radius set to 16`. Switches report on or off. Text and structured edits confirm the setting by name. Unapplied text and numbers survive filtering, including any validation message. If the app rejects an edit or a revert, you can correct the draft and try again. Unmounting the tweak clears its draft and feedback. A late reply cannot overwrite feedback for a new control.

```tsx
import { useTweak } from 'onyxia/tweaks'

export function Card({ children }: { children: string }) {
  const radius = useTweak(12, {
    name: 'Radius',
    group: 'Card',
    input: { type: 'number', min: 0, max: 32, step: 0.1 },
  })
  const border = useTweak('#2563eb', { name: 'Border color', group: 'Card' })
  const outlined = useTweak(true, { name: 'Show border', group: 'Card' })

  return (
    <article
      style={{
        borderRadius: radius,
        border: outlined ? `1px solid ${border}` : 'none',
      }}
    >
      {children}
    </article>
  )
}
```

### Edit an XY value

Register an `xy` tweak to move a point with the pad or enter either coordinate. DevTools sends the pair on release, and the row’s reset button restores both axes.

```tsx
import { useTweak } from 'onyxia/tweaks'

export function OffsetLabel() {
  const { x, y } = useTweak(
    { x: 0, y: 0 },
    {
      name: 'Label offset',
      input: {
        type: 'xy',
        xAxis: { min: -20, max: 20, step: 1 },
        yAxis: { min: -20, max: 20, step: 1 },
      },
    },
  )

  return <span style={{ position: 'relative', left: x, top: y }}>Label</span>
}
```

### Edit a Bézier curve

Register an `easing` tweak to edit both Bézier handles, apply a preset, or type an exact curve. Use **Replay** to see the transition in DevTools. Revert the tweak to restore the app’s original curve.

```tsx
import { formatCubicBezier } from 'onyxia/controls'
import { useTweak } from 'onyxia/tweaks'

export function Fade({ opacity }: { opacity: number }) {
  const easing = useTweak([0.25, 0.1, 0.25, 1], {
    name: 'Fade easing',
    input: { type: 'easing' },
  })

  return (
    <p
      style={{
        opacity,
        transitionProperty: 'opacity',
        transitionDuration: '300ms',
        transitionTimingFunction: formatCubicBezier(easing),
      }}
    >
      Preview
    </p>
  )
}
```

### Tune a spring

Register a `spring` tweak to tune both parameters in DevTools. The editor plots the response, shows overshoot and settling time, and replays the motion locally. Revert the tweak to restore both values.

```tsx
import { useValue, Values } from 'one/values'
import { useTweak } from 'onyxia/tweaks'

export function SpringCard() {
  const spring = useTweak(
    { stiffness: 170, damping: 18 },
    {
      name: 'Card spring',
      input: { type: 'spring' },
    },
  )
  const position = useValue(0)
  return (
    <button
      type="button"
      motion={{ translateX: position }}
      onClick={() => {
        position.set(0)
        void position.setSource(Values.spring(48, { ...spring, mass: 1 }))
      }}
    >
      Move card
    </button>
  )
}
```

<!-- markdown-lint: context -->

The [web preview](../ui/README.md) uses sample data to demonstrate the workspace.

## API reference

### Constants

#### `devtoolsModule`

Contributes the Actions, Tweaks, Logs, and Sessions panels to DevTools.

```ts
export const devtoolsModule: DevtoolsModule;
```
