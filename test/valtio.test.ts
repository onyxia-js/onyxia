import { expect, test } from "bun:test";
import {
  onMount,
  proxy,
  readonly,
  ref,
  snapshot,
  subscribe,
} from "onyxia/valtio";
import { acquireProxyRoot } from "../dist/valtio/state.js";

test("Valtio container actions work from a point-in-time snapshot", () => {
  const state$ = proxy({ count: 0, increment });
  const counter$ = readonly(state$);
  const counter = snapshot(counter$);
  const counts: number[] = [];
  const unsubscribe = subscribe(
    counter$,
    () => counts.push(counter$.count),
    true,
  );

  expect(counter$).toBe(state$);
  counter.increment();
  unsubscribe();
  counter$.increment();

  expect(counter.count).toBe(0);
  expect(snapshot(counter$).count).toBe(2);
  expect(counts).toEqual([1]);

  function increment() {
    state$.count += 1;
  }
});

test("composed proxies mount once across roots and reconcile when child identity changes", async () => {
  const events: string[] = [];
  const first = createChild("first");
  const second = createChild("second");
  const parent = proxy({ child: first });
  const opaqueParent = proxy({ child: ref(createChild("opaque")) });
  const releaseParent = acquireProxyRoot(readonly(parent));
  const releaseFirst = acquireProxyRoot(first);
  const releaseOpaqueParent = acquireProxyRoot(opaqueParent);

  try {
    expect(events).toEqual(["mount:first"]);
    parent.child = second;
    await Promise.resolve();
    await Promise.resolve();
    expect(events).toEqual(["mount:first", "mount:second"]);
  } finally {
    releaseOpaqueParent();
    releaseFirst();
    releaseParent();
  }

  expect(events).toEqual([
    "mount:first",
    "mount:second",
    "cleanup:first",
    "cleanup:second",
  ]);

  function createChild(name: string) {
    const state = proxy({ name });
    onMount(state, () => {
      events.push(`mount:${name}`);
      return () => {
        events.push(`cleanup:${name}`);
      };
    });
    return readonly(state);
  }
});
