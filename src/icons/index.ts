import { readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { getIconData, iconToHTML, iconToSVG } from "@iconify/utils";
import type { BunPlugin } from "bun";
import { compileSvg } from "./svg.ts";

/** Configure where the plugin looks for icon sources. */
export interface IconsPluginOptions {
  /** App directory used to resolve installed icon sets and relative paths. Defaults to the working directory. */
  root?: string;
  /** Directory of app-owned SVG files available as `icons:app/<name>`. */
  localDir?: string;
}

const namespace = "onyxia-icons";
const iconImport =
  /^icons:([a-z0-9]+(?:-[a-z0-9]+)*)\/([a-z0-9]+(?:-[a-z0-9]+)*)$/;

/**
 * Load static `icons:<collection>/<name>` imports as One SVG components.
 * @example
 * ```ts
 * export default { bun: { plugins: [iconsPlugin({ localDir: "assets/icons" })] } };
 * ```
 */
export function iconsPlugin(options: IconsPluginOptions = {}): BunPlugin {
  const root = resolve(options.root ?? process.cwd());
  const requireFromApp = createRequire(resolve(root, "package.json"));
  const localDir = options.localDir && resolve(root, options.localDir);

  return {
    name: namespace,
    setup(build) {
      const collections = new Map<
        string,
        {
          mtimeMs: number;
          size: number;
          data: Parameters<typeof getIconData>[0];
        }
      >();

      build.onResolve({ filter: /^icons:/ }, ({ path }) => ({
        path,
        namespace,
      }));

      build.onLoad({ filter: /.*/, namespace }, ({ path }) => {
        const match = iconImport.exec(path);
        if (!match) {
          throw new Error(
            `Invalid icon import "${path}". Use icons:<collection>/<name>.`,
          );
        }
        const [, collection, name] = match;
        let source: string;
        let svg: string;

        try {
          if (collection === "app" && localDir) {
            source = resolve(localDir, `${name}.svg`);
            svg = readFileSync(source, "utf8");
          } else {
            const packageName = `@iconify-json/${collection}`;
            try {
              source = requireFromApp.resolve(`${packageName}/icons.json`);
            } catch (cause) {
              throw new Error(
                `Could not resolve ${packageName}/icons.json. Install ${packageName} in the app.`,
                { cause },
              );
            }
            // One can reuse a plugin during dev, so reread the collection when it changes.
            const { mtimeMs, size } = statSync(source);
            let cached = collections.get(source);
            if (cached?.mtimeMs !== mtimeMs || cached.size !== size) {
              cached = {
                mtimeMs,
                size,
                data: JSON.parse(readFileSync(source, "utf8")),
              };
              collections.set(source, cached);
            }
            const icon = getIconData(cached.data, name);
            if (!icon) {
              throw new Error(
                `Icon "${name}" was not found in ${packageName}.`,
              );
            }
            const { body, attributes } = iconToSVG(icon, { height: "1em" });
            svg = iconToHTML(body, attributes);
          }

          return {
            contents: compileSvg(svg),
            loader: "js",
            watchFiles: [source],
          };
        } catch (cause) {
          const detail = cause instanceof Error ? cause.message : String(cause);
          throw new Error(`Cannot load "${path}". ${detail}`, { cause });
        }
      });
    },
  };
}
