export declare const OnyxiaVideoFrame: {
  extract(
    uri: string,
    timeMs: number,
    maxWidth: number,
    maxHeight: number,
    quality: number,
  ): Promise<{
    code: string
    bytes: Uint8Array
    width: number
    height: number
    actualTimeMs: number
  }>
}
