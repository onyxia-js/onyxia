import { expect, test } from "@playwright/test";

test("keyboard sorting previews, cancels, and commits with focus", async ({
  page,
}) => {
  await page.goto("/sortable-list");
  const handle = page.getByRole("button", { name: "Drag Item 1", exact: true });
  const first = page.getByTestId("sortable-position-0");
  const second = page.getByTestId("sortable-position-1");
  const announcement = page.getByRole("status");
  await handle.focus();
  const firstY = await first.evaluate(
    (node) => node.getBoundingClientRect().top,
  );
  const secondY = await second.evaluate(
    (node) => node.getBoundingClientRect().top,
  );
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowDown");
  await expect(page.getByTestId("sortable-drop-after-1")).toHaveCount(1);
  await expect(first).toHaveText("Item 1");
  await expect
    .poll(() => second.evaluate((node) => node.getBoundingClientRect().top))
    .toBeCloseTo(firstY, 1);
  await page.keyboard.press("Escape");
  await expect
    .poll(() => second.evaluate((node) => node.getBoundingClientRect().top))
    .toBeCloseTo(secondY, 1);
  await expect(announcement).toHaveText("Canceled moving Item 1.");
  await expect(announcement).not.toHaveAttribute("data-sort-reorder");
  await expect(handle).toBeFocused();

  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(first).toHaveText("Item 2");
  await expect(second).toHaveText("Item 1");
  await expect(handle).toBeFocused();
  const move = await announcement.getAttribute("data-sort-reorder");
  expect(JSON.parse(move ?? "null")).toEqual({
    id: "Item 1",
    from: 0,
    to: 1,
    input: "keyboard",
    previousId: "Item 2",
    nextId: "Item 3",
  });
});

test("windowed keyboard sorting can cancel or drop at an unmounted end", async ({
  page,
}) => {
  await page.goto("/sortable-windowed");
  const source = page.getByRole("button", { name: "Drag item 1", exact: true });
  const viewport = page.getByTestId("windowed-viewport");
  const last = page.getByTestId("windowed-position-999");
  await expect(last).toHaveCount(0);
  await source.focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("End");
  await expect(last).toHaveText("Item 1000");
  await page.keyboard.press("Escape");
  await expect.poll(() => viewport.evaluate((node) => node.scrollTop)).toBe(0);
  await expect(last).toHaveCount(0);
  await expect(source).toBeFocused();

  await page.keyboard.press("Enter");
  await page.keyboard.press("End");
  await expect(last).toHaveText("Item 1000");
  await page.keyboard.press("Enter");
  await expect(last).toHaveText("Item 1");
  await expect(source).toBeFocused();
  expect(await viewport.getByRole("listitem").count()).toBeLessThan(20);
});

test.describe("touch arbitration", () => {
  test.use({ hasTouch: true, viewport: { width: 414, height: 896 } });

  test("a handle drag reorders and a subsequent body swipe scrolls", async ({
    page,
    context,
    browserName,
  }) => {
    test.skip(
      browserName !== "chromium",
      "Touch dispatch uses Chromium’s DevTools protocol.",
    );
    await page.goto("/sortable-list");
    const viewport = page.getByTestId("sortable-viewport");
    const handle = page.getByRole("button", {
      name: "Drag Item 1",
      exact: true,
    });
    const first = page.getByTestId("sortable-position-0");
    const second = page.getByTestId("sortable-position-1");
    const cdp = await context.newCDPSession(page);
    async function swipe(x: number, y: number, distance: number) {
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [{ x, y }],
      });
      for (let step = 1; step <= 12; step++) {
        await cdp.send("Input.dispatchTouchEvent", {
          type: "touchMove",
          touchPoints: [{ x, y: y + (distance * step) / 12 }],
        });
      }
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchEnd",
        touchPoints: [],
      });
    }

    const start = await handle.boundingBox();
    if (!start) throw new Error("Sortable handle has no bounds");
    await swipe(start.x + start.width / 2, start.y + start.height / 2, 65);
    await expect(first).toHaveText("Item 2");
    await expect(second).toHaveText("Item 1");
    expect(await viewport.evaluate((node) => node.scrollTop)).toBe(0);

    const bounds = await viewport.boundingBox();
    if (!bounds) throw new Error("Sortable viewport has no bounds");
    await swipe(bounds.x + 100, bounds.y + 200, -110);
    await expect
      .poll(() => viewport.evaluate((node) => node.scrollTop))
      .toBeGreaterThan(0);
    await expect(first).toHaveText("Item 2");
    await expect(second).toHaveText("Item 1");
  });
});

test("replacing a dragged handle ignores the old release and permits a new sort", async ({
  page,
}) => {
  await page.goto("/sortable-list");
  const handle = page.getByRole("button", { name: "Drag Item 1", exact: true });
  const first = page.getByTestId("sortable-position-0");
  const announcement = page.getByRole("status");

  async function beginDrag() {
    await expect(handle).toBeVisible();
    const bounds = await handle.boundingBox();
    if (!bounds) throw new Error("Sortable handle has no bounds");
    const x = bounds.x + bounds.width / 2;
    const y = bounds.y + bounds.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y + 68, { steps: 8 });
    await expect(page.getByTestId("sortable-drop-after-1")).toHaveCount(1);
  }

  await beginDrag();
  await page
    .getByRole("button", { name: "Reset order" })
    .evaluate((button) => button.click());
  await expect(announcement).toHaveText("Canceled moving Item 1.");
  await page.mouse.up();
  await expect(first).toHaveText("Item 1");
  await expect(announcement).not.toHaveAttribute("data-sort-reorder");

  await beginDrag();
  await page.mouse.up();
  await expect(first).toHaveText("Item 2");
  await expect(announcement).toHaveText("Dropped Item 1, position 2 of 18.");
});

test("keyboard focus survives accepted and discarded controlled saves", async ({
  page,
}) => {
  await page.goto("/sortable-list");
  await page.getByRole("button", { name: "Confirm moves" }).click();
  const handle = page.getByRole("button", { name: "Drag Item 1", exact: true });
  const first = page.getByTestId("sortable-position-0");
  const second = page.getByTestId("sortable-position-1");

  async function requestMove(direction: "ArrowDown" | "ArrowUp") {
    await handle.focus();
    await page.keyboard.press("Enter");
    await page.keyboard.press(direction);
    await page.keyboard.press("Enter");
    await expect(handle).toBeDisabled();
  }

  await requestMove("ArrowDown");
  await expect(first).toHaveText("Item 1");
  // Complete the deferred save without moving focus to the sandbox control.
  await page
    .getByRole("button", { name: "Apply move" })
    .evaluate((button) => button.click());
  await expect(second).toHaveText("Item 1");
  await expect(handle).toBeFocused();

  await requestMove("ArrowUp");
  await page
    .getByRole("button", { name: "Discard move" })
    .evaluate((button) => button.click());
  await expect(second).toHaveText("Item 1");
  await expect(handle).toBeFocused();

  await requestMove("ArrowUp");
  const otherControl = page.getByRole("button", { name: "Pin first position" });
  await otherControl.focus();
  await page
    .getByRole("button", { name: "Apply move" })
    .evaluate((button) => button.click());
  await expect(first).toHaveText("Item 1");
  await expect(otherControl).toBeFocused();
});

test("keyboard sorting scrolls and retains its handle through One VirtualList", async ({ page }) => {
  await page.goto("/sortable-virtual");
  const source = page.getByRole("button", { name: "Drag virtual item 1", exact: true });
  const last = page.getByTestId("virtual-sortable-position-119");
  await expect(last).toHaveCount(0);
  await source.focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("End");
  await expect(last).toHaveText("Item 120");
  await expect(source).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(last).toHaveText("Item 1");
  await expect(source).toBeFocused();
  expect(await page.getByRole("button", { name: /Drag virtual item/ }).count()).toBeLessThan(20);
});
