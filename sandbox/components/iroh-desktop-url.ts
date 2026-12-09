export function desktopIrohURL() {
  const value: unknown = Reflect.get(process.env, 'ONYXIA_IROH_DESKTOP_PEER')
  if (typeof value === 'string' && value.startsWith('ws://127.0.0.1:'))
    return value
}
