import { expect, open, test } from "one/test";

test(
  "sortable handles discard canceled touches and commit successful drops",
  async () => {
    const app = await open("/sortable-list");
    const handle = app.getByRole("button", { name: "Drag Item 1" });
    const first = app.getByTestId("sortable-position-0");
    const second = app.getByTestId("sortable-position-1");
    const from = { locator: handle };
    const to = { locator: handle, x: 24, y: 84 };
    await app.touch([
      { phase: "down", atMs: 0, point: from },
      { phase: "move", atMs: 100, point: to },
      { phase: "cancel", atMs: 150, point: to },
    ]);
    await app.clock.settle();
    await expect(first).toHaveText("Item 1");

    await app.drag(from, to);
    await app.clock.settle();
    await expect(first).toHaveText("Item 2");
    await expect(second).toHaveText("Item 1");
  },
  { targets: ["headless", "ios"] },
);

test(
  "sortable edge scrolling reaches rows below the initial viewport",
  async () => {
    const app = await open("/sortable-list");
    const handle = app.getByRole("button", { name: "Drag Item 1" });
    const edge = { locator: handle, x: 24, y: 315 };
    await app.touch([
      { phase: "down", atMs: 0, point: { locator: handle } },
      { phase: "move", atMs: 150, point: edge },
      { phase: "up", atMs: 1050, point: edge },
    ]);
    await app.clock.settle();
    const order = await Promise.all(
      Array.from({ length: 18 }, (_, index) =>
        app.getByTestId(`sortable-position-${index}`).text(),
      ),
    );
    expect(order.indexOf("Item 1") > 6).toBe(true);
  },
  { targets: ["headless", "ios"] },
);

test(
  "row body swipes scroll without changing the controlled order",
  async () => {
    const app = await open("/sortable-list");
    const region = app.getByTestId("sortable-region");
    await app.swipe(
      { locator: region, x: 100, y: 220 },
      { locator: region, x: 100, y: 80 },
    );
    await app.clock.advance(600);
    const first = app.getByTestId("sortable-position-0");
    await expect(first).toHaveText("Item 1");

    // The handle at this viewport point belongs to a later row after scrolling.
    await app.drag(
      { locator: region, x: 24, y: 65 },
      { locator: region, x: 24, y: 185 },
    );
    await app.clock.settle();
    await expect(first).toHaveText("Item 1");
    const order = await Promise.all(
      Array.from({ length: 18 }, (_, index) =>
        app.getByTestId(`sortable-position-${index}`).text(),
      ),
    );
    expect(order.some((item, index) => item !== `Item ${index + 1}`)).toBe(
      true,
    );
  },
  { targets: ["headless", "ios"] },
);

test(
  "an individually disabled handle cannot start a sort and can be re-enabled",
  async () => {
    const app = await open("/sortable-list");
    const handle = app.getByRole("button", { name: "Drag Item 1" });
    const first = app.getByTestId("sortable-position-0");
    const from = { locator: handle };
    const to = { locator: handle, x: 24, y: 84 };
    await app.getByRole("button", { name: "Lock Item 1" }).tap();
    await app.drag(from, to);
    await app.clock.settle();
    await expect(first).toHaveText("Item 1");

    await app.getByRole("button", { name: "Unlock Item 1" }).tap();
    await app.drag(from, to);
    await app.clock.settle();
    await expect(first).toHaveText("Item 2");
  },
  { targets: ["headless", "ios"] },
);

test(
  "caller-owned move buttons commit and announce a reorder",
  async () => {
    const app = await open("/sortable-list");
    const first = app.getByTestId("sortable-position-0");
    const second = app.getByTestId("sortable-position-1");
    await app.getByRole("button", { name: "Move Item 1 down" }).tap();
    await expect(first).toHaveText("Item 2");
    await expect(second).toHaveText("Item 1");
    await expect(app.getByTestId("sortable-announcement")).toHaveText(
      "Dropped Item 1, position 2 of 18.",
    );
    await app.getByRole("button", { name: "Move Item 1 up" }).tap();
    await expect(first).toHaveText("Item 1");
    await expect(second).toHaveText("Item 2");
  },
  { targets: ["headless", "ios"] },
);

test(
  "pinned positions are respected by move actions and pointer collisions",
  async () => {
    const app = await open("/sortable-list");
    const first = app.getByTestId("sortable-position-0");
    const second = app.getByTestId("sortable-position-1");
    await app.getByRole("button", { name: "Pin first position" }).tap();

    await app.getByRole("button", { name: "Move Item 2 up" }).tap();
    await expect(first).toHaveText("Item 1");
    await expect(second).toHaveText("Item 2");

    await app.drag(
      { locator: app.getByRole("button", { name: "Drag Item 3" }) },
      { locator: first },
    );
    await app.clock.settle();
    await expect(first).toHaveText("Item 1");
    await expect(second).toHaveText("Item 3");
  },
  { targets: ["headless", "ios"] },
);

test(
  "a sideways handle gesture does not start a vertical sort",
  async () => {
    const app = await open("/sortable-list");
    const handle = app.getByRole("button", { name: "Drag Item 1" });
    await app.drag(
      { locator: handle, x: 24, y: 22 },
      { locator: handle, x: 130, y: 22 },
    );
    await app.clock.settle();
    await expect(app.getByTestId("sortable-position-0")).toHaveText("Item 1");
    await expect(app.getByTestId("sortable-announcement")).toHaveText("");
  },
  { targets: ["headless", "ios"] },
);

test(
  "windowed sorting reaches an initially unmounted destination",
  async () => {
    const app = await open("/sortable-windowed");
    const viewport = app.getByTestId("windowed-viewport");
    const handle = app.getByRole("button", { name: "Drag item 1" });
    expect((await app.getByRole("button").count()) < 20).toBe(true);
    await expect(app.getByTestId("windowed-position-12")).toHaveCount(0);
    const edge = { locator: viewport, x: 26, y: 315 };
    await app.touch([
      { phase: "down", atMs: 0, point: { locator: handle } },
      { phase: "move", atMs: 150, point: edge },
      { phase: "up", atMs: 1450, point: edge },
    ]);
    await app.clock.settle();
    const announcement = await app.getByTestId("windowed-announcement").text();
    const position = Number(
      /Dropped item 1 at position (\d+)\./.exec(announcement)?.[1],
    );
    expect(position > 13).toBe(true);
    await expect(
      app.getByTestId(`windowed-position-${position - 1}`),
    ).toHaveText("Item 1");
    expect((await app.getByRole("button").count()) < 20).toBe(true);
  },
  { targets: ["headless", "ios"] },
);

test(
  "a toolbar outside the viewport can reorder a selected item",
  async () => {
    const app = await open("/sortable-list");
    const first = app.getByTestId("sortable-position-0");
    const second = app.getByTestId("sortable-position-1");
    await app.getByRole("button", { name: "Move selected item up" }).tap();
    await expect(first).toHaveText("Item 1");
    await app.getByRole("button", { name: "Move selected item down" }).tap();
    await expect(first).toHaveText("Item 2");
    await expect(second).toHaveText("Item 1");
    await expect(app.getByTestId("sortable-announcement")).toHaveText(
      "Dropped Item 1, position 2 of 18.",
    );
  },
  { targets: ["headless", "ios"] },
);

test(
  "sortable handles commit a drop through One VirtualList",
  async () => {
    const app = await open("/sortable-virtual");
    const handle = app.getByRole("button", { name: "Drag virtual item 1" });
    const first = app.getByTestId("virtual-sortable-position-0");
    const second = app.getByTestId("virtual-sortable-position-1");
    await app.drag({ locator: handle }, { locator: handle, x: 24, y: 76 });
    await app.clock.settle();
    await expect(first).toHaveText("Item 2");
    await expect(second).toHaveText("Item 1");
  },
  { targets: ["headless"] },
);
