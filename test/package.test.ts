import { expect, test } from "bun:test";

test("the built package can be imported by name", async () => {
  const entry = await import("onyxia");
  expect(entry).toBeDefined();
});
