function unavailable(): never {
  throw new Error('Linux file operations are unavailable on this platform')
}

export const createLinuxTemporaryFile: typeof import('./linux-temporary-file.js').createLinuxTemporaryFile =
  unavailable

export const releaseLinuxPickerFile: typeof import('./linux-picker-cleanup.js').releaseLinuxPickerFile =
  unavailable

export const linuxStoredFiles: typeof import('./linux-store.js').linuxStoredFiles = unavailable
export const chooseLinuxSaveDestination: typeof import('./linux-save.js').chooseLinuxSaveDestination =
  unavailable
