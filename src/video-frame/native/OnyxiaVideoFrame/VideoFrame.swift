import AVFoundation
import CoreGraphics
import Foundation
import ImageIO
import UniformTypeIdentifiers

struct OnyxiaFrameResult: Codable {
  var code: String
  var bytes: Data
  var width: Int
  var height: Int
  var actualTimeMs: Double
}

@MainActor final class OnyxiaVideoFrame: PeachModule {
  init() {}

  func extract(_ uri: String, timeMs: Double, maxWidth: Int, maxHeight: Int, quality: Double) async -> OnyxiaFrameResult {
    func failure(_ code: String) -> OnyxiaFrameResult {
      OnyxiaFrameResult(code: code, bytes: Data(), width: 0, height: 0, actualTimeMs: 0)
    }
    guard let url = URL(string: uri), url.isFileURL,
          FileManager.default.isReadableFile(atPath: url.path) else {
      return failure("source-unavailable")
    }
    let asset = AVURLAsset(url: url)
    do {
      let duration = try await asset.load(.duration).seconds
      if duration.isFinite && timeMs >= duration * 1000 {
        return failure("time-out-of-range")
      }
      let generator = AVAssetImageGenerator(asset: asset)
      generator.appliesPreferredTrackTransform = true
      generator.maximumSize = CGSize(width: maxWidth, height: maxHeight)
      let result = try await generator.image(at: CMTime(seconds: timeMs / 1000, preferredTimescale: 60000))
      let image = result.image
      let data = NSMutableData()
      guard let destination = CGImageDestinationCreateWithData(data, UTType.jpeg.identifier as CFString, 1, nil) else {
        return failure("encode-failed")
      }
      CGImageDestinationAddImage(destination, image, [kCGImageDestinationLossyCompressionQuality: quality] as CFDictionary)
      guard CGImageDestinationFinalize(destination) else { return failure("encode-failed") }
      return OnyxiaFrameResult(code: "ok", bytes: data as Data, width: image.width, height: image.height, actualTimeMs: result.actualTime.seconds * 1000)
    } catch {
      return failure("decode-failed")
    }
  }
}
