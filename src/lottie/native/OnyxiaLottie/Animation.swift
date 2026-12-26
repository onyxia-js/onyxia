import Lottie
import SwiftUI
#if os(macOS)
import AppKit
#else
import UIKit
#endif

public struct OnyxiaAnimation: View {
  let json: String
  let command: String
  let onReady: (Double) -> Void
  let onProgress: (Double) -> Void
  let onEnded: () -> Void
  let onFailure: (String) -> Void

  public var body: some View {
    AnimationSurface(input: self)
      .frame(maxWidth: .infinity, maxHeight: .infinity)
      .accessibilityHidden(true)
      .allowsHitTesting(false)
      .clipped()
  }
}

#if os(macOS)
private typealias PlatformRepresentation = NSViewRepresentable
#else
private typealias PlatformRepresentation = UIViewRepresentable
#endif

private struct AnimationSurface: PlatformRepresentation {
  let input: OnyxiaAnimation

  func makeCoordinator() -> Player { Player() }

  func makeView(_ player: Player) -> LottieAnimationView {
    let view = LottieAnimationView(configuration: LottieConfiguration(renderingEngine: .mainThread))
    view.imageProvider = FilepathImageProvider(filepath: Bundle.main.bundleURL)
    player.load(input, into: view)
    return view
  }

  #if os(macOS)
  func makeNSView(context: Context) -> LottieAnimationView { makeView(context.coordinator) }
  func updateNSView(_ view: LottieAnimationView, context: Context) { context.coordinator.update(input, view: view) }
  static func dismantleNSView(_ view: LottieAnimationView, coordinator: Player) { coordinator.dispose(view) }
  #else
  func makeUIView(context: Context) -> LottieAnimationView { makeView(context.coordinator) }
  func updateUIView(_ view: LottieAnimationView, context: Context) { context.coordinator.update(input, view: view) }
  static func dismantleUIView(_ view: LottieAnimationView, coordinator: Player) { coordinator.dispose(view) }
  #endif

  @MainActor final class Player {
    private struct Playback: Decodable {
      let fit: String
      let speed: Double
      let loop: Bool
      let playing: Bool
      let progress: Double
      let seekRevision: Int
    }

    private var input: OnyxiaAnimation?
    private var timer: Timer?
    private var command = ""
    private var seekRevision = 0
    private var looping = false
    private var playing = false
    private var playbackID = 0

    func load(_ input: OnyxiaAnimation, into view: LottieAnimationView) {
      self.input = input
      do {
        let animation = try LottieAnimation.from(data: Data(input.json.utf8))
        view.animation = animation
        DispatchQueue.main.async { [weak self] in self?.input?.onReady(animation.duration * 1000) }
      } catch {
        let message = error.localizedDescription
        DispatchQueue.main.async { [weak self] in self?.input?.onFailure(message) }
      }
    }

    func update(_ input: OnyxiaAnimation, view: LottieAnimationView) {
      self.input = input
      guard view.animation != nil, !input.command.isEmpty, command != input.command,
            let next = try? JSONDecoder().decode(Playback.self, from: Data(input.command.utf8))
      else { return }
      command = input.command
      view.animationSpeed = next.speed
      switch next.fit {
      case "cover": view.contentMode = .scaleAspectFill
      case "fill": view.contentMode = .scaleToFill
      default: view.contentMode = .scaleAspectFit
      }

      let moved = seekRevision != next.seekRevision
      let loopChanged = looping != next.loop
      looping = next.loop
      if playing && (!next.playing || moved || loopChanged) {
        stopReporting()
        view.pause()
      }
      if moved {
        seekRevision = next.seekRevision
        view.currentProgress = next.progress
      }
      if next.playing && !playing {
        playing = true
        let id = playbackID
        view.play(fromProgress: 0, toProgress: 1, loopMode: looping ? .loop : .playOnce) { [weak self] completed in
          DispatchQueue.main.async {
            guard let self, completed, self.playbackID == id else { return }
            self.stopReporting()
            self.input?.onEnded()
          }
        }
        let ticker = Timer(timeInterval: 1.0 / 30.0, repeats: true) { [weak self, weak view] _ in
          MainActor.assumeIsolated {
            guard let self, let view, self.playing else { return }
            self.input?.onProgress(view.realtimeAnimationProgress)
          }
        }
        timer = ticker
        RunLoop.main.add(ticker, forMode: .common)
      }
    }

    private func stopReporting() {
      playbackID += 1
      playing = false
      timer?.invalidate()
      timer = nil
    }

    func dispose(_ view: LottieAnimationView) {
      stopReporting()
      input = nil
      view.stop()
      view.animation = nil
    }
  }
}
