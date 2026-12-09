import { expect, test } from "bun:test";
import {
  attachActionHandler,
  attachEffectHandler,
  defineAction,
  defineEffect,
  actionsRevision,
  listActions,
  registerAction,
  runAction,
  setActionNavigator,
} from "../dist/actions/registry.js";

const contract = (id: string) => ({
  id,
  title: id,
  description: "Exercise the action registry.",
  effects: { summary: "Updates the local test fixture." },
});

test("actions validate input, apply defaults, and restore older handlers", async () => {
  const action = defineAction({
    ...contract("test.handler"),
    input: { fields: { count: { type: "integer", minimum: 0, default: 2 } } },
    result: { fields: { count: { type: "integer" } } },
  });
  const first = attachActionHandler(action, ({ count }) => ({ count }));
  const last = attachActionHandler(action, ({ count }) => ({
    count: Number(count) + 1,
  }));
  try {
    expect((await runAction(action)).result).toEqual({ count: 3 });
    expect((await runAction(action, { count: -1 })).error?.code).toBe(
      "invalid_selection",
    );
    expect((await runAction(action, { extra: true })).error?.code).toBe(
      "invalid_selection",
    );
    last();
    expect((await runAction(action)).result).toEqual({ count: 2 });
    first();
    expect(
      listActions().find(({ id }) => id === action.id)?.availability.ready,
    ).toBe(false);
  } finally {
    last();
    first();
    action.dispose();
  }
});

test("effects broadcast in order, even if an earlier handler fails", async () => {
  const effect = defineEffect(contract("test.broadcast"));
  const calls: string[] = [];
  const first = attachEffectHandler(
    effect,
    () => {
      calls.push("first");
      throw new Error("Example failure");
    },
    { label: "First screen" },
  );
  const second = attachEffectHandler(effect, () => {
    calls.push("second");
  });
  try {
    const outcome = await runAction(effect);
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
    expect((await runAction(effect)).result).toEqual({ handlerCount: 1 });
    second();
    expect((await runAction(effect)).result).toEqual({ handlerCount: 0 });
  } finally {
    first();
    second();
    effect.dispose();
  }
});

test("a timeout reports promptly while holding the serial slot until the handler settles", async () => {
  const gate = Promise.withResolvers<void>();
  const entered = Promise.withResolvers<AbortSignal>();
  const first = registerAction({
    ...contract("test.deadline"),
    execution: { timeoutMs: 30 },
    async run(_input, { signal, reportPartialEffect }) {
      reportPartialEffect("started");
      entered.resolve(signal);
      await gate.promise;
    },
  });
  let secondRan = false;
  const second = registerAction({
    ...contract("test.queued"),
    run() {
      secondRan = true;
    },
  });
  try {
    const pending = runAction("test.deadline");
    const signal = await entered.promise;
    const queued = runAction("test.queued");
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

test("route-owned actions navigate and validate the awaited handler result", async () => {
  const action = defineAction({
    ...contract("test.route"),
    route: "/checkout",
    result: { fields: { count: { type: "integer" } } },
  });
  const visited: string[] = [];
  let detach: (() => void) | undefined;
  const removeNavigator = setActionNavigator({
    async navigate(url) {
      visited.push(url);
      detach = attachActionHandler(action, async () => ({
        count: "invalid",
      }));
      return { ok: true, route: url };
    },
    location: () => undefined,
    subscribe: () => () => {},
  });
  try {
    const outcome = await runAction(action);
    expect(visited).toEqual(["/checkout"]);
    expect(outcome).toMatchObject({
      status: "failed",
      error: { code: "execution_failure" },
      partialEffects: ["navigated to /checkout"],
    });
    expect(
      (await runAction(action, {}, { registryRevision: actionsRevision() - 1 }))
        .error?.code,
    ).toBe("stale_identity");
  } finally {
    detach?.();
    removeNavigator();
    action.dispose();
  }
});
