import { Buffer } from "node:buffer";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

const sampleFile = fileURLToPath(
  new URL("../assets/image-crop-fixture.png", import.meta.url),
);

async function pressCenter(page, target) {
  const { x, y, width, height } = await target.boundingBox();
  const center = { x: x + width / 2, y: y + height / 2 };
  await page.mouse.move(center.x, center.y);
  await page.mouse.down();
  return center;
}

async function choosePhoto(page, file) {
  const choose = page.getByRole("button", { name: "Choose photo" });
  const [picker] = await Promise.all([
    page.waitForEvent("filechooser"),
    choose.click(),
  ]);
  if (file) await picker.setFiles(file);
  else await picker.element().dispatchEvent("cancel");
  await expect(choose).toBeEnabled();
}

async function supplyPhoto(page, file, browserName) {
  if (browserName !== "firefox") {
    await choosePhoto(page, file);
    return;
  }

  // Firefox closes One's detached chooser before Playwright can set files.
  // Deliver the file through the same input and its real change handler.
  await page.evaluate(() => {
    const nativeClick = HTMLInputElement.prototype.click;
    HTMLInputElement.prototype.click = function () {
      if (this.type !== "file") return nativeClick.call(this);
      HTMLInputElement.prototype.click = nativeClick;
      this.hidden = true;
      this.dataset.cropTestPicker = "";
      document.body.append(this);
    };
  });
  const choose = page.getByRole("button", { name: "Choose photo" });
  const picker = page.locator("input[data-crop-test-picker]");
  await choose.click();
  try {
    await picker.setInputFiles(file);
    await expect(choose).toBeEnabled();
  } finally {
    await picker.evaluate((input) => input.remove());
  }
}

test("the app encodes and downloads the adjusted crop", async ({ page }) => {
  await page.goto("/image-crop-export");
  const encode = page.getByRole("button", { name: "Encode PNG" });
  const status = page.getByRole("status");
  const download = page.getByRole("link", { name: "Download PNG" });

  await encode.click();
  await expect(status).toHaveText(
    /^Crop 100, 80, 160, 160\. PNG 160 × 160, [1-9]\d* bytes\.$/,
  );
  const prior = await download.getAttribute("href");

  await page.getByRole("button", { name: "Move right" }).click();
  await page.getByRole("button", { name: "Shrink crop" }).click();
  await encode.click();
  await expect(status).toHaveText(
    /^Crop 108, 80, 152, 152\. PNG 152 × 152, [1-9]\d* bytes\.$/,
  );
  await expect(download).toHaveAttribute("href", /^blob:/);
  expect(
    await page.evaluate(
      (uri) => fetch(uri).then(() => true, () => false),
      prior,
    ),
  ).toBe(false);

  const [file] = await Promise.all([
    page.waitForEvent("download"),
    download.click(),
  ]);
  expect(file.suggestedFilename()).toBe("crop.png");
  expect(await file.failure()).toBeNull();
});

test("the same preview supplies missing dimensions before editing", async ({
  page,
}) => {
  const previewReady = Promise.withResolvers();
  await page.route("**/*-image-crop-fixture.png", async (route) => {
    await previewReady.promise;
    await route.continue();
  });

  const image = page.getByRole("img", { name: "Color grid" });
  const move = page.getByRole("button", { name: "Move crop" });
  const moveRight = page.getByRole("button", { name: "Move right" });
  try {
    await page.goto("/image-crop-source", { waitUntil: "domcontentloaded" });
    await expect(image).toHaveCount(1);
    await expect(move).toHaveCount(0);
    await expect(moveRight).toBeDisabled();
    await image.evaluate((element) => {
      element.dataset.previewProbe = "mounted";
    });
  } finally {
    previewReady.resolve();
  }

  await expect(move).toBeEnabled();
  await expect(image).toHaveAttribute("data-preview-probe", "mounted");
  await moveRight.click();
  await expect(page.getByTestId("completed")).toHaveText("108, 80, 160, 160");
});

for (const mode of ["default", "headless"]) {
  test(`${mode} crop gestures resize continuously and preserve control on cancellation`, async ({
    page,
  }) => {
    await page.goto("/image-crop");
    await page
      .getByRole("img", { name: "Color grid" })
      .evaluate((image) => image.decode());
    if (mode === "headless")
      await page.getByRole("button", { name: "Show custom cropper" }).click();

    const editor = page.getByRole("group", { name: "Photo crop" });
    await expect(editor).toHaveAttribute("id", "photo-crop");
    const crop = page.getByTestId("crop");
    const completed = page.getByTestId("completed");
    const move = editor.getByRole("button", { name: "Move crop" });
    const resize = editor.getByRole("button", { name: "Resize crop se" });

    const corner = await pressCenter(page, resize);
    await page.mouse.move(corner.x + 20, corner.y - 19, { steps: 10 });
    await expect(crop).toHaveText("100, 80, 161, 161");
    await page.mouse.move(corner.x + 20, corner.y - 21);
    await expect(crop).toHaveText("100, 80, 159, 159");
    await page.mouse.up();
    await expect(completed).toHaveText("100, 80, 159, 159");

    await page.getByRole("button", { name: "Disable editing" }).focus();
    const center = await pressCenter(page, move);
    await page.mouse.move(center.x + 16, center.y + 10, { steps: 10 });
    await expect(crop).toHaveText("132, 100, 159, 159");
    await page.keyboard.press("Escape");
    await expect(crop).toHaveText("100, 80, 159, 159");
    await page.mouse.move(center.x + 20, center.y + 16);
    await page.mouse.up();
    await expect(completed).toHaveText("100, 80, 159, 159");

    await move.press("ArrowRight");
    await expect(completed).toHaveText("102, 80, 159, 159");
    const moveRight = page.getByRole("button", { name: "Move right" });
    await moveRight.click();
    await expect(completed).toHaveText("110, 80, 159, 159");
    const shrink = page.getByRole("button", { name: "Shrink crop" });
    await shrink.click();
    await expect(completed).toHaveText("110, 80, 151, 151");
    await page.getByRole("button", { name: "Disable editing" }).click();
    await expect(move).toBeDisabled();
    await expect(moveRight).toBeDisabled();
    await expect(shrink).toBeDisabled();
    const disabledCenter = await pressCenter(page, move);
    await page.mouse.move(disabledCenter.x + 16, disabledCenter.y + 10, {
      steps: 10,
    });
    await page.mouse.up();
    await expect(crop).toHaveText("110, 80, 151, 151");
  });
}

test("a small selection remains draggable and keeps its pixel bounds on viewport resize", async ({
  page,
}) => {
  await page.setViewportSize({ width: 280, height: 850 });
  await page.goto("/image-crop");
  await page.getByRole("button", { name: "Fit small square" }).click();
  await expect(page.getByTestId("crop")).toHaveText("288, 168, 64, 64");

  const center = await pressCenter(
    page,
    page.getByRole("button", { name: "Move crop" }),
  );
  await page.mouse.move(center.x + 12, center.y, { steps: 10 });
  await page.mouse.up();
  await expect(page.getByTestId("completed")).toHaveText("319, 168, 64, 64");
  await page.setViewportSize({ width: 390, height: 850 });
  await expect(page.getByTestId("crop")).toHaveText("319, 168, 64, 64");
});

for (const phase of ["pending", "active"]) {
  test(`a same-aspect reset discards the ${phase} drag`, async ({ page }) => {
    await page.goto("/image-crop");
    const crop = page.getByTestId("crop");
    const completed = page.getByTestId("completed");
    const move = page.getByRole("button", { name: "Move crop" });
    const center = await pressCenter(page, move);
    if (phase === "active") {
      await page.mouse.move(center.x + 16, center.y + 10, { steps: 10 });
      await expect(crop).toHaveText("132, 100, 160, 160");
    }

    await page
      .getByRole("button", { name: "Fit square" })
      .evaluate((button) => button.click());
    await expect(crop).toHaveText("120, 0, 400, 400");
    await page.mouse.move(center.x + 26, center.y + 15, { steps: 10 });
    await page.mouse.up();
    await expect(crop).toHaveText("120, 0, 400, 400");
    await expect(completed).toHaveText("No completed edit");

    await page.getByRole("button", { name: "Move right" }).click();
    await expect(completed).toHaveText("128, 0, 400, 400");
  });
}

test("switching formats discards a drag in the old coordinate constraints", async ({
  page,
}) => {
  await page.goto("/image-crop");
  const crop = page.getByTestId("crop");
  const completed = page.getByTestId("completed");
  const move = page.getByRole("button", { name: "Move crop" });

  const center = await pressCenter(page, move);
  await page.mouse.move(center.x + 16, center.y + 10, { steps: 10 });
  await expect(crop).toHaveText("132, 100, 160, 160");
  // Simulate an app changing its preset while a pointer is still down.
  await page
    .getByRole("button", { name: "Landscape" })
    .evaluate((button) => button.click());
  await expect(crop).toHaveText("132, 135, 160, 90");
  await page.mouse.move(center.x + 26, center.y + 5, { steps: 10 });
  await page.mouse.up();
  await expect(crop).toHaveText("132, 135, 160, 90");
  await expect(completed).toHaveText("No completed edit");

  await page.getByRole("button", { name: "Use crop" }).click();
  await expect(page.getByRole("status")).toHaveText(
    "Export bounds 132, 135, 160, 90",
  );
  await page.getByRole("button", { name: "Portrait" }).click();
  await expect(crop).toHaveText("132, 80, 160, 200");
  await expect(page.getByRole("status")).toHaveCount(0);
  await page.getByRole("button", { name: "Use crop" }).click();
  await expect(page.getByRole("status")).toHaveText(
    "Export bounds 132, 80, 160, 200",
  );
});

test("cancelling photo selection preserves the current crop", async ({
  page,
}) => {
  await page.goto("/image-crop");
  const crop = page.getByTestId("crop");
  await choosePhoto(page);
  await expect(crop).toHaveText("100, 80, 160, 160");
});

test("corrupt files preserve the selection, and replacing a photo releases its URL", async ({
  page,
  browserName,
}) => {
  await page.goto("/image-crop");
  const crop = page.getByTestId("crop");
  await supplyPhoto(page, sampleFile, browserName);
  const selected = page.getByRole("img", { name: "Selected photo" });
  await expect(crop).toHaveText("120, 0, 400, 400");
  const url = await selected.getAttribute("src");
  await page.getByRole("button", { name: "Use crop" }).click();
  await expect(page.getByRole("status")).toHaveText(
    "Export bounds 120, 0, 400, 400",
  );

  await supplyPhoto(
    page,
    {
      name: "broken.png",
      mimeType: "image/png",
      buffer: Buffer.from("corrupt image"),
    },
    browserName,
  );
  await expect(page.getByRole("alert")).toHaveText(
    "Could not open that photo.",
  );
  await expect(selected).toHaveAttribute("src", url);
  await expect(crop).toHaveText("120, 0, 400, 400");

  await page.getByRole("button", { name: "Restore sample" }).click();
  await expect(page.getByRole("img", { name: "Color grid" })).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(crop).toHaveText("100, 80, 160, 160");
  const released = await page.evaluate(
    async (src) =>
      fetch(src).then(
        () => false,
        () => true,
      ),
    url,
  );
  expect(released).toBe(true);
});

for (const mode of ["default", "headless"]) {
  test(`${mode} discards a drag when a same-size source is replaced`, async ({
    page,
    browserName,
  }) => {
    await page.goto("/image-crop");
    await supplyPhoto(page, sampleFile, browserName);
    if (mode === "headless") {
      await page.getByRole("button", { name: "Show custom cropper" }).click();
    }
    await page.getByRole("button", { name: "Fit small square" }).click();
    const crop = page.getByTestId("crop");
    const completed = page.getByTestId("completed");
    const move = page.getByRole("button", { name: "Move crop" });
    const center = await pressCenter(page, move);
    await page.mouse.move(center.x + 16, center.y + 10, { steps: 10 });
    await expect(crop).toHaveText("320, 188, 64, 64");

    await page
      .getByRole("button", { name: "Restore sample" })
      .evaluate((button) => button.click());
    await expect(page.getByRole("img", { name: "Color grid" })).toBeVisible();
    await expect(crop).toHaveText("100, 80, 160, 160");
    await page.mouse.move(center.x + 24, center.y + 14, { steps: 10 });
    await page.mouse.up();
    await expect(crop).toHaveText("100, 80, 160, 160");
    await expect(completed).toHaveText("No completed edit");

    await page.getByRole("button", { name: "Move right" }).click();
    await expect(completed).toHaveText("108, 80, 160, 160");
  });
}

test("a preview failure prevents confirming the crop", async ({ page }) => {
  await page.route(/image-crop-fixture\.png$/, (route) =>
    route.fulfill({ status: 404, body: "" }),
  );
  await page.goto("/image-crop");
  await expect(page.getByRole("alert")).toHaveText(
    "Could not display this photo.",
  );
  await expect(page.getByRole("button", { name: "Use crop" })).toBeDisabled();
});

for (const cancellation of ["system", "second contact"]) {
  test(`mobile touch drag recovers from ${cancellation} cancellation`, async ({
    page,
    browserName,
  }) => {
    test.skip(
      browserName !== "chromium",
      "Trusted touch input uses the Chromium DevTools protocol.",
    );
    await page.goto("/image-crop");
    const move = page.getByRole("button", { name: "Move crop" });
    const crop = page.getByTestId("crop");
    const completed = page.getByTestId("completed");
    const session = await page.context().newCDPSession(page);
    await session.send("Emulation.setTouchEmulationEnabled", {
      enabled: true,
      maxTouchPoints: 2,
    });

    const bounds = await move.boundingBox();
    const x = bounds.x + bounds.width / 2;
    const y = bounds.y + bounds.height / 2;
    const touch = (type, ...touchPoints) =>
      session.send("Input.dispatchTouchEvent", { type, touchPoints });
    const primary = (dx) => ({ id: 1, x: x + dx, y });
    const secondary = (dx) => ({ id: 2, x: x + dx, y: y + 20 });

    async function drag() {
      await touch("touchStart", primary(0));
      for (const dx of [8, 16, 24]) await touch("touchMove", primary(dx));
      await expect(crop).toHaveText("148, 80, 160, 160");
    }

    await drag();
    if (cancellation === "second contact") {
      await touch("touchStart", primary(24), secondary(24));
      await touch("touchMove", primary(24), secondary(44));
      await touch("touchEnd");
    } else {
      await touch("touchCancel");
    }
    await expect(crop).toHaveText("100, 80, 160, 160");
    await expect(completed).toHaveText("No completed edit");

    await drag();
    await touch("touchEnd");
    await expect(completed).toHaveText("148, 80, 160, 160");
  });
}
