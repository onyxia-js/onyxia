import { Menu } from "one/ui";
import { type ReactNode, useState } from "react";
import { sampleElements, type Session, tweakDefaults } from "./demo.js";
import { Icon } from "./Icon.js";

const tweakGroups = [
  { title: "Framework", keys: ["Slow animations"] },
  {
    title: "Appearance",
    keys: ["Card spacing", "Corner radius", "Accent color"],
  },
  { title: "Debug", keys: ["Show layout guides"] },
] as const;

type Value = string | boolean;

function useEdits<T extends Record<string, Value>>(initial: T) {
  const [saved, setSaved] = useState(initial);
  const [values, setValues] = useState(initial);
  const [status, setStatus] = useState("");
  const dirty = Object.keys(values).filter((key) => values[key] !== saved[key]);
  function change<K extends keyof T>(key: K, value: T[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    setStatus("");
  }
  function remove(key: keyof T) {
    setValues((current) => {
      const next = { ...current };
      delete next[key];
      return next;
    });
    setStatus("");
  }
  function revert() {
    setValues(saved);
    setStatus("");
  }
  function save() {
    setSaved(values);
    setStatus("Saved in this preview");
  }
  return { values, saved, dirty, status, change, remove, revert, save };
}

export function TweaksPanel({ session }: { session: Session }) {
  const [query, setQuery] = useState("");
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const edits =
    useEdits<Record<keyof typeof tweakDefaults, Value>>(tweakDefaults);
  const filter = query.trim().toLowerCase();
  const groups = tweakGroups
    .map(({ title, keys }) => ({
      title,
      keys: keys.filter(
        (key) =>
          title.toLowerCase().includes(filter) ||
          key.toLowerCase().includes(filter),
      ),
    }))
    .filter(({ keys }) => keys.length);

  return (
    <>
      <EditorToolbar
        label="Filter tweaks"
        query={query}
        setQuery={setQuery}
        session={session}
      />
      <div className="dt-scroll dt-editor-content">
        {groups.map(({ title, keys }) => {
          const open = Boolean(filter) || !collapsed.includes(title);
          return (
            <section className="dt-editor-group" key={title}>
              <h2>
                <button
                  type="button"
                  className="dt-button dt-disclosure"
                  aria-expanded={open}
                  disabled={Boolean(filter)}
                  onClick={() =>
                    setCollapsed(
                      open
                        ? collapsed.concat(title)
                        : collapsed.filter((item) => item !== title),
                    )
                  }
                >
                  <Icon name={open ? "down" : "right"} /> {title}
                </button>
              </h2>
              {open &&
                keys.map((key) => (
                  <EditorRow
                    key={key}
                    name={key}
                    value={edits.values[key]}
                    dirty={edits.dirty.includes(key)}
                    change={(value) => edits.change(key, value)}
                    revert={() => edits.change(key, edits.saved[key])}
                  />
                ))}
            </section>
          );
        })}
        {!groups.length && (
          <p className="dt-empty">No tweaks match your filter.</p>
        )}
      </div>
      <EditorFooter {...edits} />
    </>
  );
}

export function StylesPanel({ session }: { session: Session }) {
  const [element, setElement] = useState(0);
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState(false);

  return (
    <>
      <EditorToolbar
        label="Filter properties"
        query={query}
        setQuery={setQuery}
        session={session}
      >
        <Menu.Root>
          <Menu.Trigger
            className="dt-button dt-icon-button"
            aria-label="Pick element"
          >
            <Icon name="pick" />
          </Menu.Trigger>
          <Menu.Popup className="dt-menu" align="end">
            {sampleElements.map((item, index) => (
              <Menu.Item
                className="dt-menu-item"
                key={item.selector}
                onClick={() => {
                  setElement(index);
                  setQuery("");
                  setExpanded(false);
                }}
              >
                {item.name} <code>{item.selector}</code>
              </Menu.Item>
            ))}
          </Menu.Popup>
        </Menu.Root>
      </EditorToolbar>
      {sampleElements.map((item, index) => (
        <StyleProperties
          key={item.selector}
          properties={item.properties}
          active={index === element}
          query={query}
        >
          <div className="dt-element">
            <button
              type="button"
              className="dt-button dt-element-summary"
              aria-expanded={expanded}
              onClick={() => setExpanded(!expanded)}
            >
              <span className="dt-fill">
                <strong>{item.name}</strong>
                <code>{item.selector}</code>
              </span>
              <Icon name={expanded ? "down" : "right"} />
            </button>
            {expanded && (
              <div className="dt-element-details">
                <div>
                  Classes <code>{item.classes}</code>
                </div>
                <div>
                  Path <code>{item.path}</code>
                </div>
              </div>
            )}
          </div>
        </StyleProperties>
      ))}
    </>
  );
}

function StyleProperties({
  active,
  properties,
  query,
  children,
}: {
  active: boolean;
  properties: Record<string, string>;
  query: string;
  children: ReactNode;
}) {
  const edits = useEdits(properties);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [value, setValue] = useState("");
  if (!active) return null;

  const visible = Object.entries(edits.values).filter(([key]) =>
    key.toLowerCase().includes(query.trim().toLowerCase()),
  );

  return (
    <>
      <div className="dt-scroll dt-editor-content">
        {children}
        <section className="dt-editor-group">
          <h2 className="dt-heading">Inline styles</h2>
          {visible.map(([key, current]) => (
            <EditorRow
              key={key}
              name={key}
              value={current}
              dirty={edits.dirty.includes(key)}
              change={(next) => edits.change(key, String(next))}
              revert={() => {
                if (edits.saved[key] === undefined) {
                  edits.remove(key);
                } else {
                  edits.change(key, edits.saved[key]);
                }
              }}
            />
          ))}
          {!visible.length && (
            <p className="dt-empty">No properties match your filter.</p>
          )}
        </section>
        {adding ? (
          <form
            className="dt-add-property"
            onSubmit={(event) => {
              event.preventDefault();
              if (!name.trim() || !value.trim()) return;
              edits.change(name.trim(), value.trim());
              setName("");
              setValue("");
              setAdding(false);
            }}
          >
            <input
              className="dt-input"
              aria-label="Property name"
              placeholder="Property name"
              required
              value={name}
              onChange={(event) => setName(event.currentTarget.value)}
            />
            <input
              className="dt-input"
              aria-label="Property value"
              placeholder="Value"
              required
              value={value}
              onChange={(event) => setValue(event.currentTarget.value)}
            />
            <button className="dt-button dt-primary" type="submit">
              Add
            </button>
            <button
              className="dt-button"
              type="button"
              onClick={() => setAdding(false)}
            >
              Cancel
            </button>
          </form>
        ) : (
          <button
            className="dt-button"
            type="button"
            onClick={() => setAdding(true)}
          >
            <Icon name="plus" /> Add property
          </button>
        )}
      </div>
      <EditorFooter {...edits} />
    </>
  );
}

function EditorToolbar({
  label,
  query,
  setQuery,
  session,
  children,
}: {
  label: string;
  query: string;
  setQuery: (query: string) => void;
  session: Session;
  children?: ReactNode;
}) {
  return (
    <div className="dt-toolbar dt-editor-toolbar">
      <input
        className="dt-input dt-fill"
        aria-label={label}
        placeholder={label}
        value={query}
        onChange={(event) => setQuery(event.currentTarget.value)}
      />
      <span className="dt-inline dt-meta">
        <Icon name={session.icon} /> {session.platform}
      </span>
      {children}
    </div>
  );
}

function EditorRow({
  name,
  value,
  dirty,
  change,
  revert,
}: {
  name: string;
  value: Value;
  dirty: boolean;
  change: (value: Value) => void;
  revert: () => void;
}) {
  return (
    <div className={`dt-editor-row${dirty ? " dt-dirty" : ""}`}>
      <span className="dt-fill">{name}</span>
      <div className="dt-editor-value">
        {typeof value === "boolean" ? (
          <button
            type="button"
            role="switch"
            className={value ? "dt-switch dt-switch-on" : "dt-switch"}
            aria-checked={value}
            aria-label={name}
            onClick={() => change(!value)}
          >
            <span />
          </button>
        ) : (
          <input
            className="dt-input"
            aria-label={name}
            value={value}
            onChange={(event) => change(event.currentTarget.value)}
          />
        )}
      </div>
      <button
        className="dt-button dt-icon-button dt-revert"
        type="button"
        aria-label={`Revert ${name}`}
        disabled={!dirty}
        onClick={revert}
      >
        <Icon name="revert" />
      </button>
    </div>
  );
}

function EditorFooter({
  dirty,
  status,
  revert,
  save,
}: {
  dirty: string[];
  status: string;
  revert: () => void;
  save: () => void;
}) {
  if (!dirty.length && !status) return null;
  return (
    <footer className="dt-footer">
      <span
        className="dt-fill dt-meta"
        role="status"
        data-testid="editor-status"
      >
        {dirty.length
          ? `${dirty.length} unsaved ${dirty.length === 1 ? "change" : "changes"}`
          : status}
      </span>
      {dirty.length > 0 && (
        <>
          <button className="dt-button" type="button" onClick={revert}>
            Revert
          </button>
          <button className="dt-button dt-primary" type="button" onClick={save}>
            Save to source
          </button>
        </>
      )}
    </footer>
  );
}
