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

// One lowers its iOS control imports in TypeScript source during the consumer build.
await Bun.write(
  "dist/lottie/ios-webview.ios.tsx",
  Bun.file("src/lottie/ios-webview.ios.tsx"),
);
await Bun.write(
  "dist/lottie/ios-webview.js",
  'export { IOSWebView } from "./ios-webview.ios.tsx";\n',
);
