import { mkdir, rename, unlink, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { startDevtoolsRelay } from "./devtools-relay.ts";
import type { DiscoveryRecord } from "../src/devtools/protocol.ts";

export async function startDevtoolsSandbox() {
  const sandbox = Bun.spawn(["one", "dev", "--port", "0"], {
    cwd: fileURLToPath(new URL("../sandbox/", import.meta.url)),
    stdout: "pipe",
    stderr: "inherit",
  });
  let relay: ReturnType<typeof startDevtoolsRelay> | undefined;
  let recordPath: string | undefined;
  let stopPromise: Promise<void> | undefined;
  const stop = () =>
    (stopPromise ??= (async () => {
      sandbox.kill();
      if (recordPath) await unlink(recordPath).catch(() => {});
      await relay?.stop();
      await sandbox.exited;
    })());

  try {
    const { promise, resolve, reject } = Promise.withResolvers<URL>();
    const timeout = setTimeout(
      () => reject(new Error("One did not publish a sandbox URL.")),
      20_000,
    );
    void sandbox.exited.then(() =>
      reject(new Error("One exited before publishing a sandbox URL.")),
    );
    void (async () => {
      let startup = "";
      let announced = false;
      try {
        for await (const chunk of sandbox.stdout.pipeThrough(
          new TextDecoderStream(),
        )) {
          if (announced) {
            process.stdout.write(chunk);
            continue;
          }
          startup += chunk;
          const match = startup.match(/http:\/\/127\.0\.0\.1:\d+\//);
          if (match) {
            announced = true;
            resolve(new URL(match[0]));
            process.stdout.write(startup);
          }
        }
      } catch (error) {
        reject(error);
      }
    })();
    const url = await promise.finally(() => clearTimeout(timeout));
    const runningRelay = startDevtoolsRelay(url.origin);
    relay = runningRelay;
    const instanceId = crypto.randomUUID();
    const directory = join(
      homedir(),
      "Library",
      "Caches",
      "onyxia-devtools",
      "v1",
    );
    await mkdir(directory, { recursive: true, mode: 0o700 });
    const path = join(directory, `${instanceId}.json`);
    const record: DiscoveryRecord = {
      v: 1,
      instanceId,
      project: "One Sandbox",
      endpoint: relay.endpoint,
      panelGrant: relay.panelGrant,
    };
    await writeFile(`${path}.tmp`, JSON.stringify(record), {
      mode: 0o600,
      flag: "wx",
    });
    try {
      await rename(`${path}.tmp`, path);
    } catch (error) {
      await unlink(`${path}.tmp`).catch(() => {});
      throw error;
    }
    recordPath = path;

    return {
      origin: url.origin,
      record,
      exited: sandbox.exited,
      pairURL() {
        const paired = new URL("/devtools-api", url);
        paired.hash = new URLSearchParams({
          onyxiaEndpoint: record.endpoint,
          onyxiaTicket: runningRelay.createTicket(),
        }).toString();
        return paired.toString();
      },
      stop,
    };
  } catch (error) {
    await stop();
    throw error;
  }
}

if (import.meta.main) {
  const sandbox = await startDevtoolsSandbox();
  const stop = () => void sandbox.stop();
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
  try {
    const open = Bun.spawn(["open", sandbox.pairURL()], {
      stdout: "ignore",
      stderr: "ignore",
    });
    if (await open.exited)
      throw new Error("Could not open the sandbox in a browser.");
    console.log(
      "DevTools relay is running. Open the Onyxia DevTools macOS app to connect.",
    );
    await sandbox.exited;
  } finally {
    await sandbox.stop();
  }
}
