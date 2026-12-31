const palette = {
  background: ['#ffffff', '#0a0a0a'],
  foreground: ['#0a0a0a', '#fafafa'],
  secondary: ['#f5f5f5', '#262626'],
  border: ['#e5e5e5', '#2e2e2e'],
  ring: ['#737373', '#a1a1a1'],
  primary: ['#2456c5', '#a9baff'],
  'control.selected': ['#e1ebff', '#333f5c'],
}

// Keep declarations flat so Panda and the standalone stylesheet share the same cascade.
export function resetRules(panda: boolean) {
  function color(name: keyof typeof palette) {
    return panda
      ? `{colors.onyxia.${name}}`
      : `var(--onyxia-${name.replace('.', '-')}, light-dark(${palette[name].join(', ')}))`
  }

  const button = 'button, input[type="button"], input[type="submit"], input[type="reset"]'
  const fields = [
    'input:not([type])',
    ...[
      'text',
      'email',
      'search',
      'tel',
      'url',
      'password',
      'number',
      'date',
      'time',
      'datetime-local',
      'month',
      'week',
    ].map((type) => `input[type="${type}"]`),
    'textarea',
    'select',
  ].join(', ')

  const controls = 'button, input, select, textarea'

  return {
    ':where(:root)': { colorScheme: 'light dark' },
    ':where(body)': {
      margin: '0',
      backgroundColor: color('background'),
      color: color('foreground'),
      fontFamily: panda ? '{fonts.sans}' : 'var(--onyxia-font, system-ui, sans-serif)',
      lineHeight: '1.5',
    },
    ':where(h1, h2, h3, h4, h5, h6, p)': { margin: '0' },
    ':where(h1, h2, h3, h4, h5, h6)': { fontWeight: '700', lineHeight: '1.2' },
    ':where(h1)': { fontSize: '2em' },
    ':where(h2)': { fontSize: '1.5em' },
    ':where(h3)': { fontSize: '1.25em' },
    ':where(h4, h5, h6)': { fontSize: '1em' },
    ':where(a[href])': { color: color('primary'), textDecoration: 'underline' },
    [`:where(${controls})`]: {
      boxSizing: 'border-box',
      font: 'inherit',
      color: 'inherit',
      letterSpacing: 'inherit',
      accentColor: color('primary'),
    },
    [`:where(${button}, ${fields})`]: {
      border: '1px solid',
      borderColor: color('border'),
      borderRadius: panda ? '{radii.md}' : 'var(--onyxia-radius, 6px)',
      paddingBlock: panda ? '{spacing.2}' : '8px',
      paddingInline: panda ? '{spacing.3}' : '12px',
    },
    [`:where(${fields})`]: {
      backgroundColor: color('background'),
      color: color('foreground'),
    },
    [`:where(${button})`]: { backgroundColor: color('secondary'), cursor: 'pointer' },
    [`:where(${button}):where(:enabled:hover)`]: { borderColor: color('ring') },
    [`:where(${button}):where(:enabled:active)`]: { backgroundColor: color('control.selected') },
    [`:where(${controls}):where(:disabled)`]: { opacity: '0.5', cursor: 'not-allowed' },
    [`:where(a[href], ${controls}):where(:focus-visible)`]: {
      outline: '2px solid',
      outlineColor: color('ring'),
      outlineOffset: '2px',
    },
  } as const
}
