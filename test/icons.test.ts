import { expect, test } from "bun:test";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { iconsPlugin } from "onyxia/icons";

const root = fileURLToPath(new URL("../", import.meta.url));

async function buildIconImports(imports: string[], localSvg?: string) {
  const fixture = await mkdtemp(join(tmpdir(), "onyxia-icons-"));
  try {
    const entry = join(fixture, "index.ts");
    const source = imports.map(
      (specifier, i) => `export { default as Icon${i} } from "${specifier}";`,
    );
    await writeFile(entry, source.join("\n"));
    if (localSvg) await writeFile(join(fixture, "logo.svg"), localSvg);
    return await Bun.build({
      entrypoints: [entry],
      external: ["one/jsx-runtime", "react"],
      plugins: [iconsPlugin({ root, localDir: fixture })],
      throw: false,
    });
  } finally {
    await rm(fixture, { recursive: true, force: true });
  }
}

test("bundles only imported Iconify icons", async () => {
  const result = await buildIconImports(["icons:heroicons/check"]);
  expect(result.success).toBe(true);
  const output = await result.outputs[0].text();
  const { icons: collection } = await import("@iconify-json/heroicons");
  const usedPath = collection.icons.check.body.match(/ d="([^"]+)"/)?.[1];
  const otherPath =
    collection.icons["academic-cap"].body.match(/ d="([^"]+)"/)?.[1];
  expect(usedPath).toBeDefined();
  expect(otherPath).toBeDefined();
  expect(output).toContain(usedPath as string);
  expect(output).not.toContain(otherPath as string);
  expect(output).not.toContain("@iconify-json");
});

test("generates a component for a local SVG and scopes its definitions", async () => {
  const result = await buildIconImports(
    ["icons:app/logo"],
    '<svg viewBox="0 0 2 2"><defs><linearGradient id="paint"/></defs><path stroke-width="2" style="fill:url(#paint)" d="M0 0h2"/></svg>',
  );
  expect(result.success).toBe(true);
  const output = await result.outputs[0].text();
  expect(output).toContain("strokeWidth");
  expect(output).toContain("useId");
  expect(output).toContain("url(#");
  expect(output).toContain("M0 0h2");
});

test.each(["icons:heroicons/missing-icon", "icons:app/missing-icon"])(
  "fails the build with the missing import %s",
  async (specifier) => {
    const result = await buildIconImports([specifier]);
    expect(result.success).toBe(false);
    expect(result.logs[0]?.message).toContain(specifier);
  },
);
