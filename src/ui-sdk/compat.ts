// UI SDK checks ancestor fieldsets when binding form controls. One exposes
// fieldsets as ordinary elements and may omit the browser's named interface.
export function installFieldsetInterface() {
  if (
    typeof HTMLElement === "undefined" ||
    "HTMLFieldSetElement" in globalThis
  ) {
    return;
  }

  Object.defineProperty(globalThis, "HTMLFieldSetElement", {
    configurable: true,
    writable: true,
    value: {
      [Symbol.hasInstance](value: unknown) {
        return value instanceof HTMLElement && value.tagName === "FIELDSET";
      },
    },
  });
}
