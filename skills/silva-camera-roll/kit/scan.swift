// Looks at every photo and video in a camera backup with Apple's on-device Vision. Nothing leaves the Mac.
// scan <backup dir> <out.jsonl>   Resumable: files already in the output are skipped.
import Foundation
import Vision
import ImageIO
import AVFoundation
let B = CommandLine.arguments[1], out = CommandLine.arguments[2], fm = FileManager.default
var done = Set<String>()
if let s = try? String(contentsOfFile: out, encoding: .utf8) {
  for l in s.split(separator: "\n") { if let d = try? JSONSerialization.jsonObject(with: Data(l.utf8)) as? [String: Any], let f = d["file"] as? String { done.insert(f) } }
} else { fm.createFile(atPath: out, contents: nil) }
let fh = FileHandle(forWritingAtPath: out)!; fh.seekToEndOfFile(); let lock = NSLock()
let all = fm.enumerator(atPath: B + "/DCIM")!.compactMap { $0 as? String }.filter { !($0 as NSString).lastPathComponent.hasPrefix(".") }.map { "DCIM/" + $0 }
func ext(_ f: String) -> String { (f as NSString).pathExtension.lowercased() }
func stem(_ f: String) -> String { (f as NSString).deletingPathExtension }
let photos = all.filter { ["heic", "heif", "jpg", "jpeg", "dng"].contains(ext($0)) }
let photoStems = Set(photos.map(stem)), movStems = Set(all.filter { ext($0) == "mov" }.map(stem))
let videos = all.filter { ["mov", "mp4"].contains(ext($0)) && !photoStems.contains(stem($0)) }
let df = DateFormatter(); df.dateFormat = "yyyy-MM-dd HH:mm:ss"; df.locale = Locale(identifier: "en_US_POSIX")
func r3(_ x: Double) -> Double { (x * 1000).rounded() / 1000 }

func look(_ im: CGImage) -> [String: Any] {
  let a = VNCalculateImageAestheticsScoresRequest(), fa = VNDetectFaceRectanglesRequest(), hu = VNDetectHumanRectanglesRequest()
  let sa = VNGenerateAttentionBasedSaliencyImageRequest(), ho = VNDetectHorizonRequest(), cl = VNClassifyImageRequest(), fp = VNGenerateImageFeaturePrintRequest()
  hu.upperBodyOnly = false
  try? VNImageRequestHandler(cgImage: im).perform([a, fa, hu, sa, ho, cl, fp])
  var d: [String: Any] = ["w": im.width, "h": im.height]
  if let o = a.results?.first { d["score"] = r3(Double(o.overallScore)); d["utility"] = o.isUtility }
  // Boxes are [x, y from top, w, h], 0 to 1.
  func box(_ r: CGRect) -> [Double] { [r3(r.minX), r3(1 - r.maxY), r3(r.width), r3(r.height)] }
  d["faces"] = (fa.results ?? []).map { box($0.boundingBox) }
  d["people"] = (hu.results ?? []).map { box($0.boundingBox) }
  if let s = (sa.results?.first as? VNSaliencyImageObservation)?.salientObjects, !s.isEmpty { d["subject"] = box(s.map { $0.boundingBox }.reduce(s[0].boundingBox) { $0.union($1) }) }
  if let h = ho.results?.first { d["tilt"] = r3(Double(h.angle) * 180 / .pi) }
  d["tags"] = (cl.results ?? []).filter { $0.hasMinimumPrecision(0.7, forRecall: 0.1) || $0.confidence > 0.5 }.prefix(14).map { $0.identifier }
  if let p = fp.results?.first as? VNFeaturePrintObservation { d["print"] = p.data.base64EncodedString() }
  return d
}
func write(_ d: [String: Any]) {
  guard var l = try? JSONSerialization.data(withJSONObject: d, options: [.sortedKeys]) else { return }
  l.append(10); lock.lock(); fh.write(l); lock.unlock()
}
let todoP = photos.filter { !done.contains($0) }.sorted(), todoV = videos.filter { !done.contains($0) }.sorted()
print("to look at:", todoP.count, "photos,", todoV.count, "videos"); fflush(stdout)
let q = OperationQueue(); q.maxConcurrentOperationCount = 6
for f in todoP { q.addOperation { autoreleasepool {
  guard let src = CGImageSourceCreateWithURL(URL(fileURLWithPath: B + "/" + f) as CFURL, nil),
        let p = CGImageSourceCopyPropertiesAtIndex(src, 0, nil) as? [CFString: Any],
        let im = CGImageSourceCreateThumbnailAtIndex(src, 0, [kCGImageSourceCreateThumbnailFromImageAlways: true, kCGImageSourceThumbnailMaxPixelSize: 768, kCGImageSourceCreateThumbnailWithTransform: true] as CFDictionary) else { write(["file": f, "error": "unreadable"]); return }
  let ex = p[kCGImagePropertyExifDictionary] as? [CFString: Any] ?? [:], g = p[kCGImagePropertyGPSDictionary] as? [CFString: Any] ?? [:], t = p[kCGImagePropertyTIFFDictionary] as? [CFString: Any] ?? [:]
  var d = look(im); d["file"] = f; d["kind"] = "photo"; d["live"] = movStems.contains(stem(f))
  d["px"] = max(p[kCGImagePropertyPixelWidth] as? Int ?? 0, p[kCGImagePropertyPixelHeight] as? Int ?? 0)
  if let s = ex[kCGImagePropertyExifDateTimeOriginal] as? String { d["taken"] = s.prefix(10).replacingOccurrences(of: ":", with: "-") + s.dropFirst(10) }
  if let a = g[kCGImagePropertyGPSLatitude] as? Double, let o = g[kCGImagePropertyGPSLongitude] as? Double {
    d["lat"] = r3(a * ((g[kCGImagePropertyGPSLatitudeRef] as? String) == "S" ? -1 : 1)); d["lon"] = r3(o * ((g[kCGImagePropertyGPSLongitudeRef] as? String) == "W" ? -1 : 1)) }
  d["camera"] = (t[kCGImagePropertyTIFFModel] as? String) ?? ""
  write(d) } } }
q.waitUntilAllOperationsAreFinished(); print("photos done"); fflush(stdout)
q.maxConcurrentOperationCount = 3
for f in todoV { q.addOperation { autoreleasepool {
  let as_ = AVURLAsset(url: URL(fileURLWithPath: B + "/" + f)), sec = as_.duration.seconds
  guard sec.isFinite, sec > 0.5 else { write(["file": f, "error": "unreadable"]); return }
  let g = AVAssetImageGenerator(asset: as_); g.appliesPreferredTrackTransform = true; g.maximumSize = CGSize(width: 768, height: 768)
  let ts = sec < 6 ? [0.2, 0.5, 0.8] : [0.1, 0.3, 0.5, 0.7, 0.9]
  let looks = ts.compactMap { x in (try? g.copyCGImage(at: CMTime(seconds: sec * x, preferredTimescale: 600), actualTime: nil)).map { (x * sec, look($0)) } }
  guard let best = looks.max(by: { ($0.1["score"] as? Double ?? -9) < ($1.1["score"] as? Double ?? -9) }) else { write(["file": f, "error": "no frames"]); return }
  var d = best.1; d["file"] = f; d["kind"] = "video"; d["seconds"] = r3(sec); d["bestAt"] = r3(best.0)
  d["anyPeople"] = looks.map { max(($0.1["faces"] as? [Any])?.count ?? 0, ($0.1["people"] as? [Any])?.count ?? 0) }.max() ?? 0
  d["sound"] = !as_.tracks(withMediaType: .audio).isEmpty
  if let c = as_.metadata.first(where: { $0.commonKey == .commonKeyCreationDate })?.stringValue { d["taken"] = String(c.prefix(19)).replacingOccurrences(of: "T", with: " ") }
  if let l = as_.metadata.first(where: { $0.identifier == .quickTimeMetadataLocationISO6709 })?.stringValue,
     let m = l.range(of: #"^([+-][0-9.]+)([+-][0-9.]+)"#, options: .regularExpression) {
    let s = String(l[m]); if let i = s.dropFirst().firstIndex(where: { $0 == "+" || $0 == "-" }) { d["lat"] = r3(Double(s[..<i]) ?? 0); d["lon"] = r3(Double(s[i...]) ?? 0) } }
  write(d) } } }
q.waitUntilAllOperationsAreFinished(); print("videos done")
