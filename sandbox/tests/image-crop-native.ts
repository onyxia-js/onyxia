import { expect, open, test } from "one/test";

test(
  "native crop drags finish or restore their starting rectangle on cancellation",
  async () => {
    const app = await open({ path: "/image-crop", width: 390, height: 844 });
    const move = app.getByRole("button", { name: "Move crop" });

    async function drag(
      target: typeof move,
      x: number,
      y: number,
      phase: "up" | "cancel",
    ) {
      await app.touch([
        { phase: "down", atMs: 0, point: { locator: target, x, y } },
        {
          phase: "move",
          atMs: 30,
          point: { locator: target, x: x + 10, y: y + 5 },
        },
        {
          phase: "move",
          atMs: 60,
          point: { locator: target, x: x + 20, y: y + 10 },
        },
        {
          phase: "move",
          atMs: 90,
          point: { locator: target, x: x + 20, y: y + 10 },
        },
        { phase, atMs: 120, point: { locator: target, x: x + 20, y: y + 10 } },
      ]);
      await app.clock.settle();
    }

    await app.clock.settle();
    await drag(move, 40, 40, "cancel");
    await expect(app.getByTestId("crop")).toHaveText("100, 80, 160, 160");
    await expect(app.getByTestId("completed")).toHaveText("No completed edit");
    await drag(move, 40, 40, "up");
    await expect(app.getByTestId("crop")).toHaveText("140, 100, 160, 160");
    await expect(app.getByTestId("completed")).toHaveText("140, 100, 160, 160");

    const resize = app.getByRole("button", { name: "Resize crop se" });
    await drag(resize, 10, 10, "up");
    await expect(app.getByTestId("completed")).toHaveText("140, 100, 190, 190");
  },
  { targets: ["headless", "ios"] },
);
