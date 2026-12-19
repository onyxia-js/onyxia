// Keep these reads visible to One's native compiler. Its linker uses them
// to include the photo and audio services in the app.
import { One } from 'one'

export const ImagePicker = One.ImagePicker
export const Haptics = One.Haptics
export const AudioRecorder = One.Audio

// One recognizes HTMLVideoElement when linking native video players.
import { Video as HTMLVideoElement } from '@onyxia-js/octane/interaction'

export const Video = HTMLVideoElement
