// Makes a smaller web copy of a video with macOS AVFoundation, at a set size and bitrate.
// The explainer on the site (gen.mjs FILM) was made with:
//   swift scripts/encode-video.swift <1080p master> startup-ventura/assets/video/<name>-720p.mp4 1280 720 1100 96
// That is 1280x720, H.264 High, about 1,100 kbps of video and 96 kbps of AAC sound, with the index
// at the front of the file so it starts playing before it has all arrived.
import AVFoundation
import Foundation

let args = CommandLine.arguments
guard args.count >= 6 else { print("usage: encode <in> <out> <width> <height> <videoKbps> [audioKbps]"); exit(2) }
let src = URL(fileURLWithPath: args[1]), dst = URL(fileURLWithPath: args[2])
let W = Int(args[3])!, H = Int(args[4])!, vk = Int(args[5])!, ak = args.count > 6 ? Int(args[6])! : 96
try? FileManager.default.removeItem(at: dst)
let asset = AVURLAsset(url: src)
let reader = try AVAssetReader(asset: asset)
let vTrack = asset.tracks(withMediaType: .video)[0]
let aTrack = asset.tracks(withMediaType: .audio).first
let vOut = AVAssetReaderTrackOutput(track: vTrack, outputSettings: [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange])
reader.add(vOut)
var aOut: AVAssetReaderTrackOutput? = nil
var rate = 44100.0, chans = 2
if let a = aTrack {
  if let fd = a.formatDescriptions.first, let asbd = CMAudioFormatDescriptionGetStreamBasicDescription(fd as! CMAudioFormatDescription)?.pointee { rate = asbd.mSampleRate; chans = Int(asbd.mChannelsPerFrame) }
  aOut = AVAssetReaderTrackOutput(track: a, outputSettings: [AVFormatIDKey: kAudioFormatLinearPCM, AVLinearPCMBitDepthKey: 16, AVLinearPCMIsFloatKey: false, AVLinearPCMIsBigEndianKey: false, AVLinearPCMIsNonInterleaved: false])
  reader.add(aOut!)
}
print("source", vTrack.naturalSize, vTrack.nominalFrameRate, "fps, audio", rate, chans)
let writer = try AVAssetWriter(outputURL: dst, fileType: .mp4)
writer.shouldOptimizeForNetworkUse = true
let vIn = AVAssetWriterInput(mediaType: .video, outputSettings: [
  AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: W, AVVideoHeightKey: H,
  AVVideoScalingModeKey: AVVideoScalingModeResizeAspect,
  AVVideoColorPropertiesKey: [AVVideoColorPrimariesKey: AVVideoColorPrimaries_ITU_R_709_2, AVVideoTransferFunctionKey: AVVideoTransferFunction_ITU_R_709_2, AVVideoYCbCrMatrixKey: AVVideoYCbCrMatrix_ITU_R_709_2],
  AVVideoCompressionPropertiesKey: [AVVideoAverageBitRateKey: vk * 1000, AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel, AVVideoMaxKeyFrameIntervalKey: 90, AVVideoH264EntropyModeKey: AVVideoH264EntropyModeCABAC, AVVideoExpectedSourceFrameRateKey: 30]
])
vIn.expectsMediaDataInRealTime = false
writer.add(vIn)
var aIn: AVAssetWriterInput? = nil
if aOut != nil {
  aIn = AVAssetWriterInput(mediaType: .audio, outputSettings: [AVFormatIDKey: kAudioFormatMPEG4AAC, AVNumberOfChannelsKey: min(chans, 2), AVSampleRateKey: rate, AVEncoderBitRateKey: ak * 1000])
  aIn!.expectsMediaDataInRealTime = false
  writer.add(aIn!)
}
guard reader.startReading() else { print("reader failed", String(describing: reader.error)); exit(1) }
guard writer.startWriting() else { print("writer failed", String(describing: writer.error)); exit(1) }
writer.startSession(atSourceTime: .zero)
let group = DispatchGroup()
func pump(_ input: AVAssetWriterInput, _ output: AVAssetReaderTrackOutput, _ label: String) {
  group.enter()
  var done = false
  input.requestMediaDataWhenReady(on: DispatchQueue(label: label)) {
    while !done && input.isReadyForMoreMediaData {
      if let buf = output.copyNextSampleBuffer(), input.append(buf) { continue }
      done = true
      input.markAsFinished()
      group.leave()
    }
  }
}
pump(vIn, vOut, "v")
if let a = aIn, let o = aOut { pump(a, o, "a") }
group.wait()
let sem = DispatchSemaphore(value: 0)
writer.finishWriting { sem.signal() }
sem.wait()
print(writer.status == .completed ? "ok" : "failed: \(String(describing: writer.error))", "reader", reader.status.rawValue, String(describing: reader.error))
