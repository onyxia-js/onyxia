import type { Preset, RecipeConfig, SlotRecipeConfig } from '@pandacss/dev'
import type { SelectPart } from '../../controls/select'

const focusRing = {
  outline: '2px solid',
  outlineColor: 'onyxia.ring',
  outlineOffset: '2px',
}

const button = {
  className: 'onyxia-button',
  base: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxSizing: 'border-box',
    height: 'fit-content',
    minWidth: 0,
    gap: '2',
    borderWidth: 0,
    borderStyle: 'solid',
    borderRadius: 'md',
    backgroundColor: 'transparent',
    fontFamily: 'sans',
    fontSize: 'sm',
    lineHeight: '20px',
    padding: 0,
    cursor: 'pointer',
    _focusVisible: focusRing,
    _disabled: { opacity: 0.4, cursor: 'not-allowed' },
  },
  variants: {
    variant: {
      default: {
        backgroundColor: 'onyxia.primary',
        color: 'onyxia.onPrimary',
        _hover: { backgroundColor: 'onyxia.primary/90' },
        _active: { backgroundColor: 'onyxia.primary/90' },
      },
      destructive: {
        backgroundColor: 'onyxia.destructive',
        color: 'white',
        _dark: { backgroundColor: 'onyxia.destructive/60' },
        _hover: { backgroundColor: 'onyxia.destructive/90' },
        _active: { backgroundColor: 'onyxia.destructive/90' },
        _focusVisible: { outlineColor: 'onyxia.destructive' },
      },
      outline: {
        borderWidth: '1px',
        borderColor: 'onyxia.border',
        backgroundColor: 'onyxia.background',
        color: 'onyxia.foreground',
        boxShadow: '0 1px 2px rgb(0 0 0 / 0.05)',
        _hover: { backgroundColor: 'onyxia.accent', color: 'onyxia.onAccent' },
        _active: { backgroundColor: 'onyxia.accent', color: 'onyxia.onAccent' },
        _dark: {
          backgroundColor: 'onyxia.border/20',
          _hover: { backgroundColor: 'onyxia.border/40' },
          _active: { backgroundColor: 'onyxia.border/40' },
        },
      },
      secondary: {
        backgroundColor: 'onyxia.secondary',
        color: 'onyxia.onSecondary',
        _hover: { backgroundColor: 'onyxia.secondary/80' },
        _active: { backgroundColor: 'onyxia.secondary/80' },
      },
      ghost: {
        color: 'onyxia.foreground',
        _hover: { backgroundColor: 'onyxia.accent' },
        _active: { backgroundColor: 'onyxia.accent' },
        _dark: {
          _hover: { backgroundColor: 'onyxia.accent/50' },
          _active: { backgroundColor: 'onyxia.accent/50' },
        },
      },
      link: {
        color: 'onyxia.primary',
        textUnderlineOffset: '4px',
        _hover: { textDecoration: 'underline' },
        _active: { textDecoration: 'underline' },
      },
    },
    size: {
      default: { paddingInline: '4', paddingBlock: '2' },
      sm: {
        minHeight: '8',
        paddingInline: '3',
        fontSize: 'xs',
        lineHeight: '16px',
      },
      lg: { minHeight: '10', paddingInline: '8' },
      icon: { minHeight: '9', minWidth: '9' },
    },
  },
  defaultVariants: { variant: 'default', size: 'default' },
} satisfies RecipeConfig

const selectSlots = [
  'field',
  'label',
  'description',
  'error',
  'root',
  'actions',
  'trigger',
  'value',
  'icon',
  'clear',
  'clearIcon',
  'content',
  'input',
  'list',
  'item',
  'itemLabel',
  'itemDescription',
  'status',
] as const satisfies readonly SelectPart[]

const selectBorder = {
  borderWidth: '1px',
  borderStyle: 'solid',
  borderColor: 'onyxia.border',
  borderRadius: 'sm',
}

const muted = { color: 'onyxia.muted', fontSize: '13px' }

const select = {
  className: 'onyxia-select',
  slots: selectSlots,
  base: {
    field: {
      display: 'flex',
      flexDirection: 'column',
      gap: '1.5',
      minWidth: 0,
      color: 'onyxia.foreground',
      fontFamily: 'sans',
      fontSize: 'sm',
      lineHeight: '20px',
    },
    description: muted,
    error: { color: 'onyxia.destructive', fontSize: '13px' },
    root: {
      position: 'relative',
      minWidth: 0,
      margin: 0,
      padding: 0,
      borderWidth: 0,
    },
    actions: { display: 'flex', alignItems: 'center', gap: '1' },
    trigger: {
      ...selectBorder,
      backgroundColor: 'transparent',
      color: 'onyxia.foreground',
      fontFamily: 'inherit',
      paddingInline: '3',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: '2',
      textAlign: 'start',
      flex: 1,
      minWidth: 0,
      cursor: 'pointer',
      _hover: { borderColor: 'onyxia.primary/80' },
      _focus: { borderColor: 'onyxia.primary/80' },
      _focusVisible: focusRing,
      '&[aria-expanded="true"]': { borderColor: 'onyxia.primary/80' },
      '&[aria-invalid="true"]': {
        borderColor: 'onyxia.destructive',
        _focusVisible: { outlineColor: 'onyxia.destructive' },
      },
      _disabled: {
        opacity: 0.4,
        cursor: 'not-allowed',
        _hover: { borderColor: 'onyxia.border' },
      },
    },
    value: {
      minWidth: 0,
      overflow: 'hidden',
      whiteSpace: 'nowrap',
      textOverflow: 'ellipsis',
      '&[data-placeholder]': { color: 'onyxia.muted' },
    },
    icon: {
      color: 'onyxia.muted',
      flexShrink: 0,
      display: 'flex',
      pointerEvents: 'none',
    },
    clear: {
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      width: '8',
      height: '8',
      color: 'onyxia.muted',
      backgroundColor: 'transparent',
      borderWidth: 0,
      borderRadius: 'sm',
      padding: 0,
      cursor: 'pointer',
      _hover: { backgroundColor: 'onyxia.accent' },
      _focusVisible: focusRing,
    },
    clearIcon: { display: 'flex', flexShrink: 0 },
    content: {
      ...selectBorder,
      position: 'absolute',
      top: '100%',
      insetInline: 0,
      zIndex: 2,
      display: 'flex',
      flexDirection: 'column',
      gap: '1',
      marginTop: '1',
      padding: '2',
      borderRadius: 'lg',
      backgroundColor: 'onyxia.background',
      boxShadow: '0 8px 20px rgb(0 0 0 / 0.12)',
    },
    input: {
      ...selectBorder,
      minHeight: '8',
      paddingInline: '2',
      backgroundColor: 'transparent',
      color: 'onyxia.foreground',
      fontFamily: 'inherit',
      _placeholder: { color: 'onyxia.muted' },
      _focusVisible: focusRing,
    },
    list: {
      display: 'flex',
      flexDirection: 'column',
      gap: '0.5',
      maxHeight: '280px',
      overflowY: 'auto',
    },
    item: {
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'flex-start',
      textAlign: 'start',
      padding: '3',
      borderRadius: 'sm',
      cursor: 'pointer',
      _hover: { backgroundColor: 'onyxia.accent/40' },
      _active: { backgroundColor: 'onyxia.accent/50' },
      '&[data-highlighted], &:focus-visible': {
        backgroundColor: 'onyxia.accent',
      },
      '&[aria-selected="true"]': { backgroundColor: 'onyxia.accent/80' },
      '&[aria-disabled="true"]': { opacity: 0.4, cursor: 'not-allowed' },
    },
    itemLabel: { color: 'onyxia.foreground' },
    itemDescription: muted,
    status: { ...muted, paddingInline: '3' },
  },
  variants: {
    size: {
      sm: {
        trigger: { minHeight: '9', fontSize: 'sm' },
        icon: { width: '4', height: '4' },
      },
      md: {
        trigger: { minHeight: '10', fontSize: 'md' },
        icon: { width: '18px', height: '18px' },
      },
      lg: {
        trigger: { minHeight: '11', fontSize: 'lg' },
        icon: { width: '5', height: '5' },
      },
      xl: {
        trigger: { minHeight: '12', fontSize: 'xl' },
        icon: { width: '6', height: '6' },
      },
    },
    variant: {
      underlined: {
        trigger: {
          borderWidth: 0,
          borderBottomWidth: '1px',
          borderRadius: 0,
          paddingInline: 0,
          _focus: { boxShadow: 'inset 0 -1px 0 currentColor' },
        },
      },
      outline: {},
      rounded: { trigger: { borderRadius: 'full', paddingInline: '4' } },
    },
  },
  defaultVariants: { variant: 'outline', size: 'md' },
} satisfies SlotRecipeConfig<SelectPart>

function color(light: string, dark: string) {
  return { value: { base: light, _dark: dark } }
}

/**
 * Panda preset with Gluestack-inspired Button and Select defaults, semantic
 * colors under colors.onyxia, and recipes named onyxiaButton and onyxiaSelect.
 * @featured
 */
export const pandaPreset: Preset = {
  name: 'onyxia',
  theme: {
    extend: {
      semanticTokens: {
        colors: {
          onyxia: {
            primary: color('#171717', '#fff5f5'),
            onPrimary: color('#fafafa', '#171717'),
            destructive: color('#e7000b', '#ff6467'),
            secondary: color('#f5f5f5', '#262626'),
            onSecondary: color('#171717', '#fafafa'),
            background: color('#ffffff', '#0a0a0a'),
            foreground: color('#0a0a0a', '#fafafa'),
            muted: color('#737373', '#a1a1a1'),
            border: color('#e5e5e5', '#2e2e2e'),
            ring: color('#737373', '#a1a1a1'),
            accent: color('#f7f7f7', '#262626'),
            onAccent: color('#343434', '#fafafa'),
          },
        },
      },
      recipes: { onyxiaButton: button },
      slotRecipes: { onyxiaSelect: select },
    },
  },
  staticCss: {
    extend: { recipes: { onyxiaButton: ['*'], onyxiaSelect: ['*'] } },
  },
}
