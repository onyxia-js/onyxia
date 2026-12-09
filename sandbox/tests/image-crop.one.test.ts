import { expect, open, test } from "one/test";

test(
  "image crop opens with a controlled square selection",
  async () => {
    const app = await open("/image-crop");
    await expect(app.getByRole("image", { name: "Color grid" })).toExist();
    await expect(app.getByRole("alert")).toHaveCount(0);
    await expect(app.getByRole("button", { name: "Move crop" })).toExist();
    await expect(app.getByRole("button", { name: "Resize crop se" })).toExist();
    await expect(app.getByTestId("crop")).toHaveText("100, 80, 160, 160");
    await app.getByRole("button", { name: "Show custom cropper" }).tap();
    await expect(app.getByRole("button", { name: "Move crop" })).toExist();
    await expect(app.getByRole("button", { name: "Resize crop se" })).toExist();
    await expect(
      app.getByRole("button", { name: "Resize crop nw" }),
    ).toHaveCount(0);
    await expect(app.getByTestId("crop")).toHaveText("100, 80, 160, 160");
    await app.getByRole("button", { name: "Move right" }).tap();
    await expect(app.getByTestId("completed")).toHaveText("108, 80, 160, 160");
    await app.getByRole("button", { name: "Grow crop" }).tap();
    await expect(app.getByTestId("completed")).toHaveText("108, 80, 168, 168");
    await app.getByRole("button", { name: "Fit square" }).tap();
    await app.getByRole("button", { name: "Use crop" }).tap();
    await expect(app.getByRole("status")).toHaveText(
      "Export bounds 120, 0, 400, 400",
    );
    await app.getByRole("button", { name: "Disable editing" }).tap();
    await expect(app.getByRole("button", { name: "Enable editing" })).toExist();
    await expect(app.getByTestId("crop")).toHaveText("120, 0, 400, 400");
  },
  { targets: ["web"] },
);
