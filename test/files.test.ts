import { afterEach, expect, test } from "bun:test";
import { pick, readBytes, release } from "onyxia/files";

const originalDocument = Object.getOwnPropertyDescriptor(
  globalThis,
  "document",
);
const originalRevoke = URL.revokeObjectURL;

afterEach(() => {
  if (originalDocument) {
    Object.defineProperty(globalThis, "document", originalDocument);
  } else {
    Reflect.deleteProperty(globalThis, "document");
  }
  URL.revokeObjectURL = originalRevoke;
});

function chooseFiles(files: File[]) {
  const revoked: string[] = [];
  URL.revokeObjectURL = (uri) => {
    revoked.push(uri);
    originalRevoke(uri);
  };
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: {
      createElement() {
        return {
          files,
          addEventListener() {},
          onchange: undefined as (() => void) | undefined,
          click() {
            this.onchange?.();
          },
        };
      },
    },
  });
  return revoked;
}

const first = new File(["abc"], "first.txt");
const second = new File(["defg"], "second.txt");

test.each([
  [{ maxFiles: 1 }, "too-many-files"],
  [{ maxFileBytes: 3 }, "file-too-large"],
  [{ maxTotalBytes: 6 }, "total-too-large"],
] as const)(
  "releases the entire selection rejected by %j",
  async (limits, reason) => {
    const revoked = chooseFiles([first, second]);
    expect(await pick({ multiple: true, ...limits })).toEqual({
      status: "rejected",
      reason,
    });
    expect(new Set(revoked).size).toBe(2);
    for (const uri of revoked) await expect(fetch(uri)).rejects.toThrow();
  },
);

test("fails closed when a requested byte limit cannot be evaluated", async () => {
  const unknownSize = new File(["abc"], "unknown.txt");
  Object.defineProperty(unknownSize, "size", { value: undefined });
  const revoked = chooseFiles([unknownSize]);
  expect(await pick({ maxFileBytes: 3 })).toEqual({
    status: "rejected",
    reason: "unknown-size",
  });
  expect(revoked).toHaveLength(1);
});

test("transfers ownership on exact limits and waits for an active read at release", async () => {
  const revoked = chooseFiles([first, second]);
  const result = await pick({
    multiple: true,
    maxFiles: 2,
    maxFileBytes: 4,
    maxTotalBytes: 7,
  });
  expect(result.status).toBe("picked");
  if (result.status !== "picked") throw new Error("Expected selection");
  const [file, other] = result.attachments;
  try {
    const read = readBytes(file, { maxBytes: 3 });
    const released = release(file);
    await expect(readBytes(file, { maxBytes: 3 })).rejects.toThrow("released");
    expect(await read).toEqual(new Uint8Array([97, 98, 99]));
    await Promise.all([released, release(file)]);
    expect(revoked).toHaveLength(1);
  } finally {
    await Promise.all(result.attachments.map(release));
  }
  expect(other.name).toBe("second.txt");
  expect(revoked).toHaveLength(2);
});
