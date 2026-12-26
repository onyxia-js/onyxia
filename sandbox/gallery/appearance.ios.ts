import { UIApplication } from 'one/ios/UIKit'
import { useLayoutEffect } from 'react'

export function useGalleryAppearance(scheme: 'light' | 'dark') {
  useLayoutEffect(() => {
    let disposed = false
    async function apply() {
      const application = await UIApplication.shared
      const window = await application.keyWindow
      if (!disposed && window) await window.setOverrideUserInterfaceStyle(scheme)
    }
    void apply()
    return () => {
      disposed = true
    }
  }, [scheme])
}
