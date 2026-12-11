export declare const OnyxiaGlobalShortcuts: {
  onHotkey(callback: (key: number) => void): () => void
  isReserved(keyCode: number, modifiers: number): Promise<boolean>
  register(key: number, keyCode: number, modifiers: number): Promise<number>
  unregister(key: number): Promise<number>
}
