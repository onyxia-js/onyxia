import { expect, test } from "bun:test";

test("the package has no root entry point", async () => {
  await expect(import("onyxia")).rejects.toThrow();
});
