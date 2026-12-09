import { mkdir, readFile, writeFile } from "node:fs/promises";
import { posix } from "node:path";
import { exports as moduleExports } from "../package.json";
import { moduleStatusAssets, withModuleStatus } from "./module-status";

const root = new URL("../", import.meta.url);
const assets = new URL("docs/assets/module-status/", root);

await mkdir(assets, { recursive: true });
await Promise.all([
  ...Object.keys(moduleExports).map(async (subpath) => {
    const modulePath = subpath.slice(2);
    const source = new URL(`src/${modulePath}/README.md`, root);
    const readme = await readFile(source, "utf8");
    const targets = [`docs/${modulePath}.md`];
    // The build also copies Robot's vendored tree, including its READMEs.
    if (modulePath === "robot" || modulePath.startsWith("robot/")) {
      targets.push(`dist/${modulePath}/README.md`);
    }
    await Promise.all(
      targets.map(async (targetPath) => {
        const target = new URL(targetPath, root);
        const assetDirectory = posix.relative(
          posix.dirname(targetPath),
          "docs/assets/module-status",
        );
        await mkdir(new URL(".", target), { recursive: true });
        await writeFile(
          target,
          withModuleStatus(readme, subpath, assetDirectory),
        );
      }),
    );
  }),
  ...moduleStatusAssets().map(({ filename, svg }) =>
    writeFile(new URL(filename, assets), svg),
  ),
]);
