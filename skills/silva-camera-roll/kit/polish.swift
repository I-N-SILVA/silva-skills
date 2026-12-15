// polish <in> <out.jpg> [strength 0..1]
// Apple's own auto-enhance (the one Photos uses: exposure, white balance, shadows, vibrance), blended at `strength`.
// No red-eye pass, no crop. Output is sRGB JPEG at 95.
import CoreImage
import Foundation
let a = CommandLine.arguments
guard a.count >= 3, let src = CIImage(contentsOf: URL(fileURLWithPath: a[1]), options: [.applyOrientationProperty: true]) else {
    FileHandle.standardError.write("usage: polish <in> <out.jpg> [strength]\n".data(using: .utf8)!); exit(2)
}
let k = a.count > 3 ? Double(a[3]) ?? 1 : 1
var img = src
for f in src.autoAdjustmentFilters(options: [.redEye: false, .crop: false]) {
    f.setValue(img, forKey: kCIInputImageKey); img = f.outputImage ?? img
}
if k < 1 {
    let m = CIFilter(name: "CIDissolveTransition")!
    m.setValue(src, forKey: kCIInputImageKey); m.setValue(img, forKey: kCIInputTargetImageKey); m.setValue(k, forKey: kCIInputTimeKey)
    img = m.outputImage!.cropped(to: src.extent)
}
let cs = CGColorSpace(name: CGColorSpace.sRGB)!
try CIContext().writeJPEGRepresentation(of: img, to: URL(fileURLWithPath: a[2]), colorSpace: cs,
    options: [kCGImageDestinationLossyCompressionQuality as CIImageRepresentationOption: 0.95])
