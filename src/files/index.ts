import { One } from "one";

const attachmentBrand: unique symbol = Symbol("attachment");

/** An owned, temporary attachment. Release it when its last consumer finishes. */
export interface Attachment {
  /** Internal identity marker. */
  readonly [attachmentBrand]: true;
  /** Display name supplied by the picker. */
  readonly name: string;
  /** MIME type, when reported by the picker. */
  readonly mimeType?: string;
  /** Byte size, when reported by the picker. */
  readonly size?: number;
}

/** Picker filters and limits applied before ownership transfers to the caller. */
export interface PickOptions {
  /** MIME types to offer, including wildcards. */
  type?: string | string[];
  /** Whether to allow multiple selections. Defaults to false. */
  multiple?: boolean;
  /** Maximum files in one selection. Must be a positive safe integer. */
  maxFiles?: number;
  /** Maximum reported bytes per file. Requires size metadata for each file. */
  maxFileBytes?: number;
  /** Maximum combined reported bytes. Requires size metadata for each file. */
  maxTotalBytes?: number;
}

/** Why a selection failed the requested limits. */
export type PickRejection =
  | "too-many-files"
  | "file-too-large"
  | "total-too-large"
  | "unknown-size";

/** A selection with caller-owned attachments, a rejected selection, a dismissal, or an unavailable capability. */
export type PickResult =
  | { status: "picked"; attachments: readonly Attachment[] }
  | { status: "rejected"; reason: PickRejection }
  | { status: "cancelled" | "unsupported" };

/** Limits and cancellation for a single read. */
export interface ReadOptions {
  /** Required non-negative safe integer limiting bytes returned by the read. */
  maxBytes: number;
  /** Cancels the read with an AbortError. Native reads observe it between chunks. */
  signal?: AbortSignal;
}

type Resource = {
  uri: string;
  web: boolean;
  reads: Set<Promise<void>>;
  released: boolean;
  cleanup?: Promise<void>;
};

const resources = new WeakMap<Attachment, Resource>();
let picking = false;

/** Pick attachments in a client event. Rejects if another pick is active or the picker fails. */
export async function pick({
  type,
  multiple,
  maxFiles,
  maxFileBytes,
  maxTotalBytes,
}: PickOptions = {}): Promise<PickResult> {
  const web = One.platform === "web";
  if (!canPickAttachments()) return { status: "unsupported" };

  if (
    maxFiles !== undefined &&
    (!Number.isSafeInteger(maxFiles) || maxFiles < 1)
  )
    throw new RangeError("Invalid maxFiles");
  validateByteLimit(maxFileBytes, "maxFileBytes");
  validateByteLimit(maxTotalBytes, "maxTotalBytes");

  if (picking) throw new Error("An attachment picker is already open");
  picking = true;
  try {
    const result = await One.DocumentPicker.getDocument({ type, multiple });
    if (result.canceled) return { status: "cancelled" };
    const attachments = result.assets.map(({ uri, name, mimeType, size }) => {
      const attachment = Object.freeze({
        [attachmentBrand]: true as const,
        name,
        mimeType,
        size,
      });
      resources.set(attachment, {
        uri,
        web,
        reads: new Set(),
        released: false,
      });
      return attachment;
    });
    const reason = rejectSelection(attachments, {
      maxFiles,
      maxFileBytes,
      maxTotalBytes,
    });
    if (reason) {
      const cleanup = await Promise.allSettled(attachments.map(release));
      const failures = cleanup.flatMap((outcome) =>
        outcome.status === "rejected" ? [outcome.reason] : [],
      );
      if (failures.length)
        throw new AggregateError(
          failures,
          "Could not release rejected attachments",
        );
      return { status: "rejected", reason };
    }
    return { status: "picked", attachments };
  } finally {
    picking = false;
  }
}

function validateByteLimit(value: number | undefined, name: string) {
  if (value !== undefined && (!Number.isSafeInteger(value) || value < 0))
    throw new RangeError(`Invalid ${name}`);
}

function rejectSelection(
  attachments: readonly Attachment[],
  { maxFiles, maxFileBytes, maxTotalBytes }: PickOptions,
): PickRejection | undefined {
  if (maxFiles !== undefined && attachments.length > maxFiles)
    return "too-many-files";
  if (maxFileBytes === undefined && maxTotalBytes === undefined) return;

  let remaining = maxTotalBytes ?? Infinity;
  for (const { size } of attachments) {
    if (size === undefined || !Number.isSafeInteger(size) || size < 0)
      return "unknown-size";
    if (maxFileBytes !== undefined && size > maxFileBytes)
      return "file-too-large";
    if (size > remaining) return "total-too-large";
    remaining -= size;
  }
}

function checkAbort(signal?: AbortSignal) {
  if (signal?.aborted) {
    const error = new Error("Attachment read aborted");
    error.name = "AbortError";
    throw error;
  }
}

type ChunkConsumer = (bytes: Uint8Array) => void | Promise<void>;

async function consumeChunks(
  next: (remaining: number) => Promise<Uint8Array | undefined>,
  { maxBytes, signal }: ReadOptions,
  consume: ChunkConsumer,
) {
  let remaining = maxBytes;
  for (;;) {
    checkAbort(signal);
    const bytes = await next(remaining);
    checkAbort(signal);
    if (!bytes) return;
    if (bytes.length > remaining)
      throw new RangeError("Attachment exceeds maxBytes");
    if (bytes.length > 0) {
      remaining -= bytes.length;
      await consume(bytes);
    }
  }
}

async function readResource(
  resource: Resource,
  options: ReadOptions,
  consume: ChunkConsumer,
) {
  try {
    if (resource.web) {
      const response = await fetch(resource.uri, { signal: options.signal });
      if (!response.ok || !response.body)
        throw new Error("Cannot read attachment");
      const reader = response.body.getReader();
      try {
        await consumeChunks(
          async () => (await reader.read()).value,
          options,
          consume,
        );
        return;
      } finally {
        try {
          await reader.cancel();
        } catch {
          // An aborted or failed stream can also reject cancellation.
        } finally {
          reader.releaseLock();
        }
      }
    }
    const handle = new One.FileSystem.File(resource.uri).open(
      One.FileSystem.FileMode.ReadOnly,
    );
    try {
      await consumeChunks(
        async (remaining) => {
          const bytes = await handle.readBytes(
            Math.min(64 * 1024, remaining + 1),
          );
          return bytes.length === 0 ? undefined : bytes;
        },
        options,
        consume,
      );
    } finally {
      handle.close();
    }
  } catch (error) {
    checkAbort(options.signal);
    throw error;
  }
}

/**
 * Deliver bounded chunks in order, awaiting the consumer before reading more.
 * Earlier chunks may have reached the consumer if a later read exceeds the bound or fails.
 * Release the attachment after this promise settles. A consumer must finish before release can complete.
 */
export async function readChunks(
  attachment: Attachment,
  { maxBytes, signal }: ReadOptions,
  consume: (bytes: Uint8Array) => void | Promise<void>,
): Promise<void> {
  const resource = resources.get(attachment);
  if (!resource || resource.released)
    throw new Error("Attachment is invalid or released");
  if (maxBytes === undefined) throw new RangeError("Expected maxBytes");
  validateByteLimit(maxBytes, "maxBytes");
  checkAbort(signal);
  if (attachment.size !== undefined && attachment.size > maxBytes) {
    throw new RangeError("Attachment exceeds maxBytes");
  }
  const reading = readResource(resource, { maxBytes, signal }, consume);
  resource.reads.add(reading);
  try {
    return await reading;
  } finally {
    resource.reads.delete(reading);
  }
}

/** Read independent bytes. Rejects with RangeError if the file exceeds the limit. */
export async function readBytes(
  attachment: Attachment,
  options: ReadOptions,
): Promise<Uint8Array<ArrayBuffer>> {
  const chunks: Uint8Array[] = [];
  let length = 0;
  await readChunks(attachment, options, (bytes) => {
    chunks.push(bytes);
    length += bytes.length;
  });

  const result = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.length;
  }
  return result;
}

/** Invalidate the reference, wait for active reads, and release its backing resource. Retry if cleanup fails. */
export async function release(attachment: Attachment): Promise<void> {
  const resource = resources.get(attachment);
  if (!resource) throw new Error("Invalid attachment");
  resource.released = true;
  resource.cleanup ??= (async () => {
    await Promise.allSettled(resource.reads);
    if (resource.web) URL.revokeObjectURL(resource.uri);
    else {
      const info = await One.FileSystem.getInfo(resource.uri);
      if (info.exists) await One.FileSystem.delete(resource.uri);
    }
  })().catch((error) => {
    resource.cleanup = undefined;
    throw error;
  });
  await resource.cleanup;
}

/** Whether the destination committed the bytes, was dismissed, or is unavailable. */
export type SaveResult = "saved" | "cancelled" | "unsupported";

type SavePicker = (options: { suggestedName: string }) => Promise<{
  createWritable(): Promise<{
    write(bytes: Uint8Array<ArrayBuffer>): Promise<void>;
    close(): Promise<void>;
    abort(): Promise<void>;
  }>;
}>;

let saving = false;

/** Save bytes from a client event. Resolves to saved only after the destination closes successfully. */
export async function saveAs(
  name: string,
  bytes: Uint8Array,
): Promise<SaveResult> {
  const picker = browserSavePicker();
  if (!picker) return "unsupported";
  assertFileName(name);
  if (saving) throw new Error("A save dialog is already active");

  saving = true;
  try {
    const snapshot = new Uint8Array(bytes);
    let destination: Awaited<ReturnType<SavePicker>>;
    try {
      destination = await picker.call(globalThis, { suggestedName: name });
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError")
        return "cancelled";
      throw error;
    }

    const output = await destination.createWritable();
    try {
      await output.write(snapshot);
      await output.close();
    } catch (error) {
      await output.abort().catch(() => {});
      throw error;
    }
    return "saved";
  } finally {
    saving = false;
  }
}

function assertFileName(name: string) {
  if (!name || name === "." || name === ".." || /[/\\\0]/.test(name)) {
    throw new Error("Expected a file name without path separators");
  }
}

/** Options for handing bytes to the browser download manager. */
export interface DownloadOptions {
  /** Media type of the download. Defaults to application/octet-stream. */
  mimeType?: string;
}

/** Whether the browser received a download request or the target lacks that capability. */
export type DownloadResult = "requested" | "unsupported";

type BrowserDownloadDocument = {
  createElement(tag: "a"): {
    href: string;
    download: string;
    click(): void;
    remove(): void;
  };
  body?: { append(anchor: unknown): void };
};

/** Request a download during a user gesture. The browser controls its destination and completion. */
export function download(
  name: string,
  bytes: Uint8Array,
  options?: DownloadOptions,
): DownloadResult {
  const document = browserDownloadDocument();
  if (!document?.body) return "unsupported";
  assertFileName(name);

  const anchor = document.createElement("a");
  const uri = URL.createObjectURL(
    new Blob([new Uint8Array(bytes)], {
      type: options?.mimeType ?? "application/octet-stream",
    }),
  );
  try {
    anchor.href = uri;
    anchor.download = name;
    document.body.append(anchor);
    anchor.click();
    return "requested";
  } finally {
    // Give the browser time to consume the URL after dispatching the click.
    setTimeout(() => URL.revokeObjectURL(uri), 60_000);
    anchor.remove();
  }
}

/** File operations the current runtime exposes. Permissions and picker outcomes are determined when invoked. */
export interface FileCapabilities {
  /** Can pick, read, and release temporary attachments. */
  readonly pick: boolean;
  /** Can ask for a destination that confirms a committed write. */
  readonly saveAs: boolean;
  /** Can request a browser-managed download. */
  readonly download: boolean;
}

/** Query the current client before rendering file actions. On the server all capabilities are false. */
export function getFileCapabilities(): FileCapabilities {
  return {
    pick: canPickAttachments(),
    saveAs: !!browserSavePicker(),
    download: !!browserDownloadDocument()?.body,
  };
}

function canPickAttachments() {
  return One.platform === "web"
    ? "document" in globalThis
    : ["ios", "android", "macos"].includes(One.platform);
}

function browserSavePicker(): SavePicker | undefined {
  if (One.platform !== "web" || !("document" in globalThis)) return;
  const picker = (globalThis as { showSaveFilePicker?: SavePicker })
    .showSaveFilePicker;
  if (typeof picker === "function") return picker;
}

function browserDownloadDocument(): BrowserDownloadDocument | undefined {
  if (One.platform !== "web" || !("document" in globalThis)) return;
  return globalThis.document as unknown as BrowserDownloadDocument;
}
