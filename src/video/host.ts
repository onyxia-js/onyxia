import { One } from "one";
import * as android from "./android-host.tsx";
import * as apple from "./apple-host.tsx";
import * as unavailable from "./unavailable-host.tsx";
import * as web from "./web-host.tsx";

// One's platform suffix lookup does not select emitted npm .js siblings.
export function getHost() {
  switch (One.platform) {
    case "web":
      return web;
    case "macos":
    case "ios":
      return apple;
    case "android":
      return android;
    case "linux":
      return Reflect.get(globalThis, "peachLinuxVideoAvailable") === true
        ? web
        : unavailable;
    case "windows":
      return Reflect.get(globalThis, "peachWindowsVideoAvailable") === true
        ? web
        : unavailable;
    default:
      return unavailable;
  }
}
