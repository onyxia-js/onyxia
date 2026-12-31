package dev.onyxia.videoframe

import android.graphics.Bitmap
import android.media.MediaMetadataRetriever
import dev.onejs.one.source.OneModule
import java.io.ByteArrayOutputStream
import java.io.File
import kotlin.math.roundToInt
import kotlin.math.roundToLong
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

data class OnyxiaAndroidFrame(
    val code: String,
    val bytes: ByteArray,
    val width: Int,
    val height: Int,
)

private fun failure(code: String) = OnyxiaAndroidFrame(code, ByteArray(0), 0, 0)

object VideoFrameAndroid : OneModule {
    suspend fun extract(
        path: String,
        timeMs: Double,
        maxWidth: Double,
        maxHeight: Double,
        quality: Double,
    ): OnyxiaAndroidFrame = withContext(Dispatchers.IO) {
        val file = File(path)
        val input = try {
            if (!file.isFile) return@withContext failure("source-unavailable")
            file.inputStream()
        } catch (_: Exception) {
            return@withContext failure("source-unavailable")
        }

        input.use {
            val retriever = MediaMetadataRetriever()
            try {
                retriever.setDataSource(it.fd)
                val duration = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)
                    ?.toLongOrNull()
                // Finalized fragmented MP4s can report zero duration and still decode.
                if (duration != null && duration > 0 && timeMs >= duration) {
                    return@withContext failure("time-out-of-range")
                }

                // Android applies the track rotation before returning the bitmap.
                val frame = retriever.getFrameAtTime(
                    (timeMs * 1000).roundToLong(), MediaMetadataRetriever.OPTION_CLOSEST
                ) ?: return@withContext failure("decode-failed")
                try {
                    encode(frame, maxWidth, maxHeight, quality)
                } catch (_: Exception) {
                    failure("encode-failed")
                } finally {
                    frame.recycle()
                }
            } catch (_: Exception) {
                failure("decode-failed")
            } finally {
                retriever.release()
            }
        }
    }
}

private fun encode(
    frame: Bitmap,
    maxWidth: Double,
    maxHeight: Double,
    quality: Double,
): OnyxiaAndroidFrame {
    val scale = minOf(1.0, maxWidth / frame.width, maxHeight / frame.height)
    val output = if (scale == 1.0) frame else Bitmap.createScaledBitmap(
        frame,
        (frame.width * scale).roundToInt().coerceAtLeast(1),
        (frame.height * scale).roundToInt().coerceAtLeast(1),
        true,
    )
    try {
        val bytes = ByteArrayOutputStream()
        if (!output.compress(Bitmap.CompressFormat.JPEG, (quality * 100).roundToInt(), bytes)) {
            return failure("encode-failed")
        }
        return OnyxiaAndroidFrame("ok", bytes.toByteArray(), output.width, output.height)
    } finally {
        if (output !== frame) output.recycle()
    }
}
