### Pick and save file attachments

Use `onyxia/files` to pick temporary attachments with One, read them with an explicit size limit and cancellation, and release their backing resources. Call `saveAs(name, bytes)` from a user gesture on browsers that can confirm a completed save. Use `download(name, bytes)` to hand a file to the browser download manager.

Set `maxFiles`, `maxFileBytes`, or `maxTotalBytes` to reject a picker selection and automatically release its temporary files.

Use `readChunks(file, options, consume)` to process bounded attachment data one chunk at a time.

Use `getFileCapabilities()` to offer only the file actions available in the current client.

Pass browser file input or drag-and-drop values to `attachFiles(files, limits)` to read and release them through the attachment API.

Set `allowedMimeTypes` to enforce a shared MIME metadata policy on picker, drop, and file input selections.

Use `storeFile(name, bytes)` to keep an independent copy in app-private storage and reopen it through One.FileSystem.

Use `storeAttachment(file, { maxBytes, signal })` to copy a temporary file to app-private storage in bounded chunks.

Use `openStoredFile(record)` for bounded reads of a stored copy. Releasing the returned attachment leaves the stored copy in place.

On macOS, `saveAs(name, bytes)` opens the AppKit save panel and reports success after the destination is written atomically.

Pass `signal` to `pick` to abandon a pending selection and release any files returned after cancellation.

On iOS, `saveAs(name, bytes)` exports a staged copy through the system document picker and reports success after UIKit confirms the destination.

Use `borrowAttachmentUri(file)` to keep an attachment's temporary URI readable for a preview or another URI-based API.

Use `readText(file, { maxBytes, signal })` to decode a bounded UTF-8 attachment.

Use `removeStoredFile(record)` to remove a stored copy. The operation reports busy while a reopened attachment still holds the file.

Use `useAttachmentPicker()` from `onyxia/files/react` to track a pending picker and discard late selections when a React screen unmounts.

Use `FileInput` from `onyxia/files/react` for a controlled picker button with optional browser drop, selection limits, and a custom picker backend.

Pass `onProgress` in read and attachment-copy options to track bytes delivered after each completed chunk.

Use `saveAttachmentAs(file, { maxBytes, signal })` to export an attachment in bounded chunks on web, macOS, and iOS.

On Linux, pick attachments with One’s GTK document picker, read the cached files in bounded chunks, and release your temporary copies.
