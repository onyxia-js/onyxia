export { ImagePicker } from 'one-platform/image-picker'
export { Haptics } from 'one-platform/haptics'

import { Audio } from 'one-platform/audio'

export const AudioRecorder = Object.freeze({
  getRecordingPermissionStatus: Audio.getRecordingPermissionStatus,
  requestRecordingPermission: Audio.requestRecordingPermission,
  getRecordingStatus: Audio.getRecordingStatus,
  startRecording: Audio.startRecording,
  pauseRecording: Audio.pauseRecording,
  resumeRecording: Audio.resumeRecording,
  stopRecording: Audio.stopRecording,
})

import { createElement } from 'octane'

export function Video({ src, width, height, playing = false, onReady, onError, onEnded }) {
  return createElement('video', {
    key: src,
    src,
    width,
    height,
    ref(node) {
      if (!node) {
        return
      }

      if (playing && node.paused) {
        node.play().catch((e) => {
          if (node.isConnected && e.name !== 'AbortError') {
            onError?.()
          }
        })
      }

      if (!playing && !node.paused) {
        node.pause()
      }
    },
    playsInline: true,
    preload: 'metadata',
    onLoadedMetadata: onReady,
    onError,
    onEnded,
  })
}
