// personmask <in> <mask.png> [grow px]
// White where a person is (Apple Vision, accurate), grown a little so the inpaint takes some background with it.
// Prints the share of the frame that is person, so the caller can refuse a shot where the person IS the photo.
import CoreImage
import Foundation
import Vision
let a = CommandLine.arguments
guard a.count >= 3, let src = CIImage(contentsOf: URL(fileURLWithPath: a[1]), options: [.applyOrientationProperty: true]) else {
    FileHandle.standardError.write("usage: personmask <in> <mask.png> [grow]\n".data(using: .utf8)!); exit(2)
}
let grow = a.count > 3 ? Double(a[3]) ?? 18 : 18
let req = VNGeneratePersonSegmentationRequest(); req.qualityLevel = .accurate; req.outputPixelFormat = kCVPixelFormatType_OneComponent8
try VNImageRequestHandler(ciImage: src).perform([req])
guard let buf = req.results?.first?.pixelBuffer else { print("0.0"); exit(0) }
var m = CIImage(cvPixelBuffer: buf)
m = m.transformed(by: CGAffineTransform(scaleX: src.extent.width / m.extent.width, y: src.extent.height / m.extent.height))
// threshold, then add whole-body boxes (segmentation alone can miss a body and leave a headless figure)
m = m.applyingFilter("CIColorThreshold", parameters: ["inputThreshold": 0.35])
let hb = VNDetectHumanRectanglesRequest(); hb.upperBodyOnly = false
try VNImageRequestHandler(ciImage: src).perform([hb])
for o in hb.results ?? [] where o.confidence > 0.3 {
    let r = VNImageRectForNormalizedRect(o.boundingBox, Int(src.extent.width), Int(src.extent.height))
    m = CIImage(color: .white).cropped(to: r.insetBy(dx: -r.width * 0.08, dy: -r.height * 0.05)).composited(over: m)
}
m = m.cropped(to: src.extent)
m = m.applyingFilter("CIMorphologyMaximum", parameters: ["inputRadius": grow]).cropped(to: src.extent)
let ctx = CIContext()
let cs = CGColorSpaceCreateDeviceGray()
try ctx.writePNGRepresentation(of: m, to: URL(fileURLWithPath: a[2]), format: .L8, colorSpace: cs)
// coverage
var sum = 0.0
let small = m.transformed(by: CGAffineTransform(scaleX: 200 / src.extent.width, y: 200 / src.extent.height))
var px = [UInt8](repeating: 0, count: 200 * 200)
ctx.render(small, toBitmap: &px, rowBytes: 200, bounds: CGRect(x: 0, y: 0, width: 200, height: 200), format: .L8, colorSpace: cs)
for p in px { sum += Double(p) / 255 }
print(String(format: "%.3f", sum / Double(px.count)))
