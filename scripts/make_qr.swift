// 접속 주소를 QR PNG로 만든다(macOS 기본 CoreImage, 외부 서비스·패키지 없음).
// 사용법: swift scripts/make_qr.swift <주소> <출력.png>
import AppKit
import CoreImage
import CoreImage.CIFilterBuiltins

let args = CommandLine.arguments
guard args.count == 3 else {
    FileHandle.standardError.write("사용법: make_qr.swift <주소> <출력.png>\n".data(using: .utf8)!)
    exit(2)
}

let filter = CIFilter.qrCodeGenerator()
filter.message = Data(args[1].utf8)
filter.correctionLevel = "M"
guard let code = filter.outputImage else { exit(1) }

// 모듈 1칸 = 24px, 흰 여백 4칸. 발표 화면에 크게 띄워도 선명하다.
let scaled = code.transformed(by: CGAffineTransform(scaleX: 24, y: 24))
let frame = scaled.extent.insetBy(dx: -96, dy: -96)
let canvas = scaled.composited(over: CIImage(color: .white).cropped(to: frame))
guard let cgImage = CIContext().createCGImage(canvas, from: frame),
      let png = NSBitmapImageRep(cgImage: cgImage).representation(using: .png, properties: [:])
else { exit(1) }
do { try png.write(to: URL(fileURLWithPath: args[2])) } catch { exit(1) }
