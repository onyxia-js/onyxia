import { expect, test } from "bun:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));

function fixSpacing(source: string, filename = "example.tsx") {
  const result = Bun.spawnSync({
    cmd: [
      "bun",
      "x",
      "--no-install",
      "biome",
      "lint",
      "--config-path=biome.octane.jsonc",
      "--only=plugin",
      `--stdin-file-path=${filename}`,
      "--write",
    ],
    cwd: root,
    stdin: Buffer.from(source),
    stdout: "pipe",
    stderr: "pipe",
  });
  expect(result.stderr.toString()).toBe("");
  expect(result.exitCode).toBe(0);
  return result.stdout.toString();
}

test("Octane spacing separates statement groups without moving comments or ASI guards", () => {
  const source = `#!/usr/bin/env bun
// header
'use client'
'use strict'
import { first } from 'first'
import { second } from 'second'
export const result = first(second) // trailing
// attached to the declaration
const café = '🎉'
render(café)
function render(value: string) {
  'use strict'
  const item = (
    <p>{value}</p>
  )
  // attached to the guard
  ;[item].forEach(show)
  show(item)
}
class Example {
  static {
    const item = café /* keep
      this exact */
    show(item)
  }
}
`;
  const expected = source
    .replace("'use strict'\nimport", "'use strict'\n\nimport")
    .replace("'second'\nexport", "'second'\n\nexport")
    .replace("// trailing\n", "// trailing\n\n")
    .replace("'🎉'\nrender", "'🎉'\n\nrender")
    .replace("render(café)\nfunction", "render(café)\n\nfunction")
    .replace("  'use strict'\n", "  'use strict'\n\n")
    .replace("  )\n  // attached", "  )\n\n  // attached")
    .replace("}\nclass", "}\n\nclass")
    .replace("this exact */\n", "this exact */\n\n");
  expect(fixSpacing(source)).toBe(expected);
  expect(fixSpacing(expected)).toBe(expected);
});

test("Octane spacing preserves CRLF at empty and nonempty gaps", () => {
  const source = "const a = 1;show()\r\nconst b = 2\r\nshow()\r\n";
  const expected =
    "const a = 1;\r\n\r\nshow()\r\n\r\nconst b = 2\r\n\r\nshow()\r\n";
  expect(fixSpacing(source)).toBe(expected);
  expect(fixSpacing(expected)).toBe(expected);
});

test("Octane spacing handles long statements past the Grit regex size limit", () => {
  const declaration = `const value = '${"x".repeat(60_000)}'`;
  const source = `${declaration}\nshow(value)\n`;
  expect(fixSpacing(source)).toBe(`${declaration}\n\nshow(value)\n`);
});
