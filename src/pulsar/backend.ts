const unavailable = async () => false

export const backend = {
  isSupported: unavailable,
  play: async (_name: string) => false,
  playPattern: async (
    _times: number[],
    _intensities: number[],
    _sharpness: number[],
  ) => false,
  setRealtime: async (_intensity: number, _sharpness: number) => false,
  stop: async () => {},
}
