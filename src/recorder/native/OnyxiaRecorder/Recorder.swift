import AVFoundation
import Foundation

struct OnyxiaNativeRecorderStatus: Codable {
  var state: String
  var durationSeconds: Double
  var meterLevel: Double?
}

struct OnyxiaNativeRecording: Codable {
  var bytes: Data
  var durationSeconds: Double
  var sampleRate: Double
  var channels: Int
  var path: String
}

@MainActor final class OnyxiaRecorder: PeachModule {
  private struct Take {
    let recorder: AVAudioRecorder
    let path: String
    let sampleRate: Double
    let channels: Int
    let limit: Double
    var state = "recording"
  }

  private var takes: [String: Take] = [:]

  init() {}

  func permissionState() -> String {
    let status = AVCaptureDevice.authorizationStatus(for: .audio)
    switch status {
    case .authorized: return hasInput() ? "granted" : "unavailable"
    case .notDetermined: return hasInput() ? "undetermined" : "unavailable"
    case .denied, .restricted: return "denied"
    @unknown default: return "unsupported"
    }
  }

  func requestPermission() async -> String {
    guard hasInput() else { return "unavailable" }
    let allowed = await AVCaptureDevice.requestAccess(for: .audio)
    return allowed ? "granted" : "denied"
  }

  func start(_ id: String, path: String, sampleRate: Int, channels: Int, limit: Double) throws {
    guard permissionState() == "granted" else {
      throw NSError(domain: "OnyxiaRecorder", code: 1, userInfo: [NSLocalizedDescriptionKey: "Microphone permission is not granted."])
    }
    guard takes[id] == nil else {
      throw NSError(domain: "OnyxiaRecorder", code: 2, userInfo: [NSLocalizedDescriptionKey: "A recording is already open."])
    }

    #if os(iOS)
    let session = AVAudioSession.sharedInstance()
    try session.setCategory(.playAndRecord, mode: .default, options: [.mixWithOthers])
    try session.setActive(true)
    #endif

    guard let url = URL(string: path) else {
      throw NSError(domain: "OnyxiaRecorder", code: 3, userInfo: [NSLocalizedDescriptionKey: "The cache file URI is invalid."])
    }
    let settings: [String: Any] = [
      AVFormatIDKey: kAudioFormatLinearPCM,
      AVSampleRateKey: sampleRate,
      AVNumberOfChannelsKey: channels,
      AVLinearPCMBitDepthKey: 16,
      AVLinearPCMIsBigEndianKey: false,
      AVLinearPCMIsFloatKey: false,
    ]
    let recorder = try AVAudioRecorder(url: url, settings: settings)
    recorder.isMeteringEnabled = true
    guard (limit > 0 ? recorder.record(forDuration: limit) : recorder.record()) else {
      throw NSError(domain: "OnyxiaRecorder", code: 4, userInfo: [NSLocalizedDescriptionKey: "AVAudioRecorder could not start."])
    }
    takes[id] = Take(recorder: recorder, path: path, sampleRate: Double(sampleRate), channels: channels, limit: limit)
  }

  func status(_ id: String) -> OnyxiaNativeRecorderStatus {
    guard var take = takes[id] else {
      return OnyxiaNativeRecorderStatus(state: "idle", durationSeconds: 0, meterLevel: nil)
    }
    if take.state == "recording" && !take.recorder.isRecording {
      // AVAudioRecorder resets currentTime after a timed stop.
      if take.limit > 0, let file = try? AVAudioFile(forReading: take.recorder.url),
         Double(file.length + 1) >= take.limit * file.fileFormat.sampleRate {
        take.state = "limited"
      } else {
        take.state = "interrupted"
      }
      takes[id] = take
    }
    take.recorder.updateMeters()
    let db = Double(take.recorder.averagePower(forChannel: 0))
    let level = max(0, min(1, (db + 60) / 60))
    return OnyxiaNativeRecorderStatus(state: take.state, durationSeconds: take.state == "limited" ? take.limit : take.recorder.currentTime, meterLevel: level)
  }

  func pause(_ id: String) throws {
    guard var take = takes[id], take.state == "recording" || take.state == "interrupted" else {
      throw NSError(domain: "OnyxiaRecorder", code: 5, userInfo: [NSLocalizedDescriptionKey: "No active recording can be paused."])
    }
    take.recorder.pause()
    take.state = "paused"
    takes[id] = take
  }

  func resume(_ id: String) throws {
    guard var take = takes[id], take.state == "paused" || take.state == "interrupted" else {
      throw NSError(domain: "OnyxiaRecorder", code: 6, userInfo: [NSLocalizedDescriptionKey: "No paused recording can be resumed."])
    }
    #if os(iOS)
    try AVAudioSession.sharedInstance().setActive(true)
    #endif
    let remaining = take.limit - take.recorder.currentTime
    guard (take.limit > 0 ? remaining > 0 && take.recorder.record(forDuration: remaining) : take.recorder.record()) else {
      throw NSError(domain: "OnyxiaRecorder", code: 7, userInfo: [NSLocalizedDescriptionKey: "AVAudioRecorder refused to resume."])
    }
    take.state = "recording"
    takes[id] = take
  }

  func stop(_ id: String, fileOnly: Bool) throws -> OnyxiaNativeRecording {
    guard let take = takes.removeValue(forKey: id) else {
      throw NSError(domain: "OnyxiaRecorder", code: 8, userInfo: [NSLocalizedDescriptionKey: "There is no recording to stop."])
    }
    take.recorder.stop()
    #if os(iOS)
    try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    #endif
    let url = take.recorder.url
    guard let file = try? AVAudioFile(forReading: url), file.length > 0 else {
      try? FileManager.default.removeItem(at: url)
      throw NSError(domain: "OnyxiaRecorder", code: 9, userInfo: [NSLocalizedDescriptionKey: "The WAV recording is missing or empty."])
    }
    let format = file.fileFormat
    let bytes = fileOnly ? Data() : try Data(contentsOf: url)
    return OnyxiaNativeRecording(bytes: bytes, durationSeconds: Double(file.length) / format.sampleRate, sampleRate: format.sampleRate, channels: Int(format.channelCount), path: take.path)
  }

  func cancel(_ id: String) {
    guard let take = takes.removeValue(forKey: id) else { return }
    take.recorder.stop()
    try? FileManager.default.removeItem(at: URL(string: take.path)!)
    #if os(iOS)
    try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    #endif
  }

  private func hasInput() -> Bool {
    let session = AVCaptureDevice.DiscoverySession(
      deviceTypes: [.microphone, .external],
      mediaType: .audio,
      position: .unspecified
    )
    return !session.devices.isEmpty
  }
}
