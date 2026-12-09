import { expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { deleteLinuxFile, linuxFile } from "../dist/files/linux-file.js";

test("Linux attachment intake streams a local cache copy and tolerates an evicted copy", async () => {
  const directory = await mkdtemp(join(tmpdir(), "onyxia-files-"));
  try {
    const path = join(directory, "temporary copy.txt");
    const uri = pathToFileURL(path).href;
    await Bun.write(path, "fixture");
    const response = new Response(linuxFile(uri).stream());
    expect(await response.text()).toBe("fixture");
    await deleteLinuxFile(uri);
    await deleteLinuxFile(uri);
    expect(await Bun.file(path).exists()).toBe(false);
    expect(() => linuxFile("https://example.invalid/attachment")).toThrow(
      "Expected a local Linux picker file",
    );
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
