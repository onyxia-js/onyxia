import { expect, test } from "bun:test";
import {
  attachDevActionHandler,
  attachDevEffectHandler,
  defineDevAction,
  defineDevEffect,
  devActionsRevision,
  listDevActions,
  registerDevAction,
  runDevAction,
  setDevActionNavigator,
} from "../dist/actions/registry.js";

const contract = (id: string) => ({
  id,
  title: id,
  description: "Exercise the development action registry.",
  effects: { summary: "Updates the local test fixture." },
});

test("actions validate input, apply defaults, and restore older handlers", async () => {
  const action = defineDevAction({
    ...contract("test.handler"),
    input: { fields: { count: { type: "integer", minimum: 0, default: 2 } } },
    result: { fields: { count: { type: "integer" } } },
  });
  const first = attachDevActionHandler(action, ({ count }) => ({ count }));
  const last = attachDevActionHandler(action, ({ count }) => ({
    count: Number(count) + 1,
  }));
  try {
    expect((await runDevAction(action)).result).toEqual({ count: 3 });
    expect((await runDevAction(action, { count: -1 })).error?.code).toBe(
      "invalid_selection",
    );
    expect((await runDevAction(action, { extra: true })).error?.code).toBe(
      "invalid_selection",
    );
    last();
    expect((await runDevAction(action)).result).toEqual({ count: 2 });
    first();
    expect(
      listDevActions().find(({ id }) => id === action.id)?.availability.ready,
    ).toBe(false);
  } finally {
    last();
    first();
    action.dispose();
  }
});

test("effects broadcast in order, even if an earlier handler fails", async () => {
  const effect = defineDevEffect(contract("test.broadcast"));
  const calls: string[] = [];
  const first = attachDevEffectHandler(
    effect,
    () => {
      calls.push("first");
      throw new Error("Example failure");
    },
    { label: "First screen" },
  );
  const second = attachDevEffectHandler(effect, () => {
    calls.push("second");
  });
  try {
    const outcome = await runDevAction(effect);
    expect(calls).toEqual(["first", "second"]);
    expect(outcome.handlers?.map(({ status }) => status)).toEqual([
      "failed",
      "succeeded",
    ]);
    expect(outcome.error?.failures?.[0]).toMatchObject({
      label: "First screen",
      message: "Example failure",
    });
    first();
    expect((await runDevAction(effect)).result).toEqual({ handlerCount: 1 });
    second();
    expect((await runDevAction(effect)).result).toEqual({ handlerCount: 0 });
  } finally {
    first();
    second();
    effect.dispose();
  }
});

test("a timeout reports promptly while holding the serial slot until the handler settles", async () => {
  const gate = Promise.withResolvers<void>();
  const entered = Promise.withResolvers<AbortSignal>();
  const first = registerDevAction({
    ...contract("test.deadline"),
    execution: { timeoutMs: 30 },
    async run(_input, { signal, reportPartialEffect }) {
      reportPartialEffect("started");
      entered.resolve(signal);
      await gate.promise;
    },
  });
  let secondRan = false;
  const second = registerDevAction({
    ...contract("test.queued"),
    run() {
      secondRan = true;
    },
  });
  try {
    const pending = runDevAction("test.deadline");
    const signal = await entered.promise;
    const queued = runDevAction("test.queued");
    expect(await pending).toMatchObject({
      status: "failed",
      error: { code: "timeout" },
      partialEffects: ["started"],
    });
    expect(signal.aborted).toBe(true);
    expect(secondRan).toBe(false);
    gate.resolve();
    expect((await queued).status).toBe("succeeded");
    expect(secondRan).toBe(true);
  } finally {
    gate.resolve();
    first.dispose();
    second.dispose();
  }
});

test("route-owned actions navigate, wait on readiness, and validate output", async () => {
  const action = defineDevAction({
    ...contract("test.route"),
    route: "/checkout",
    result: { fields: { count: { type: "integer" } } },
  });
  const visited: string[] = [];
  let detach: (() => void) | undefined;
  const removeNavigator = setDevActionNavigator({
    async navigate(url) {
      visited.push(url);
      detach = attachDevActionHandler(action, () => ({ count: "invalid" }), {
        readiness: {
          snapshot: () => "waiting",
          async wait() {
            return "ready";
          },
        },
      });
      return { ok: true, route: url };
    },
    location: () => undefined,
    subscribe: () => () => {},
  });
  try {
    const outcome = await runDevAction(action);
    expect(visited).toEqual(["/checkout"]);
    expect(outcome).toMatchObject({
      status: "failed",
      error: { code: "execution_failure" },
      readiness: ["ready"],
      partialEffects: ["navigated to /checkout"],
    });
    expect(
      (
        await runDevAction(
          action,
          {},
          { registryRevision: devActionsRevision() - 1 },
        )
      ).error?.code,
    ).toBe("stale_identity");
  } finally {
    detach?.();
    removeNavigator();
    action.dispose();
  }
});
