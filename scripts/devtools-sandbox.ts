import { mkdir, rename, unlink, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { parseArgs } from "node:util";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { startDevtoolsRelay } from "./devtools-relay.ts";
import type { DiscoveryRecord } from "../src/devtools/protocol.ts";

const sandboxDirectory = fileURLToPath(new URL("../sandbox/", import.meta.url));

export async function startDevtoolsSandbox() {
  const sandbox = Bun.spawn(["one", "dev", "--port", "0"], {
    cwd: sandboxDirectory,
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

async function runCommand(args: string[], quiet = false) {
  const command = Bun.spawn(args, {
    cwd: sandboxDirectory,
    stdout: quiet ? "ignore" : "inherit",
    stderr: quiet ? "ignore" : "inherit",
  });
  const code = await command.exited;
  if (code !== 0)
    throw new Error(`${args[0]} ${args[1]} exited with code ${code}.`);
}

async function main() {
  const { values } = parseArgs({
    options: { target: { type: "string", default: "web" } },
  });
  const { target } = values;
  if (target === "ios-simulator") {
    const device = "776C9DF1-2853-4636-93E4-EF125CF9B24C";
    await runCommand(["xcrun", "simctl", "bootstatus", device, "-b"]);
    await runCommand([
      "one",
      "dev",
      "--port",
      "0",
      "--target",
      target,
      "--device",
      device,
    ]);
    return;
  }
  if (target !== "web" && target !== "android") {
    throw new Error("Expected --target web, ios-simulator, or android.");
  }

  if (target === "android") await runCommand(["adb", "-d", "get-state"]);

  const sandbox = await startDevtoolsSandbox();
  const stop = () => void sandbox.stop();
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
  const forwardedPorts: string[] = [];
  try {
    const pairURL = sandbox.pairURL();
    if (target === "android") {
      const ports = new Set([
        new URL(sandbox.origin).port,
        new URL(sandbox.record.endpoint).port,
      ]);
      for (const port of ports) {
        const address = `tcp:${port}`;
        await runCommand([
          "adb",
          "-d",
          "reverse",
          "--no-rebind",
          address,
          address,
        ]);
        forwardedPorts.push(address);
      }
      // adb passes the command through the device shell. Quote the pairing URL
      // so the fragment's ampersand reaches the browser.
      await runCommand(
        [
          "adb",
          "-d",
          "shell",
          "am",
          "start",
          "-W",
          "-a",
          "android.intent.action.VIEW",
          "-d",
          `'${pairURL}'`,
        ],
        true,
      );
    } else {
      const open = Bun.spawn(["open", pairURL], {
        stdout: "ignore",
        stderr: "ignore",
      });
      if (await open.exited)
        throw new Error("Could not open the sandbox in a browser.");
    }
    console.log(
      "DevTools relay is running. Open the Onyxia DevTools macOS app to connect.",
    );
    await sandbox.exited;
  } finally {
    process.removeListener("SIGINT", stop);
    process.removeListener("SIGTERM", stop);
    await sandbox.stop();
    for (const address of forwardedPorts) {
      await runCommand(["adb", "-d", "reverse", "--remove", address]).catch(
        (error) => console.error(error.message),
      );
    }
  }
}

if (import.meta.main) await main();
