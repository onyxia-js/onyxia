import type { Preset, RecipeConfig, SlotRecipeConfig } from '@pandacss/dev'
import type { SelectPart } from 'onyxia/controls/select.js'
import type { SliderPart } from 'onyxia/controls/widgets.js'

const focusRing = {
  outline: '2px solid',
  outlineColor: 'onyxia.ring',
  outlineOffset: '2px',
}

const solidButton = {
  backgroundColor:
    'var(--onyxia-button-background, var(--onyxia-button-action-background, transparent))',
  color:
    'var(--onyxia-button-color, var(--onyxia-button-action-color, inherit))',
  _hover: {
    backgroundColor:
      'var(--onyxia-button-hover, var(--onyxia-button-action-hover, transparent))',
  },
  _active: {
    backgroundColor:
      'var(--onyxia-button-hover, var(--onyxia-button-action-hover, transparent))',
  },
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
    color: 'inherit',
    fontFamily: 'sans',
    fontSize: 'sm',
    lineHeight: '20px',
    padding: 0,
    cursor: 'pointer',
    _focusVisible: focusRing,
    _disabled: { opacity: 0.4, cursor: 'not-allowed' },
  },
  variants: {
    action: {
      primary: {
        '--onyxia-button-action-background': '{colors.onyxia.primary}',
        '--onyxia-button-action-color': '{colors.onyxia.onPrimary}',
        '--onyxia-button-action-hover': '{colors.onyxia.primary/90}',
        '--onyxia-button-action-border': '{colors.onyxia.primary}',
      },
      secondary: {
        '--onyxia-button-action-background': '{colors.onyxia.secondary}',
        '--onyxia-button-action-color': '{colors.onyxia.onSecondary}',
        '--onyxia-button-action-hover': '{colors.onyxia.secondary/80}',
        '--onyxia-button-action-border': '{colors.onyxia.secondary}',
      },
      positive: {
        '--onyxia-button-action-background': '{colors.onyxia.control.success}',
        '--onyxia-button-action-color': 'white',
        '--onyxia-button-action-hover': '{colors.onyxia.control.success/90}',
        '--onyxia-button-action-border': '{colors.onyxia.control.success}',
      },
      negative: {
        '--onyxia-button-action-background': '{colors.onyxia.destructive}',
        '--onyxia-button-action-color': 'white',
        '--onyxia-button-action-hover': '{colors.onyxia.destructive/90}',
        '--onyxia-button-action-border': '{colors.onyxia.destructive}',
      },
      default: {
        '--onyxia-button-action-background': '{colors.onyxia.accent}',
        '--onyxia-button-action-color': '{colors.onyxia.foreground}',
        '--onyxia-button-action-hover': '{colors.onyxia.accent/80}',
        '--onyxia-button-action-border': '{colors.onyxia.border}',
      },
    },
    variant: {
      default: solidButton,
      solid: solidButton,
      destructive: {
        backgroundColor: 'onyxia.destructive',
        color: 'white',
        _hover: { backgroundColor: 'onyxia.destructive/90' },
        _active: { backgroundColor: 'onyxia.destructive/90' },
        _focusVisible: { outlineColor: 'onyxia.destructive' },
      },
      outline: {
        borderWidth: '1px',
        borderColor: 'var(--onyxia-button-action-border, currentColor)',
        backgroundColor: 'transparent',
        color: 'var(--onyxia-button-action-border, currentColor)',
        boxShadow: '0 1px 2px rgb(0 0 0 / 0.05)',
        _hover: {
          backgroundColor: 'onyxia.accent',
          color: 'onyxia.foreground',
        },
        _active: {
          backgroundColor: 'onyxia.accent',
          color: 'onyxia.foreground',
        },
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
        backgroundColor: 'transparent',
        color: 'var(--onyxia-button-action-border, currentColor)',
        _hover: { backgroundColor: 'onyxia.accent' },
        _active: { backgroundColor: 'onyxia.accent' },
        _dark: {
          _hover: { backgroundColor: 'onyxia.accent/50' },
          _active: { backgroundColor: 'onyxia.accent/50' },
        },
      },
      link: {
        backgroundColor: 'transparent',
        color: 'var(--onyxia-button-action-border, currentColor)',
        paddingInline: 0,
        textUnderlineOffset: '4px',
        _hover: { textDecoration: 'underline' },
        _active: { textDecoration: 'underline' },
      },
    },
    size: {
      default: { paddingInline: '4', paddingBlock: '2' },
      xs: {
        minHeight: '7',
        paddingInline: '2',
        paddingBlock: '1',
        fontSize: 'xs',
      },
      sm: {
        minHeight: '8',
        paddingInline: '3',
        fontSize: 'xs',
        lineHeight: '16px',
      },
      md: { minHeight: '9', paddingInline: '4', paddingBlock: '2' },
      lg: { minHeight: '10', paddingInline: '8' },
      xl: {
        minHeight: '12',
        paddingInline: '10',
        fontSize: 'md',
        lineHeight: '6',
      },
      icon: { minHeight: '9', minWidth: '9', padding: 0 },
    },
  },
  defaultVariants: { action: 'primary', variant: 'default', size: 'default' },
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

const sliderSlots = [
  'root',
  'readout',
  'control',
  'track',
  'fill',
  'thumb',
] as const satisfies readonly SliderPart[]

const slider = {
  className: 'onyxia-slider',
  slots: sliderSlots,
  base: {
    root: {
      display: 'flex',
      flexDirection: 'column',
      gap: '1.5',
      color: 'onyxia.foreground',
    },
    readout: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: '2',
    },
    control: {
      display: 'flex',
      alignItems: 'center',
      height: '32px',
      marginInline: '9px',
      '&[data-orientation="vertical"]': {
        justifyContent: 'center',
        width: '32px',
        height: '144px',
        marginBlock: '9px',
        marginInline: 0,
      },
    },
    track: {
      width: 'full',
      height: '5px',
      borderRadius: 'full',
      backgroundColor: 'onyxia.control.track',
      '&[data-orientation="vertical"]': {
        width: '5px',
        height: 'full',
      },
    },
    fill: {
      height: 'full',
      borderRadius: 'inherit',
      backgroundColor: 'onyxia.primary',
      '&[data-orientation="vertical"]': { width: 'full' },
    },
    thumb: {
      top: '-6.5px',
      width: '18px',
      height: '18px',
      borderRadius: 'full',
      backgroundColor: 'onyxia.primary',
      '&[data-orientation="vertical"]': { top: 'auto', left: '-6.5px' },
    },
  },
  variants: {
    variant: {
      default: {},
      filled: { track: { backgroundColor: 'onyxia.primary/20' } },
      destructive: {
        fill: { backgroundColor: 'onyxia.destructive' },
        thumb: { backgroundColor: 'onyxia.destructive' },
      },
    },
    size: {
      sm: { thumb: { width: '16px', height: '16px' } },
      md: {},
      lg: { thumb: { width: '24px', height: '24px' } },
    },
  },
  defaultVariants: { variant: 'default', size: 'md' },
} satisfies SlotRecipeConfig

const selectBorder = {
  borderWidth: '1px',
  borderStyle: 'solid',
  borderColor: 'onyxia.border',
  borderRadius: 'sm',
}

const muted = { color: 'onyxia.muted', fontSize: '13px' }

const controlTokens = {
  '--onyxia-control-accent': '{colors.onyxia.primary}',
  '--onyxia-control-surface': '{colors.onyxia.background}',
  '--onyxia-control-text': '{colors.onyxia.foreground}',
  '--onyxia-control-muted': '{colors.onyxia.muted}',
  '--onyxia-control-font-family': '{fonts.sans}',
  '--onyxia-control-border': '{colors.onyxia.border}',
  '--onyxia-control-track': '{colors.onyxia.control.track}',
  '--onyxia-control-selected': '{colors.onyxia.control.selected}',
  '--onyxia-control-recessed': '{colors.onyxia.control.recessed}',
  '--onyxia-control-switch-thumb': '{colors.onyxia.control.switchThumb}',
  '--onyxia-control-success': '{colors.onyxia.control.success}',
  '--onyxia-control-warning': '{colors.onyxia.control.warning}',
  '--onyxia-control-danger': '{colors.onyxia.destructive}',
  '--onyxia-control-backdrop': '{colors.onyxia.control.backdrop}',
  '--onyxia-control-height': '{spacing.10}',
  '--onyxia-control-font-size': '{fontSizes.sm}',
  '--onyxia-control-line-height': '{lineHeights.5}',
  '--onyxia-control-padding-inline': '{spacing.3}',
  '--onyxia-control-padding-block': '{spacing.2}',
  '--onyxia-control-choice-size': '{sizes.5}',
  '--onyxia-control-choice-padding-inline': '{spacing.2}',
  '--onyxia-control-choice-padding-block': '{spacing.1.5}',
  '--onyxia-control-switch-width': '{sizes.10}',
  '--onyxia-control-switch-height': '{sizes.7}',
  '--onyxia-control-switch-thumb-size': '{sizes.5}',
  '--onyxia-control-slider-track-size': '{spacing.1}',
  '--onyxia-control-slider-thumb-size': '{sizes.5}',
  '--onyxia-control-progress-track-size': '{spacing.1.5}',
  '--onyxia-control-spinner-size': '{sizes.5}',
  '--onyxia-control-radius': '{radii.md}',
  '--onyxia-control-surface-padding': '{spacing.4}',
}

const fieldVariants = {
  variant: {
    outline: {},
    filled: {
      '--onyxia-control-surface': '{colors.onyxia.accent}',
    },
    underlined: {
      '--onyxia-control-radius': '0px',
      '--onyxia-control-border': 'transparent',
    },
    rounded: { '--onyxia-control-radius': '{radii.full}' },
    destructive: {
      '--onyxia-control-accent': '{colors.onyxia.destructive}',
      '--onyxia-control-danger': '{colors.onyxia.destructive}',
    },
  },
  size: {
    sm: {
      '--onyxia-control-height': '{spacing.8}',
      '--onyxia-control-font-size': '{fontSizes.xs}',
      '--onyxia-control-padding-inline': '{spacing.2}',
      '--onyxia-control-padding-block': '{spacing.1}',
      '--onyxia-control-choice-size': '{sizes.4}',
    },
    md: {},
    lg: {
      '--onyxia-control-height': '{spacing.12}',
      '--onyxia-control-font-size': '{fontSizes.md}',
      '--onyxia-control-padding-inline': '{spacing.4}',
      '--onyxia-control-padding-block': '{spacing.3}',
      '--onyxia-control-choice-size': '{sizes.6}',
    },
  },
}

const choiceVariants = {
  variant: {
    default: {},
    filled: {
      '--onyxia-control-selected': '{colors.onyxia.control.selected}',
    },
    destructive: {
      '--onyxia-control-accent': '{colors.onyxia.destructive}',
      '--onyxia-control-danger': '{colors.onyxia.destructive}',
    },
  },
  size: {
    sm: {
      '--onyxia-control-choice-size': '{sizes.4}',
    },
    md: {},
    lg: {
      '--onyxia-control-choice-size': '{sizes.6}',
      '--onyxia-control-switch-width': '{sizes.12}',
      '--onyxia-control-switch-height': '{sizes.8}',
      '--onyxia-control-switch-thumb-size': '{sizes.6}',
      '--onyxia-control-slider-thumb-size': '{sizes.6}',
    },
  },
}

const statusVariants = {
  tone: {
    neutral: { '--onyxia-control-accent': '{colors.onyxia.muted}' },
    success: { '--onyxia-control-accent': '{colors.onyxia.control.success}' },
    warning: { '--onyxia-control-accent': '{colors.onyxia.control.warning}' },
    error: { '--onyxia-control-accent': '{colors.onyxia.destructive}' },
  },
  size: {
    sm: { '--onyxia-control-spinner-size': '{sizes.4}' },
    md: {},
    lg: { '--onyxia-control-spinner-size': '{sizes.8}' },
  },
}

function controlRecipe(
  className: string,
  base: RecipeConfig['base'] = {},
  variants: NonNullable<RecipeConfig['variants']> = {},
  defaultVariants: NonNullable<RecipeConfig['defaultVariants']> = {},
) {
  return {
    className,
    base: { ...controlTokens, ...base },
    ...(Object.keys(variants).length > 0 ? { variants } : {}),
    ...(Object.keys(defaultVariants).length > 0 ? { defaultVariants } : {}),
  } satisfies RecipeConfig
}

function fieldRecipe(className: string, base: RecipeConfig['base'] = {}) {
  return controlRecipe(className, base, fieldVariants, {
    variant: 'outline',
    size: 'md',
  })
}

function choiceRecipe(className: string, base: RecipeConfig['base'] = {}) {
  return controlRecipe(className, base, choiceVariants, {
    variant: 'default',
    size: 'md',
  })
}

function statusRecipe(className: string, base: RecipeConfig['base'] = {}) {
  return controlRecipe(className, base, statusVariants, {
    tone: 'neutral',
    size: 'md',
  })
}

const controls = {
  onyxiaField: fieldRecipe('onyxia-field', {
    display: 'flex',
    flexDirection: 'column',
    gap: '1.5',
    minWidth: 0,
    color: 'onyxia.foreground',
    fontFamily: 'sans',
    fontSize: 'sm',
    lineHeight: '5',
  }),
  onyxiaTextInput: fieldRecipe('onyxia-text-input', {
    width: 'full',
    boxSizing: 'border-box',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: 'onyxia.border',
    borderRadius: 'md',
    backgroundColor: 'onyxia.background',
    color: 'onyxia.foreground',
    fontFamily: 'sans',
    fontSize: 'sm',
    _focusVisible: focusRing,
    _disabled: { opacity: 0.5, cursor: 'not-allowed' },
    _placeholder: { color: 'onyxia.muted' },
  }),
  onyxiaSearchInput: fieldRecipe('onyxia-search-input'),
  onyxiaTextArea: fieldRecipe('onyxia-text-area', {
    width: 'full',
    boxSizing: 'border-box',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: 'onyxia.border',
    borderRadius: 'md',
    backgroundColor: 'onyxia.background',
    color: 'onyxia.foreground',
    fontFamily: 'sans',
    fontSize: 'sm',
    _focusVisible: focusRing,
    _disabled: { opacity: 0.5, cursor: 'not-allowed' },
    _placeholder: { color: 'onyxia.muted' },
  }),
  onyxiaNumberInput: fieldRecipe('onyxia-number-input'),
  onyxiaDateInput: fieldRecipe('onyxia-date-input'),
  onyxiaTimeInput: fieldRecipe('onyxia-time-input'),
  onyxiaDateTimeInput: fieldRecipe('onyxia-date-time-input'),
  onyxiaCheckboxInput: choiceRecipe('onyxia-checkbox-input'),
  onyxiaCheckboxList: choiceRecipe('onyxia-checkbox-list'),
  onyxiaRadioList: choiceRecipe('onyxia-radio-list'),
  onyxiaSwitch: choiceRecipe('onyxia-switch'),
  onyxiaToggleButton: choiceRecipe('onyxia-toggle-button'),
  onyxiaToggleButtonGroup: choiceRecipe('onyxia-toggle-button-group'),
  onyxiaProgressBar: statusRecipe('onyxia-progress-bar'),
  onyxiaSpinner: statusRecipe('onyxia-spinner'),
  onyxiaMeter: statusRecipe('onyxia-meter'),
  onyxiaRating: statusRecipe('onyxia-rating'),
  onyxiaSegmentedControl: choiceRecipe('onyxia-segmented-control'),
  onyxiaTabs: choiceRecipe('onyxia-tabs'),
  onyxiaCalendar: choiceRecipe('onyxia-calendar'),
  onyxiaAccordion: controlRecipe('onyxia-accordion'),
  onyxiaCollapsible: controlRecipe('onyxia-collapsible'),
  onyxiaColorPicker: controlRecipe('onyxia-color-picker'),
  onyxiaColorArea: controlRecipe('onyxia-color-area'),
  onyxiaColorField: controlRecipe('onyxia-color-field'),
  onyxiaColorSlider: controlRecipe('onyxia-color-slider'),
  onyxiaColorSwatch: controlRecipe('onyxia-color-swatch'),
  onyxiaPinInput: fieldRecipe('onyxia-pin-input'),
  onyxiaDateRangeInput: fieldRecipe('onyxia-date-range-input'),
  onyxiaComplexSelector: fieldRecipe('onyxia-complex-selector'),
  onyxiaTypeahead: fieldRecipe('onyxia-typeahead'),
  onyxiaTokenizer: fieldRecipe('onyxia-tokenizer'),
  onyxiaPopover: controlRecipe('onyxia-popover'),
  onyxiaHoverCard: controlRecipe('onyxia-hover-card'),
  onyxiaDialog: controlRecipe('onyxia-dialog'),
  onyxiaAlertDialog: controlRecipe('onyxia-alert-dialog'),
  onyxiaBottomSheet: controlRecipe('onyxia-bottom-sheet'),
  onyxiaDropdownMenu: controlRecipe('onyxia-dropdown-menu'),
  onyxiaContextMenu: controlRecipe('onyxia-context-menu'),
  onyxiaMenuItem: controlRecipe('onyxia-menu-item'),
  onyxiaTooltip: controlRecipe('onyxia-tooltip'),
  onyxiaToastViewport: controlRecipe('onyxia-toast-viewport'),
  onyxiaPowerSearch: controlRecipe('onyxia-power-search'),
  onyxiaDataGrid: controlRecipe('onyxia-data-grid', {
    color: 'onyxia.foreground',
    fontFamily: 'sans',
    fontSize: 'sm',
  }),
  onyxiaChart: controlRecipe('onyxia-chart', {
    color: 'onyxia.foreground',
    fontFamily: 'sans',
    '--onyxia-chart-grid': '{colors.onyxia.chart.grid}',
    '--onyxia-chart-tooltip-background':
      '{colors.onyxia.chart.tooltipBackground}',
    '--onyxia-chart-tooltip-color': '{colors.onyxia.chart.tooltipColor}',
    '--onyxia-chart-series-1': '{colors.onyxia.chart.series1}',
    '--onyxia-chart-series-2': '{colors.onyxia.chart.series2}',
    '--onyxia-chart-series-3': '{colors.onyxia.chart.series3}',
    '--onyxia-chart-series-4': '{colors.onyxia.chart.series4}',
    '--onyxia-chart-series-5': '{colors.onyxia.chart.series5}',
  }),
  onyxiaRichTextEditor: controlRecipe('onyxia-rich-text-editor', {
    boxSizing: 'border-box',
    borderWidth: '1px',
    borderStyle: 'solid',
    borderColor: 'onyxia.border',
    borderRadius: 'md',
    backgroundColor: 'onyxia.background',
    color: 'onyxia.foreground',
    fontFamily: 'sans',
    fontSize: 'sm',
    _focusWithin: focusRing,
    '& .onyxia-richtext-content': {
      boxSizing: 'border-box',
      minHeight: '40',
      margin: 0,
      padding: '3',
      outline: 'none',
      fontFamily: 'inherit',
      fontSize: 'inherit',
      lineHeight: '6',
    },
  }),
  onyxiaImageCrop: controlRecipe('onyxia-image-crop', {
    display: 'block',
    boxSizing: 'border-box',
    overflow: 'hidden',
    borderRadius: 'md',
    '--onyxia-image-crop-border': '{colors.onyxia.imageCrop.border}',
    '--onyxia-image-crop-canvas': '{colors.onyxia.imageCrop.canvas}',
    '--onyxia-image-crop-selection': '{colors.onyxia.imageCrop.selection}',
    '--onyxia-image-crop-selection-fill':
      '{colors.onyxia.imageCrop.selectionFill}',
    '--onyxia-image-crop-grid': '{colors.onyxia.imageCrop.grid}',
    '--onyxia-image-crop-handle': '{colors.onyxia.imageCrop.handle}',
    '--onyxia-image-crop-handle-border':
      '{colors.onyxia.imageCrop.handleBorder}',
  }),
  onyxiaXYPad: controlRecipe('onyxia-xy-pad'),
  onyxiaEasingEditor: controlRecipe('onyxia-easing-editor'),
  onyxiaSpringEditor: controlRecipe('onyxia-spring-editor'),
} satisfies Record<string, RecipeConfig>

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
      '--onyxia-control-font-family': '{fonts.sans}',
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
      '&[data-presentation="sheet"]': {
        position: 'relative',
        insetInline: 'auto',
        top: 'auto',
        bottom: 'auto',
        width: 'min(100%, 32rem)',
        maxHeight: '85dvh',
        margin: '0 auto',
        marginTop: 0,
        borderBottomWidth: 0,
        borderStartStartRadius: 'lg',
        borderStartEndRadius: 'lg',
        borderEndStartRadius: 0,
        borderEndEndRadius: 0,
        paddingBottom: 'calc(env(safe-area-inset-bottom) + 16px)',
        '--sheet-backdrop': '{colors.onyxia.control.backdrop}',
      },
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

const commandPalette = {
  className: 'onyxia-command-palette',
  slots: [
    'trigger',
    'backdrop',
    'content',
    'header',
    'title',
    'close',
    'commands',
    'input',
    'list',
    'item',
    'label',
    'shortcut',
    'status',
    'empty',
    'error',
  ],
  base: { content: controlTokens },
} satisfies SlotRecipeConfig

function color(light: string, dark: string) {
  return { value: { base: light, _dark: dark } }
}

/**
 * Panda preset with Gluestack-inspired recipes for Onyxia controls, semantic
 * colors under colors.onyxia, and app-overridable component variants.
 * @featured
 */
export const pandaPreset: Preset = {
  name: 'onyxia',
  theme: {
    extend: {
      tokens: {
        spacing: {
          '0': { value: '0px' },
          '0.5': { value: '2px' },
          '1': { value: '4px' },
          '1.5': { value: '6px' },
          '2': { value: '8px' },
          '2.5': { value: '10px' },
          '3': { value: '12px' },
          '4': { value: '16px' },
          '5': { value: '20px' },
          '6': { value: '24px' },
          '8': { value: '32px' },
          '10': { value: '40px' },
          '12': { value: '48px' },
          '14': { value: '56px' },
          '16': { value: '64px' },
          '20': { value: '80px' },
          '24': { value: '96px' },
        },
        sizes: {
          '1': { value: '4px' },
          '2': { value: '8px' },
          '3': { value: '12px' },
          '4': { value: '16px' },
          '5': { value: '20px' },
          '6': { value: '24px' },
          '7': { value: '28px' },
          '8': { value: '32px' },
          '9': { value: '36px' },
          '10': { value: '40px' },
          '12': { value: '48px' },
          full: { value: '100%' },
        },
        fontSizes: {
          xs: { value: '12px' },
          sm: { value: '14px' },
          md: { value: '16px' },
          lg: { value: '18px' },
          xl: { value: '20px' },
          '2xl': { value: '24px' },
          '3xl': { value: '30px' },
        },
        lineHeights: {
          '4': { value: '16px' },
          '5': { value: '20px' },
          '6': { value: '24px' },
          '7': { value: '28px' },
          '8': { value: '32px' },
        },
        fonts: {
          sans: {
            value: 'ui-sans-serif, system-ui, sans-serif',
          },
          mono: {
            value: 'ui-monospace, SFMono-Regular, Menlo, monospace',
          },
        },
        radii: {
          xs: { value: '2px' },
          sm: { value: '4px' },
          md: { value: '6px' },
          lg: { value: '8px' },
          xl: { value: '12px' },
          full: { value: '9999px' },
        },
      },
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
            control: {
              track: color('#62717f', '#596777'),
              selected: color('#e1ebff', '#333f5c'),
              recessed: color('#e9edf2', '#323e4a'),
              switchThumb: color('#ffffff', '#ffffff'),
              success: color('#28844c', '#28844c'),
              warning: color('#bc720b', '#ffc86a'),
              backdrop: color('rgb(0 0 0 / 0.32)', 'rgb(0 0 0 / 0.52)'),
            },
            chart: {
              grid: color('#e5e5e5', '#2e2e2e'),
              tooltipBackground: color('#0a0a0a', '#fafafa'),
              tooltipColor: color('#fafafa', '#0a0a0a'),
              series1: color('#4e79a7', '#8ab4f8'),
              series2: color('#f28e2b', '#ffb86c'),
              series3: color('#e15759', '#ff7b72'),
              series4: color('#76b7b2', '#67c7c1'),
              series5: color('#59a14f', '#8bd17c'),
            },
            imageCrop: {
              border: color('#333333', '#333333'),
              canvas: color('#171717', '#171717'),
              selection: color('#ffffff', '#ffffff'),
              selectionFill: color(
                'rgb(255 255 255 / 0.12)',
                'rgb(255 255 255 / 0.12)',
              ),
              grid: color('#ffffff', '#ffffff'),
              handle: color('#ffffff', '#ffffff'),
              handleBorder: color('#333333', '#333333'),
            },
          },
        },
      },
      recipes: { onyxiaButton: button, ...controls },
      slotRecipes: {
        onyxiaSelect: select,
        onyxiaSlider: slider,
        onyxiaCommandPalette: commandPalette,
      },
    },
  },
  staticCss: {
    extend: {
      recipes: {
        onyxiaButton: ['*'],
        onyxiaField: ['*'],
        onyxiaTextInput: ['*'],
        onyxiaSearchInput: ['*'],
        onyxiaTextArea: ['*'],
        onyxiaNumberInput: ['*'],
        onyxiaDateInput: ['*'],
        onyxiaTimeInput: ['*'],
        onyxiaDateTimeInput: ['*'],
        onyxiaCheckboxInput: ['*'],
        onyxiaCheckboxList: ['*'],
        onyxiaRadioList: ['*'],
        onyxiaSwitch: ['*'],
        onyxiaToggleButton: ['*'],
        onyxiaToggleButtonGroup: ['*'],
        onyxiaProgressBar: ['*'],
        onyxiaSpinner: ['*'],
        onyxiaMeter: ['*'],
        onyxiaRating: ['*'],
        onyxiaSegmentedControl: ['*'],
        onyxiaTabs: ['*'],
        onyxiaCalendar: ['*'],
        onyxiaAccordion: ['*'],
        onyxiaCollapsible: ['*'],
        onyxiaColorPicker: ['*'],
        onyxiaColorArea: ['*'],
        onyxiaColorField: ['*'],
        onyxiaColorSlider: ['*'],
        onyxiaColorSwatch: ['*'],
        onyxiaPinInput: ['*'],
        onyxiaDateRangeInput: ['*'],
        onyxiaComplexSelector: ['*'],
        onyxiaTypeahead: ['*'],
        onyxiaTokenizer: ['*'],
        onyxiaPopover: ['*'],
        onyxiaHoverCard: ['*'],
        onyxiaDialog: ['*'],
        onyxiaAlertDialog: ['*'],
        onyxiaBottomSheet: ['*'],
        onyxiaDropdownMenu: ['*'],
        onyxiaContextMenu: ['*'],
        onyxiaMenuItem: ['*'],
        onyxiaTooltip: ['*'],
        onyxiaToastViewport: ['*'],
        onyxiaCommandPalette: ['*'],
        onyxiaPowerSearch: ['*'],
        onyxiaDataGrid: ['*'],
        onyxiaChart: ['*'],
        onyxiaRichTextEditor: ['*'],
        onyxiaImageCrop: ['*'],
        onyxiaXYPad: ['*'],
        onyxiaEasingEditor: ['*'],
        onyxiaSpringEditor: ['*'],
        onyxiaSelect: ['*'],
        onyxiaSlider: ['*'],
      },
    },
  },
}
