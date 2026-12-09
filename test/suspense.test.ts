import { expect, test } from "bun:test";
import { waitForAssets } from "../src/suspense/asset-loads.js";

test("a group shares its promise and reports failure while another asset is pending", async () => {
  const slow = Promise.withResolvers<void>();
  const broken = Promise.withResolvers<void>();
  const group = waitForAssets([slow.promise, broken.promise]);

  expect(waitForAssets([slow.promise, broken.promise])).toBe(group);
  broken.reject(new Error("Image unavailable"));
  await expect(group).rejects.toThrow("Image unavailable");

  const retry = Promise.resolve();
  const retriedGroup = waitForAssets([slow.promise, retry]);
  expect(retriedGroup).not.toBe(group);
  slow.resolve();
  await expect(retriedGroup).resolves.toBeUndefined();
});
