import * as swift from "./native/OnyxiaLottie/Animation.swift";

export function AppleView({
  json,
  command,
  message,
  fail,
}: {
  json: string;
  command: string;
  message(message: string): void;
  fail(message: string): void;
}) {
  const Animation = Reflect.get(
    swift,
    "OnyxiaAnimation",
  ) as typeof swift.OnyxiaAnimation;
  return (
    <div
      aria-hidden
      style={{ width: "100%", height: "100%", pointerEvents: "none" }}
    >
      <Animation
        style={{ width: "100%", height: "100%" }}
        json={json}
        command={command}
        onReady={(value) => message(JSON.stringify({ type: "ready", value }))}
        onProgress={(value) =>
          message(JSON.stringify({ type: "progress", value }))
        }
        onEnded={() => message(JSON.stringify({ type: "ended" }))}
        onFailure={fail}
      />
    </div>
  );
}
