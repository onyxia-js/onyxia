import {
  UIApplication,
  UIDocumentPickerViewController,
  type UIWindow,
} from 'one/ios/UIKit'

import { checkSaveAbort } from 'onyxia/files/file-error.js'
import { withStagedFile } from 'onyxia/files/staged-file.js'

type ExportResult = 'saved' | 'cancelled'

export async function nativeSaveAs(
  name: string,
  bytes: ArrayBuffer,
  signal?: AbortSignal,
): Promise<ExportResult> {
  return withStagedFile(name, signal, async (source) => {
    await source.write(new Uint8Array(bytes)).catch((error: unknown) => {
      checkSaveAbort(signal)
      throw error
    })

    return exportCopy(source.uri, signal)
  })
}

async function findExportWindow(application: UIApplication) {
  const key = await application.keyWindow

  if (key && (await isForegroundWindow(key))) {
    return key
  }

  let candidate: UIWindow | undefined

  for (const window of await application.windows) {
    if (!(await window.isKeyWindow) || !(await isForegroundWindow(window))) {
      continue
    }

    if (candidate) {
      return
    }

    candidate = window
  }

  return candidate
}

async function isForegroundWindow(window: UIWindow) {
  const scene = await window.windowScene

  return !scene || (await scene.activationState) === 'foregroundActive'
}

async function getExportPresenter() {
  const application = await UIApplication.shared
  const window = await findExportWindow(application)
  let presenter = window ? await window.rootViewController : null

  while (presenter) {
    const next = await presenter.presentedViewController

    if (!next) {
      break
    }

    presenter = next
  }

  const view = presenter ? await presenter.view : null

  if (
    !presenter ||
    !view ||
    !(await view.window) ||
    (await application.applicationState) !== 'active' ||
    (await presenter.isBeingDismissed) ||
    (await presenter.isBeingPresented) ||
    (await presenter.transitionCoordinator) !== null
  ) {
    throw new Error(
      'No active iOS view controller can present the export picker',
    )
  }

  return presenter
}

export async function exportCopy(
  uri: string,
  signal?: AbortSignal,
): Promise<ExportResult> {
  checkSaveAbort(signal)

  const { presenter, picker } = await (async () => {
    const presenter = await getExportPresenter()

    checkSaveAbort(signal)

    const picker = await UIDocumentPickerViewController.initForExportingAsCopy(
      [uri],
      true,
    )

    checkSaveAbort(signal)
    return { presenter, picker }
  })().catch((error: unknown) => {
    checkSaveAbort(signal)
    throw error
  })

  return new Promise<ExportResult>((resolve, reject) => {
    let finished = false
    const finish = (result: ExportResult) => {
      if (finished) {
        return
      }

      finished = true
      resolve(result)
    }

    const fail = (error: unknown) => {
      if (finished) {
        return
      }

      finished = true
      reject(error)
    }

    void picker
      .setDelegate({
        documentPickerDidPickDocumentsAt: (_picker, destinations) => {
          if (destinations.length === 1) {
            finish('saved')
          } else {
            fail(
              new Error(
                'The iOS export picker returned no confirmed destination',
              ),
            )
          }
        },
        documentPickerWasCancelled: () => finish('cancelled'),
      })
      .catch((error: unknown) => {
        checkSaveAbort(signal)
        throw error
      })
      .then(() => {
        checkSaveAbort(signal)

        return presenter.present(picker, true, () => {
          void picker.presentationController
            .then((presentation) =>
              presentation?.setDelegate({
                presentationControllerDidDismiss: () => finish('cancelled'),
              }),
            )
            .catch(() => {
              // UIKit owns the staged file now. Wait for the document picker delegate.
            })
        })
      })
      .catch(fail)
  })
}
