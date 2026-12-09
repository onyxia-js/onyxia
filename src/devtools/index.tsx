import "./devtools.css";
import { One, useWindowSize } from "one";
import { Menu, Tabs } from "one/ui";
import { useState } from "react";
import { ActionsPanel, type ActionResult } from "./ActionsPanel.js";
import {
  type Action,
  type Log,
  projectPath,
  sampleLogs,
  type Session,
  sessions,
} from "./demo.js";
import { StylesPanel, TweaksPanel } from "./Editors.js";
import { Icon } from "./Icon.js";
import { LogsPanel } from "./LogsPanel.js";

const tabs = [
  { id: "tweaks", label: "Tweaks" },
  { id: "styles", label: "Styles" },
  { id: "actions", label: "Actions" },
  { id: "logs", label: "Logs" },
  { id: "sessions", label: "Sessions" },
] as const;

type Workspace = { route: string; logs: Log[]; results: ActionResult[] };

function createWorkspace(session: Session): Workspace {
  return { route: "/", logs: sampleLogs(session), results: [] };
}

/**
 * Renders the standalone DevTools preview with sample sessions.
 * @param props - Pass `onKeepOnTopChange` to show the window pin control.
 */
export default function Devtools({
  onKeepOnTopChange,
}: {
  onKeepOnTopChange?: (pinned: boolean) => void;
} = {}) {
  const [session, setSession] = useState<Session>(sessions[0]);
  const [pinned, setPinned] = useState(false);
  const [tab, setTab] = useState("tweaks");
  const [feedback, setFeedback] = useState("");
  const [workspaces, setWorkspaces] = useState(() => ({
    web: createWorkspace(sessions[0]),
    ios: createWorkspace(sessions[1]),
  }));
  const { width } = useWindowSize();
  const workspace = workspaces[session.id];
  const compact = width > 0 && width < 400;
  const thirdTab = tab === "logs" || tab === "sessions" ? tab : "actions";
  const visibleTabs = compact
    ? tabs.filter((item, index) => index < 2 || item.id === thirdTab)
    : tabs;
  const overflowTabs = tabs.filter((item) => !visibleTabs.includes(item));

  function updateWorkspace(update: (current: Workspace) => Workspace) {
    setWorkspaces((current) => ({
      ...current,
      [session.id]: update(current[session.id]),
    }));
  }

  function run(action: Action, input: Record<string, string> = {}) {
    const at = new Date().toISOString().slice(11, 19);
    updateWorkspace((current) => {
      const failed = action.id === "navigate" && !input.path?.startsWith("/");
      const route =
        action.id === "navigate" && !failed ? input.path : current.route;
      const data = failed
        ? "Enter a route starting with /."
        : {
            platform: session.platform,
            route,
            ...(action.id === "log" && { message: input.message }),
            ...(action.id === "ready" && { ready: true }),
            ...(action.id === "reload" && { reloaded: true }),
          };
      const line =
        action.id === "log" ? input.message : `[actions] ${action.title}`;
      return {
        route,
        results: [
          { action, data, failed },
          ...current.results.filter((result) => result.action.id !== action.id),
        ],
        logs: [
          ...current.logs,
          {
            id: (current.logs.at(-1)?.id ?? -1) + 1,
            at,
            line,
            level: failed ? "error" : "info",
          },
        ],
      };
    });
  }

  return (
    <main className="devtools">
      <header className="dt-project">
        <Menu.Root>
          <Menu.Trigger
            className="dt-button dt-session"
            aria-label={`App session, ${session.platform} ${session.name}`}
          >
            <Icon name={session.icon} />
            <strong>{session.name}</strong>
            <Icon name="down" />
          </Menu.Trigger>
          <Menu.Popup className="dt-menu" align="start">
            {sessions.map((item) => (
              <Menu.Item
                className="dt-menu-item"
                key={item.id}
                onClick={() => setSession(item)}
              >
                <Icon name={item.icon} />
                {item.name} <span className="dt-meta">{item.platform}</span>
                {item.id === session.id && <Icon name="check" />}
              </Menu.Item>
            ))}
          </Menu.Popup>
        </Menu.Root>
        <Menu.Root>
          <Menu.Trigger
            className="dt-button dt-icon-button"
            aria-label="Project actions"
          >
            <Icon name="dots" />
          </Menu.Trigger>
          <Menu.Popup className="dt-menu" align="start">
            <Menu.Item
              className="dt-menu-item"
              onClick={async () =>
                setFeedback(
                  (await One.Clipboard.setString(projectPath))
                    ? "Path copied"
                    : "Could not copy path",
                )
              }
            >
              <Icon name="copy" /> Copy project path
            </Menu.Item>
          </Menu.Popup>
        </Menu.Root>
        <span className="dt-meta" role="status">
          {feedback}
        </span>
        <span className="dt-preview">Sample session</span>
        {onKeepOnTopChange && (
          <button
            className="dt-button dt-icon-button dt-pin"
            type="button"
            aria-label="Keep on top"
            aria-pressed={pinned}
            onClick={() => {
              onKeepOnTopChange(!pinned);
              setPinned(!pinned);
            }}
          >
            <Icon name="pin" />
          </button>
        )}
      </header>

      <Tabs.Root className="dt-tabs" value={tab} onValueChange={setTab}>
        <div className="dt-nav">
          <Tabs.List className="dt-tab-list" aria-label="DevTools panels">
            {visibleTabs.map((item) => (
              <Tabs.Tab className="dt-tab" key={item.id} value={item.id}>
                <Icon name={item.id} /> {item.label}
              </Tabs.Tab>
            ))}
          </Tabs.List>
          {overflowTabs.length > 0 && (
            <Menu.Root>
              <Menu.Trigger
                className="dt-button dt-icon-button"
                aria-label="More tabs"
              >
                <Icon name="dots" />
              </Menu.Trigger>
              <Menu.Popup className="dt-menu" align="end">
                {overflowTabs.map((item) => (
                  <Menu.Item
                    className="dt-menu-item"
                    key={item.id}
                    onClick={() => setTab(item.id)}
                  >
                    <Icon name={item.id} /> {item.label}
                  </Menu.Item>
                ))}
              </Menu.Popup>
            </Menu.Root>
          )}
        </div>
        <Tabs.Panel value="tweaks" className="dt-panel" keepMounted>
          <TweaksPanel session={session} />
        </Tabs.Panel>
        <Tabs.Panel value="styles" className="dt-panel" keepMounted>
          <StylesPanel session={session} />
        </Tabs.Panel>
        <Tabs.Panel value="actions" className="dt-panel" keepMounted>
          <ActionsPanel
            key={session.id}
            session={session}
            results={workspace.results}
            run={run}
          />
        </Tabs.Panel>
        <Tabs.Panel value="logs" className="dt-panel" keepMounted>
          <LogsPanel
            key={session.id}
            active={tab === "logs"}
            logs={workspace.logs}
            clear={() =>
              updateWorkspace((current) => ({ ...current, logs: [] }))
            }
          />
        </Tabs.Panel>
        <Tabs.Panel value="sessions" className="dt-panel" keepMounted>
          <SessionsPanel />
        </Tabs.Panel>
      </Tabs.Root>
    </main>
  );
}

function SessionsPanel() {
  const [diagnostics, setDiagnostics] = useState(false);
  return (
    <div className="dt-scroll dt-content">
      <h2 className="dt-heading">Sessions ({sessions.length})</h2>
      {sessions.map((session) => (
        <div className="dt-row" key={session.id}>
          <div className="dt-fill">
            <strong>{session.name}</strong>
            <div className="dt-meta">{session.target}</div>
          </div>
          <span className="dt-inline dt-meta">
            <Icon name={session.icon} /> {session.platform}
          </span>
          <span className="dt-badge">Ready</span>
        </div>
      ))}
      <button
        className="dt-button dt-diagnostics"
        type="button"
        aria-expanded={diagnostics}
        onClick={() => setDiagnostics(!diagnostics)}
      >
        <Icon name={diagnostics ? "down" : "right"} /> Diagnostics
      </button>
      {diagnostics && (
        <div className="dt-row">
          <code>one:dev-server</code>{" "}
          <span className="dt-meta">Sample backend</span>
        </div>
      )}
    </div>
  );
}
