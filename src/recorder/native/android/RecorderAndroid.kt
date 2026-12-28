package dev.onyxia.recorder

import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import android.net.Uri
import dev.onejs.one.source.OneModule
import java.io.RandomAccessFile

data class OnyxiaAndroidRecorderStatus(
    val state: String,
    val durationSeconds: Double,
    val meterLevel: Double?,
    val error: String? = null,
)

data class OnyxiaAndroidRecording(
    val bytes: ByteArray,
    val durationSeconds: Double,
    val sampleRate: Double,
    val channels: Int,
    val path: String,
)

private class OnyxiaAndroidTake(
    val id: String,
    val path: String,
    val rate: Int,
    val channels: Int,
    val recorder: AudioRecord,
    val file: RandomAccessFile,
    val limitBytes: Long,
) {
    @Volatile var state = "recording"
    @Volatile var capturing = false
    @Volatile var bytesWritten = 0L
    @Volatile var peak = 0
    @Volatile var error: String? = null
    var thread: Thread? = null
}

object RecorderAndroid : OneModule {
    private val lock = Any()
    private val takes = mutableMapOf<String, OnyxiaAndroidTake>()

    fun start(id: String, uri: String, sampleRate: Int, channels: Int, limit: Double) {
        synchronized(lock) {
            check(takes[id] == null) { "A recording is already open." }
            val channelConfig = if (channels == 2) AudioFormat.CHANNEL_IN_STEREO else AudioFormat.CHANNEL_IN_MONO
            val encoding = AudioFormat.ENCODING_PCM_16BIT
            val minBuffer = AudioRecord.getMinBufferSize(sampleRate, channelConfig, encoding)
            check(minBuffer > 0) { "This device cannot capture $sampleRate Hz $channels-channel PCM." }
            val recorder = AudioRecord(
                MediaRecorder.AudioSource.MIC,
                sampleRate,
                channelConfig,
                encoding,
                maxOf(minBuffer, 4096),
            )
            check(recorder.state == AudioRecord.STATE_INITIALIZED) {
                recorder.release()
                "AudioRecord could not initialize a microphone input."
            }
            val path = Uri.parse(uri).path ?: error("The cache file URI is invalid.")
            val file = RandomAccessFile(path, "rw")
            file.setLength(0)
            file.write(wavHeader(sampleRate, channels))
            val take = OnyxiaAndroidTake(id, uri, sampleRate, channels, recorder, file,
                if (limit > 0) (limit * sampleRate).toLong() * channels * 2 else Long.MAX_VALUE)
            takes[id] = take
            startCapture(take)
        }
    }

    fun status(id: String): OnyxiaAndroidRecorderStatus = synchronized(lock) {
        val take = takes[id] ?: return OnyxiaAndroidRecorderStatus("idle", 0.0, null)
        OnyxiaAndroidRecorderStatus(
            take.state,
            take.bytesWritten.toDouble() / (take.rate * take.channels * 2),
            if (take.state == "recording") take.peak.toDouble() / 32768.0 else null,
            take.error,
        )
    }

    fun pause(id: String) {
        val take = synchronized(lock) { takes[id] } ?: error("There is no open recording.")
        if (take.state == "limited") return
        check(take.state == "recording") { "The recording is not active." }
        stopCapture(take)
        if (take.state != "limited") take.state = "paused"
    }

    fun resume(id: String) {
        val take = synchronized(lock) { takes[id] } ?: error("There is no open recording.")
        check(take.state == "paused") { "The recording is not paused." }
        startCapture(take)
    }

    fun stop(id: String, fileOnly: Boolean): OnyxiaAndroidRecording {
        val take = synchronized(lock) { takes.remove(id) } ?: error("There is no open recording.")
        try {
            stopCapture(take)
            check(take.error == null) { take.error ?: "Capture failed." }
            patchHeader(take.file, take.rate, take.channels, take.bytesWritten)
            val size = if (fileOnly) 0 else take.file.length().toInt()
            val bytes = ByteArray(size)
            take.file.seek(0)
            take.file.readFully(bytes)
            return OnyxiaAndroidRecording(
                bytes,
                take.bytesWritten.toDouble() / (take.rate * take.channels * 2),
                take.rate.toDouble(),
                take.channels,
                take.path,
            )
        } catch (cause: Throwable) {
            Uri.parse(take.path).path?.let { java.io.File(it).delete() }
            throw cause
        } finally {
            take.file.close()
            take.recorder.release()
        }
    }

    fun cancel(id: String) {
        val take = synchronized(lock) { takes.remove(id) } ?: return
        stopCapture(take)
        take.recorder.release()
        take.file.close()
        java.io.File(Uri.parse(take.path).path ?: return).delete()
    }

    private fun startCapture(take: OnyxiaAndroidTake) {
        take.recorder.startRecording()
        take.capturing = true
        take.state = "recording"
        val buffer = ByteArray(maxOf(4096, take.recorder.bufferSizeInFrames * take.channels * 2))
        take.thread = Thread {
            while (take.capturing) {
                val read = take.recorder.read(buffer, 0, buffer.size)
                if (read > 0) {
                    try {
                        val count = minOf(read.toLong(), take.limitBytes - take.bytesWritten).toInt()
                        take.file.write(buffer, 0, count)
                        take.bytesWritten += count
                        if (take.bytesWritten >= take.limitBytes) {
                            take.capturing = false
                            take.recorder.stop()
                            take.state = "limited"
                            break
                        }
                        var peak = 0
                        var index = 0
                        while (index + 1 < read) {
                            val sample = ((buffer[index + 1].toInt() shl 8) or (buffer[index].toInt() and 0xff)).toShort().toInt()
                            peak = maxOf(peak, kotlin.math.abs(sample))
                            index += 2
                        }
                        take.peak = peak
                    } catch (cause: Throwable) {
                        take.error = cause.message ?: "Could not write captured audio."
                        take.state = "error"
                        take.capturing = false
                    }
                } else if (read < 0 && take.capturing) {
                    take.error = "AudioRecord read failed ($read)."
                    take.state = "error"
                    take.capturing = false
                }
            }
        }.apply { name = "OnyxiaRecorder-${take.id}"; start() }
    }

    private fun stopCapture(take: OnyxiaAndroidTake) {
        take.capturing = false
        try { take.recorder.stop() } catch (_: IllegalStateException) { }
        try { take.thread?.join() } catch (_: InterruptedException) { Thread.currentThread().interrupt() }
        take.thread = null
        if (take.error == null) take.file.fd.sync()
    }

    private fun wavHeader(rate: Int, channels: Int): ByteArray {
        val bytes = ByteArray(44)
        fun text(at: Int, value: String) = value.forEachIndexed { index, char -> bytes[at + index] = char.code.toByte() }
        text(0, "RIFF")
        text(8, "WAVE")
        text(12, "fmt ")
        text(36, "data")
        put16(bytes, 20, 1)
        put16(bytes, 22, channels)
        put32(bytes, 24, rate)
        put32(bytes, 28, rate * channels * 2)
        put16(bytes, 32, channels * 2)
        put16(bytes, 34, 16)
        return bytes
    }

    private fun patchHeader(file: RandomAccessFile, rate: Int, channels: Int, dataBytes: Long) {
        file.seek(4)
        val fields = ByteArray(4)
        put32(fields, 0, (36 + dataBytes).toInt())
        file.write(fields)
        file.seek(40)
        put32(fields, 0, dataBytes.toInt())
        file.write(fields)
    }

    private fun put16(bytes: ByteArray, at: Int, value: Int) {
        bytes[at] = value.toByte()
        bytes[at + 1] = (value shr 8).toByte()
    }

    private fun put32(bytes: ByteArray, at: Int, value: Int) {
        for (index in 0..3) bytes[at + index] = (value shr (index * 8)).toByte()
    }
}
