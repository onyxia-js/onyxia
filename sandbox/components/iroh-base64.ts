export function encodeBytes(bytes: Uint8Array) {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
}

export function decodeBytes(value: string) {
  return Uint8Array.from(atob(value), (byte) => byte.charCodeAt(0))
}
