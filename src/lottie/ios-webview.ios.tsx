import { iOS } from "one/ios";
import type { IOSWebViewProps } from "./ios-webview.js";

export function IOSWebView({
  html,
  command,
  onMessage,
  onError,
}: IOSWebViewProps) {
  return (
    <iOS.WebView
      html={html}
      style={{ width: "100%", height: "100%", pointerEvents: "none" }}
      aria-hidden
      command={command.revision ? "postMessage" : ""}
      commandRevision={command.revision}
      commandValue={command.value}
      onMessage={onMessage}
      onError={onError}
      onProcessTerminate={() => onError("Lottie WebView terminated.")}
    />
  );
}
