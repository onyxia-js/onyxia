import { backend } from 'onyxia/media-converter/backend.js'
import { createConverter } from 'onyxia/media-converter/core.js'
import type { ConversionJob, ConvertedVideo, GifConversionOptions, VideoFormat } from 'onyxia/media-converter/types.js'

export type * from 'onyxia/media-converter/types.js'
export { UnavailabilityError } from 'onyxia/media-converter/error.js'

const converter = createConverter(backend)
/** Check whether the host can encode the requested format. Input dimensions are checked during conversion. */
export function isAvailable(format?: VideoFormat): Promise<boolean> { return converter.isAvailable(format) }
/** Convert one GIF traversal to an opaque temporary video. */
export function convertGif(source: string, options?: GifConversionOptions): ConversionJob { return converter.convertGif(source, options) }
/** Release a temporary video returned by this module. Safe to call repeatedly. */
export function releaseVideo(video: ConvertedVideo): void { converter.releaseVideo(video) }
