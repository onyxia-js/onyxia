import { createHash } from 'node:crypto'
import type { SvgElement } from 'onyxia/icons/svg.js'

const elements = new Set(
  'svg g path circle ellipse rect polygon polyline line defs linearGradient radialGradient stop clipPath mask pattern symbol use title desc marker filter feGaussianBlur feOffset feBlend feColorMatrix feComposite feFlood feMerge feMergeNode'.split(
    ' ',
  ),
)

// Only static, self-contained artwork can be moved into the document-wide sprite.
export function validateSprite(root: SvgElement, ids: Set<string>) {
  function visit(node: SvgElement) {
    if (!elements.has(node.tag)) {
      throw new Error(`Unsupported sprite element <${node.tag}>.`)
    }

    if (
      ['title', 'desc'].includes(node.tag) &&
      node.children.some((child) => typeof child !== 'string')
    ) {
      throw new Error('Sprite titles and descriptions must contain only text.')
    }

    for (const [name, value] of Object.entries(node.attributes)) {
      if (
        /^(on|dangerouslySetInnerHTML$|children$|ref$|key$|is$|__proto__$|xml:base$|src$)/i.test(
          name,
        )
      ) {
        throw new Error(`Unsafe sprite attribute "${name}".`)
      }

      if (
        /href$/i.test(name) &&
        (!['href', 'xlink:href'].includes(name) ||
          !value.startsWith('#') ||
          !ids.has(value.slice(1)))
      ) {
        throw new Error('Sprite href must reference a definition inside the icon.')
      }

      if (name.toLowerCase() === 'id' && name !== 'id') {
        throw new Error('Use lowercase id for sprite definitions.')
      }

      if (name === 'id' && !/^[\w.-]+$/.test(value)) {
        throw new Error('Invalid sprite ID.')
      }

      const rest = value.replace(/url\(\s*(['"]?)#([\w.-]+)\1\s*\)/g, (match, _, id) =>
        ids.has(id) ? '' : match,
      )

      if (/url\s*\(|\\|\/\*|@import|var\s*\(|image-set\s*\(/i.test(rest)) {
        throw new Error('Sprite URLs must reference definitions inside the icon.')
      }
    }

    for (const child of node.children) {
      if (typeof child !== 'string') {
        visit(child)
      }
    }
  }

  visit(root)
}

export function spriteRuntime(path: string, source: string, ids: Set<string>, children: string[]) {
  const digest = createHash('sha256')
    .update(path)
    .update('\0')
    .update(source)
    .digest('hex')
    .slice(0, 24)

  // One also executes the module during prerender. Install only after React
  // has hydrated the inline SVG, outside the app's reconciled subtree.
  return `
import { One } from "one";
import { useEffect, useState } from "react";
const base = "onyxia-icon-${digest}";
const ns = "http://www.w3.org/2000/svg";


function element(tag, attributes, ...children) {
  const node = document.createElementNS(ns, tag);
  for (const [key, value] of Object.entries(attributes)) {
    node.setAttribute(key === "xlink:href" ? "href" : key, value);
  }
  node.append(...children);
  return node;
}

function install() {
  // Share across independently loaded bundles without claiming app-owned IDs.
  const registry = document[Symbol.for("onyxia.icons.sprite")] ??= new Map();
  const installed = registry.get(base);
  if (installed?.isConnected) return installed.id;
  let id = base;
  let index = 0;
  const ids = ${JSON.stringify([...ids])};
  while (document.getElementById(id) || ids.some(key => document.getElementById(id + "-" + key))) {
    id = base + "-" + ++index;
  }
  const prefix = id + "-";
  const symbol = element("symbol", { id }, ${children.join(', ')});
  const sheet = element("svg", { width: "0", height: "0", "aria-hidden": "true", focusable: "false", style: "position:absolute;overflow:hidden" }, symbol);
  document.body.appendChild(sheet);
  registry.set(base, symbol);
  return id;
}

function useSymbol() {
  const [id, setId] = useState(null);
  useEffect(() => {
    if (One.platform === "web" && typeof document !== "undefined" && document.createElementNS) {
      setId(install());
    }
  }, []);
  return id;
}
`
}
