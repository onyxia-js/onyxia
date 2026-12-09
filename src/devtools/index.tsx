import "./devtools.css";
import { useWindowSize } from "one";
import { Menu, Tabs } from "one/ui";
import { useState } from "react";
import { ActionsPanel, type ActionResult } from "./ActionsPanel.js";
import { ProjectBar, TabBar } from "./Chrome.js";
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
  const [tab, setTab] = useState("tweaks");
  const [workspaces, setWorkspaces] = useState(() => ({
    web: createWorkspace(sessions[0]),
    ios: createWorkspace(sessions[1]),
  }));
  const { width } = useWindowSize();
  const workspace = workspaces[session.id];
  const visibleCount =
    width > 0 && width < 370
      ? Math.min(4, Math.max(1, Math.floor((width - 40) / 70)))
      : tabs.length;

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
      <ProjectBar path={projectPath} onKeepOnTopChange={onKeepOnTopChange}>
        <Menu.Root>
          <Menu.Trigger
            className="dt-button dt-session-trigger"
            aria-label={`App session, ${session.platform} ${session.name}`}
          >
            <span className="dt-session-platform-icon">
              <Icon name={session.icon} />
            </span>
            <span className="dt-project-name">{session.name}</span>
            <Icon name="down" />
          </Menu.Trigger>
          <Menu.Popup className="dt-menu dt-session-menu" align="start">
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
      </ProjectBar>

      <Tabs.Root className="dt-tabs" value={tab} onValueChange={setTab}>
        <TabBar
          tabs={tabs}
          selected={tab}
          select={setTab}
          visibleCount={visibleCount}
        />
        <Tabs.Panel value="tweaks" className="dt-panel" keepMounted>
          <TweaksPanel session={session} />
        </Tabs.Panel>
        <Tabs.Panel value="styles" className="dt-panel" keepMounted>
          <StylesPanel session={session} />
        </Tabs.Panel>
        <Tabs.Panel value="actions" className="dt-panel" keepMounted>
          <ActionsPanel
            key={session.id}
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
      <h2 className="dt-heading dt-heading-first">
        Sessions ({sessions.length})
      </h2>
      {sessions.map((session) => (
        <div className="dt-row" key={session.id}>
          <div className="dt-fill">{session.name}</div>
          <span className="dt-inline dt-platform">
            <span className="dt-session-platform-icon">
              <Icon name={session.icon} />
            </span>
            <span className="dt-meta">{session.platform}</span>
          </span>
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
