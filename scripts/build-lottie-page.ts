import { cp, rm } from "node:fs/promises";

const result = await Bun.build({
  entrypoints: ["src/lottie/page.ts"],
  target: "browser",
  format: "iife",
  minify: true,
});
if (!result.success)
  throw new AggregateError(result.logs, "Lottie page build failed");
const script = (await result.outputs[0].text()).replace(
  /<\/script/gi,
  "<\\/script",
);
await Bun.write(
  "dist/lottie/page-script.js",
  `export default ${JSON.stringify(script)};\n`,
);

// One discovers Swift imports in the consumer's native dependency graph.
await Bun.write(
  "dist/lottie/apple-view.tsx",
  Bun.file("src/lottie/apple-view.tsx"),
);
await Bun.write(
  "dist/lottie/apple-view.js",
  'export { AppleView } from "./apple-view.tsx";\n',
);

const nativePackage = "lottie/native/OnyxiaLottie";
await rm(`dist/${nativePackage}`, { recursive: true, force: true });
await cp(`src/${nativePackage}`, `dist/${nativePackage}`, { recursive: true });

// Exclude upstream SwiftUI wrappers that One would otherwise try to export.
const upstream = "node_modules/lottie-ios";
await cp(`${upstream}/Sources`, `dist/${nativePackage}/Vendor/Lottie`, {
  recursive: true,
  filter: (path) =>
    !path.includes("/EmbeddedLibraries/EpoxyCore") &&
    !["LottieView.swift", "LottieButton.swift", "LottieSwitch.swift"].some(
      (name) => path.endsWith(`/${name}`),
    ),
});
