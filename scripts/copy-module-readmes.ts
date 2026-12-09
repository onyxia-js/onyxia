import { copyFile, mkdir } from "node:fs/promises";
import { exports as moduleExports } from "../package.json";

const root = new URL("../", import.meta.url);

await Promise.all(
  Object.keys(moduleExports).map(async (subpath) => {
    const modulePath = subpath.slice(2);
    const source = new URL(`src/${modulePath}/README.md`, root);
    const target = new URL(`docs/${modulePath}.md`, root);
    await mkdir(new URL(".", target), { recursive: true });
    await copyFile(source, target);
  }),
);
