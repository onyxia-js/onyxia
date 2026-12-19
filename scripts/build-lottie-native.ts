import { cp, rm } from 'node:fs/promises'

// Remove artifacts from the former Android WebView page when reusing dist.
await Promise.all(
  ['page.js', 'page.d.ts', 'page-script.js', 'apple-assets.js', 'apple-assets.d.ts'].map((file) =>
    rm(`dist/lottie/${file}`, { force: true }),
  ),
)

// One discovers Swift imports in the consumer's native dependency graph.
await Bun.write('dist/lottie/apple-view.tsx', Bun.file('src/lottie/apple-view.tsx'))

await Bun.write('dist/lottie/apple-view.js', 'export { AppleView } from "./apple-view.tsx";\n')

await cp('src/lottie/native/android', 'dist/lottie/native/android', { recursive: true })
await cp('src/lottie/android-view.tsx', 'dist/lottie/android-view.tsx')
await Bun.write(
  'dist/lottie/android-view.js',
  'export { AndroidView } from "./android-view.tsx";\n',
)

const nativePackage = 'lottie/native/OnyxiaLottie'

await rm(`dist/${nativePackage}`, { recursive: true, force: true })
await cp(`src/${nativePackage}`, `dist/${nativePackage}`, { recursive: true })

// Exclude upstream SwiftUI wrappers that One would otherwise try to export.
const upstream = 'node_modules/lottie-ios'

await cp(`${upstream}/Sources`, `dist/${nativePackage}/Vendor/Lottie`, {
  recursive: true,
  filter: (path) =>
    !path.includes('/EmbeddedLibraries/EpoxyCore') &&
    !['LottieView.swift', 'LottieButton.swift', 'LottieSwitch.swift'].some((name) =>
      path.endsWith(`/${name}`),
    ),
})
