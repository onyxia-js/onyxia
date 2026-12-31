export declare const VideoFrameAndroid: {
  extract(
    path: string,
    timeMs: number,
    maxWidth: number,
    maxHeight: number,
    quality: number,
  ): Promise<{
    code: string
    bytes: Uint8Array
    width: number
    height: number
  }>
}
