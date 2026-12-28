export declare const DocumentExport: {
  save(id: string, name: string, source: string, mime: string): Promise<boolean>
  cancel(id: string): Promise<void>
}
