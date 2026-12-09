import { One } from "one";
import { UIApplication, UIDocumentPickerViewController } from "one/ios/UIKit";

type ExportResult = "saved" | "cancelled";

export async function nativeSaveAs(
  name: string,
  bytes: ArrayBuffer,
): Promise<ExportResult> {
  const {
    Directory,
    File,
    getDirectories,
    makeDirectory,
    delete: remove,
  } = One.FileSystem;
  const temporary = new Directory(
    getDirectories().temporary,
    `onyxia-file-export-${crypto.randomUUID()}`,
  );
  const source = new File(
    `${temporary.uri.replace(/\/$/, "")}/${encodeURIComponent(name)}`,
  );
  await makeDirectory(temporary.uri);
  try {
    await source.write(new Uint8Array(bytes));
    return await exportCopy(source.uri);
  } finally {
    // A cache cleanup failure must not turn a completed export into a retry.
    await remove(temporary.uri).catch(() => {});
  }
}

async function exportCopy(uri: string): Promise<ExportResult> {
  const application = await UIApplication.shared;
  const window = await application.keyWindow;
  let presenter = window ? await window.rootViewController : null;
  while (presenter) {
    const next = await presenter.presentedViewController;
    if (!next) break;
    presenter = next;
  }
  const view = presenter ? await presenter.view : null;
  if (
    !presenter ||
    !view ||
    !(await view.window) ||
    (await application.applicationState) !== "active" ||
    (await presenter.isBeingDismissed) ||
    (await presenter.isBeingPresented) ||
    (await presenter.transitionCoordinator) !== null
  ) {
    throw new Error(
      "No active iOS view controller can present the export picker",
    );
  }

  const picker = await UIDocumentPickerViewController.initForExportingAsCopy(
    [uri],
    true,
  );
  return new Promise<ExportResult>((resolve, reject) => {
    let finished = false;
    const finish = (result: ExportResult) => {
      if (finished) return;
      finished = true;
      resolve(result);
    };
    const fail = (error: unknown) => {
      if (finished) return;
      finished = true;
      reject(error);
    };
    void picker
      .setDelegate({
        documentPickerDidPickDocumentsAt: (_picker, destinations) => {
          if (destinations.length === 1) finish("saved");
          else
            fail(
              new Error(
                "The iOS export picker returned no confirmed destination",
              ),
            );
        },
        documentPickerWasCancelled: () => finish("cancelled"),
      })
      .then(() =>
        presenter.present(picker, true, () => {
          void picker.presentationController
            .then((presentation) =>
              presentation?.setDelegate({
                presentationControllerDidDismiss: () => finish("cancelled"),
              }),
            )
            .catch(fail);
        }),
      )
      .catch(fail);
  });
}
