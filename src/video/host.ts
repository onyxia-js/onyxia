import { One } from "one";
import * as android from "./android-host.tsx";
import * as ios from "./ios-host.tsx";
import * as unavailable from "./unavailable-host.tsx";
import * as web from "./web-host.tsx";

// One's platform suffix lookup does not select emitted npm .js siblings.
export function getHost() {
  switch (One.platform) {
    case "web":
      return web;
    case "ios":
      return ios;
    case "android":
      return android;
    default:
      return unavailable;
  }
}
