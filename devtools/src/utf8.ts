const encoder = new TextEncoder()

// WebSocket payload limits apply to the encoded bytes, including JSON syntax.
export function utf8Size(text: string) {
  return encoder.encode(text).byteLength
}
