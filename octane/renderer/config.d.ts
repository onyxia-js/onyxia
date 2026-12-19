export interface Options {
  root?: string
  href?: string
  serverURL?: string
  app?: { name: string; scheme?: string }
  router?: { root?: string; ignoredRouteFiles?: string[] }
  native?: {
    css?: boolean
    app?: {
      imagePicker?: { camera?: string }
      audio?: { microphone?: string }
      android?: { applicationId: string }
      ios?: { bundleId: string }
    }
  }
}

export function octane<T extends Options>(
  config?: T,
): T & { nativeCompiler: { plugins: unknown[] } }
