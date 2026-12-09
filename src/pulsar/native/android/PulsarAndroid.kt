package dev.onyxia.pulsar

import com.swmansion.pulsar.Pulsar
import com.swmansion.pulsar.types.CompatibilityMode
import com.swmansion.pulsar.types.ContinuousPattern
import com.swmansion.pulsar.types.PatternData
import com.swmansion.pulsar.types.ValuePoint
import dev.onejs.one.app.OneAppContext
import dev.onejs.one.source.OneModule

object PulsarAndroid : OneModule {
    private val engine by lazy { Pulsar(OneAppContext.applicationContext) }
    private var realtimeActive = false

    fun isSupported(): Boolean {
        return engine.hapticSupport() != CompatibilityMode.NO_SUPPORT
    }

    fun playPattern(times: List<Long>, intensities: List<Double>, sharpness: List<Double>): Boolean {
        if (!isSupported()) return false
        val amplitude = times.zip(intensities) { time, value -> ValuePoint(time, value.toFloat()) }
        val frequency = times.zip(sharpness) { time, value -> ValuePoint(time, value.toFloat()) }
        val composer = engine.getPatternComposer()
        composer.parsePattern(PatternData(ContinuousPattern(amplitude, frequency), emptyList()))
        composer.play()
        return true
    }

    fun setRealtime(intensity: Double, sharpness: Double): Boolean {
        if (!isSupported()) return false
        engine.getRealtimeComposer().set(intensity.toFloat(), sharpness.toFloat())
        realtimeActive = true
        return true
    }

    fun stop(): Unit {
        if (realtimeActive) {
            engine.getRealtimeComposer().stop()
            realtimeActive = false
        }
        engine.stopHaptics()
    }
}
