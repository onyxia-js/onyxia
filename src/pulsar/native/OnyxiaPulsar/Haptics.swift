import Foundation

@MainActor final class PulsarHaptics: PeachModule {
  #if os(iOS)
  private lazy var engine = Pulsar()
  private var realtimeActive = false
  #endif

  init() {}

  func isSupported() -> Bool {
    #if os(iOS)
    return engine.isHapticsSupported()
    #else
    return false
    #endif
  }

  func play(_ name: String) -> Bool {
    #if os(iOS)
    guard isSupported(), let preset = engine.getPresets().getByName(name) else { return false }
    preset.play()
    return true
    #else
    return false
    #endif
  }

  func playPattern(_ times: [Int], _ intensities: [Double], _ sharpness: [Double]) -> Bool {
    #if os(iOS)
    guard isSupported() else { return false }
    let amplitude = zip(times, intensities).map { ValuePoint(time: Double($0.0), value: Float($0.1)) }
    let frequency = zip(times, sharpness).map { ValuePoint(time: Double($0.0), value: Float($0.1)) }
    let pattern = PatternData(continuousPattern: ContinuousPattern(amplitude: amplitude, frequency: frequency), discretePattern: [])
    engine.getPatternComposer().playPattern(hapticsData: pattern)
    return true
    #else
    return false
    #endif
  }

  func setRealtime(_ intensity: Double, _ sharpness: Double) -> Bool {
    #if os(iOS)
    guard isSupported() else { return false }
    engine.getRealtimeComposer().set(amplitude: Float(intensity), frequency: Float(sharpness))
    realtimeActive = true
    return true
    #else
    return false
    #endif
  }

  func stop() -> Void {
    #if os(iOS)
    if realtimeActive {
      engine.getRealtimeComposer().stop()
      realtimeActive = false
    }
    engine.stopHaptics()
    #endif
  }
}
