import {
  NSSavePanel,
  type NSApplication_ModalResponse,
} from "one/macos/AppKit";
import { NSData } from "one/macos/Foundation";

export async function nativeSaveAs(
  name: string,
  bytes: ArrayBuffer,
): Promise<"saved" | "cancelled"> {
  const panel = await NSSavePanel.init();
  await panel.setNameFieldStringValue(name);
  await panel.setCanCreateDirectories(true);

  const response = await new Promise<NSApplication_ModalResponse>(
    (resolve, reject) => {
      void panel.begin(resolve).catch(reject);
    },
  );
  if (response === "cancel" || response === 0) return "cancelled";
  if (response !== "OK" && response !== 1)
    throw new Error("Unexpected macOS save dialog response");

  const destination = await panel.url;
  if (!destination) throw new Error("The save dialog returned no destination");
  if (!NSData.initData(bytes).writeToAtomically(destination, true))
    throw new Error("Could not write the selected destination");
  return "saved";
}
