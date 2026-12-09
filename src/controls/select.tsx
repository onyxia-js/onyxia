import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  classNames,
  containsFocus,
  type ControlKeyEvent,
  describedBy,
  FieldFrame,
  TextInput,
} from "./editors";

/** An option for a selection or segmented control. */
export type ControlOption = {
  /** Unique value within this control. */
  value: string;
  /** Visible text and accessible option name. */
  label: string;
  /** Optional explanatory text below the option. */
  description?: string;
  /** Prevents selection and skips this option in keyboard navigation. */
  disabled?: boolean;
};

type SelectBaseProps = {
  /** Stable ID of the trigger. */
  id?: string;
  /** CSS class on the outer control. */
  className?: string;
  /** Visible, associated field label. */
  label: string;
  /** Additional accessible field instructions. */
  description?: ReactNode;
  /** Visible error and accessible error description. */
  error?: ReactNode;
  /** Choices displayed in order. */
  options: readonly ControlOption[];
  /** Text before any option is selected. */
  placeholder?: string;
  /** Prevents interaction. */
  disabled?: boolean;
  /** Adds a field to filter the choices by label. */
  searchable?: boolean;
  /** Accessible name of the filter field. */
  searchLabel?: string;
  /** Shown when no options match the filter. */
  emptyText?: string;
  /** Name used to submit selected values with a form. */
  name?: string;
};

type SingleSelectProps = SelectBaseProps & {
  /** Selects at most one option. */
  multiple?: false;
  /** The controlled selection, or null for an empty selection. */
  value?: string | null;
  /** The initial uncontrolled selection. */
  defaultValue?: string | null;
  /** Receives a selected value. */
  onValueChange?: (value: string) => void;
};

type MultipleSelectProps = SelectBaseProps & {
  /** Allows multiple options to be selected. */
  multiple: true;
  /** The controlled selection. */
  value?: readonly string[];
  /** The initial uncontrolled selection. */
  defaultValue?: readonly string[];
  /** Receives the next set of selected values. */
  onValueChange?: (value: string[]) => void;
};

/** Controlled or uncontrolled single- and multiple-selection props. */
export type SelectProps = SingleSelectProps | MultipleSelectProps;

/** A shared select with an inline listbox, keyboard navigation and optional filtering. */
export function Select(props: SelectProps) {
  const {
    className,
    disabled,
    label,
    description,
    error,
    name,
    options,
    placeholder = "Select an option",
    searchable,
    searchLabel = "Filter options",
    emptyText = "No options",
  } = props;
  const generated = useId();
  const id = props.id ?? generated;
  const listId = `${id}-options`;
  const [inner, setInner] = useState(props.defaultValue);
  const value = props.value === undefined ? inner : props.value;
  const values = typeof value === "string" ? [value] : (value ?? []);
  const [expanded, setExpanded] = useState(false);
  const [query, setQuery] = useState("");
  const wrapper = useRef<HTMLFieldSetElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [focused, setFocused] = useState<string>();
  const pendingFocus = useRef<string | undefined>(undefined);
  const nodes = useRef(new Map<string, HTMLButtonElement>());
  const typeahead = useRef({ text: "", time: 0 });
  const open = expanded && !disabled;
  useLayoutEffect(() => {
    if (open && pendingFocus.current !== undefined) {
      nodes.current.get(pendingFocus.current)?.focus();
      pendingFocus.current = undefined;
    }
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const dismiss = (event: Event) => {
      const element = wrapper.current;
      if (element && !containsFocus(element, event.target)) {
        setExpanded(false);
        setQuery("");
        setFocused(undefined);
        typeahead.current = { text: "", time: 0 };
      }
    };
    document.addEventListener("pointerdown", dismiss, true);
    return () => document.removeEventListener("pointerdown", dismiss, true);
  }, [open]);
  const visible = options.filter((option) =>
    option.label.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()),
  );
  const enabled = visible.filter((item) => !item.disabled);
  const selected = options.filter((item) => values.includes(item.value));
  const focus = (item?: ControlOption) => {
    if (item) nodes.current.get(item.value)?.focus();
  };
  const close = (restore = false) => {
    if (restore) trigger.current?.focus();
    setExpanded(false);
    setQuery("");
    setFocused(undefined);
    typeahead.current = { text: "", time: 0 };
  };
  const choose = (item: ControlOption) => {
    if (item.disabled || disabled) return;
    if (props.multiple) {
      const next = values.includes(item.value)
        ? values.filter((key) => key !== item.value)
        : [...values, item.value];
      if (props.value === undefined) setInner(next);
      props.onValueChange?.(next);
    } else {
      if (props.value === undefined) setInner(item.value);
      if (value !== item.value) props.onValueChange?.(item.value);
      close(true);
    }
  };

  const navigate = (event: ControlKeyEvent, current?: string) => {
    const index = enabled.findIndex((item) => item.value === current);
    const last = enabled.length - 1;
    switch (event.key) {
      case "ArrowDown":
        focus(enabled[index === last ? 0 : index + 1]);
        break;
      case "ArrowUp":
        focus(enabled[index <= 0 ? last : index - 1]);
        break;
      case "Home":
        focus(enabled[0]);
        break;
      case "End":
        focus(enabled[last]);
        break;
      default: {
        if (
          current === undefined ||
          event.key.length !== 1 ||
          event.key === " " ||
          event.altKey ||
          event.ctrlKey ||
          event.metaKey ||
          event.isComposing
        )
          return;
        const time = Date.now();
        const key = event.key.toLocaleLowerCase();
        const prior =
          time - typeahead.current.time < 600 ? typeahead.current.text : "";
        const text = prior + key;
        typeahead.current = { text, time };
        const repeated = [...text].every((letter) => letter === key);
        const start = repeated ? index + 1 : Math.max(0, index);
        focus(
          [...enabled.slice(start), ...enabled.slice(0, start)].find((item) =>
            item.label.toLocaleLowerCase().startsWith(repeated ? key : text),
          ),
        );
      }
    }
    event.preventDefault();
  };

  const summary = selected.map((item) => item.label).join(", ");
  const tabStop = (
    enabled.find((item) => item.value === focused) ??
    selected.find((item) => enabled.includes(item)) ??
    enabled[0]
  )?.value;

  return (
    <FieldFrame
      id={id}
      label={label}
      description={description}
      error={error}
      disabled={disabled}
    >
      <fieldset
        ref={wrapper}
        aria-labelledby={`${id}-label`}
        className={classNames("ox-control-select", className)}
        onKeyDown={(event) => {
          if (open && event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            close(true);
          }
        }}
        onBlur={(event) => {
          if (
            open &&
            event.relatedTarget &&
            !containsFocus(event.currentTarget, event.relatedTarget)
          )
            close();
        }}
      >
        <button
          id={id}
          ref={trigger}
          type="button"
          className="ox-control-box ox-control-select-trigger"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          aria-labelledby={`${id}-label ${id}-summary`}
          aria-describedby={describedBy(id, description, error)}
          aria-invalid={error != null || undefined}
          disabled={disabled}
          onClick={() => (open ? close() : setExpanded(true))}
          onKeyDown={(event) => {
            if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
            event.preventDefault();
            const target =
              event.key === "ArrowUp"
                ? enabled.at(-1)
                : (enabled.find((item) => values.includes(item.value)) ??
                  enabled[0]);
            if (open) focus(target);
            else {
              setExpanded(true);
              // The layout effect moves focus after the new options have mounted.
              pendingFocus.current = target?.value;
            }
          }}
        >
          <span id={`${id}-summary`} data-placeholder={!summary || undefined}>
            {summary || placeholder}
          </span>
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>
        {open && (
          <div className="ox-control-select-panel">
            {searchable && (
              <TextInput
                type="search"
                aria-label={searchLabel}
                placeholder={searchLabel}
                value={query}
                onValueChange={setQuery}
                onKeyDown={(event) => {
                  if (event.key === "ArrowDown" || event.key === "ArrowUp")
                    navigate(event);
                }}
              />
            )}
            <div
              id={listId}
              role="listbox"
              aria-labelledby={`${id}-label`}
              aria-multiselectable={props.multiple || undefined}
              className="ox-control-select-list"
            >
              {visible.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  role="option"
                  ref={(node) => {
                    if (node) nodes.current.set(item.value, node);
                    else nodes.current.delete(item.value);
                  }}
                  aria-selected={values.includes(item.value)}
                  disabled={item.disabled}
                  tabIndex={item.value === tabStop ? 0 : -1}
                  className="ox-control-option"
                  onClick={() => choose(item)}
                  onFocus={() => setFocused(item.value)}
                  onKeyDown={(event) => navigate(event, item.value)}
                >
                  <span>{item.label}</span>
                  {item.description && (
                    <span className="ox-control-help">{item.description}</span>
                  )}
                </button>
              ))}
            </div>
            {!visible.length && (
              <div role="status" className="ox-control-help">
                {emptyText}
              </div>
            )}
          </div>
        )}
        {name &&
          values.map((key) => (
            <input
              key={key}
              type="hidden"
              name={name}
              value={key}
              disabled={disabled}
            />
          ))}
      </fieldset>
    </FieldFrame>
  );
}
