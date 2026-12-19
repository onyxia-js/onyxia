export type MediaPermission = 'granted' | 'denied' | 'undetermined'
export type MediaPick =
  | { canceled: true; assets: null }
  | {
      canceled: false
      assets: Array<{
        uri: string
        width: number
        height: number
        type?: 'image' | 'video'
        duration?: number
      }>
    }

type PermissionResponse = { status: MediaPermission; granted: boolean; canAskAgain: boolean }
type MediaOptions = { mediaTypes?: 'images' | 'videos'; quality?: number }

export const ImagePicker: {
  getCameraPermissions(): Promise<PermissionResponse>
  requestCameraPermissions(): Promise<PermissionResponse>
  launchCamera(options?: MediaOptions): Promise<MediaPick>
  launchLibrary(options?: MediaOptions & { selectionLimit?: number }): Promise<MediaPick>
}

type RecordingStatus = { state: 'idle' | 'recording' | 'paused'; durationMs: number; uri?: string }

export const AudioRecorder: {
  getRecordingPermissionStatus(): Promise<MediaPermission>
  requestRecordingPermission(): Promise<MediaPermission>
  getRecordingStatus(): Promise<RecordingStatus>
  startRecording(): Promise<RecordingStatus>
  pauseRecording(): Promise<RecordingStatus>
  resumeRecording(): Promise<RecordingStatus>
  stopRecording(): Promise<{ uri: string; durationMs: number; size: number }>
}

export const Haptics: {
  selection(): void
  impact(style: 'light' | 'medium' | 'heavy' | 'soft' | 'rigid'): void
  notification(type: 'success' | 'warning' | 'error'): void
}

/** Control playback with playing. A new src starts a new session. */
export function Video(props: {
  src: string
  width: number
  height: number
  playing?: boolean
  onReady?: () => void
  onError?: () => void
  onEnded?: () => void
}): import('octane').OctaneNode
