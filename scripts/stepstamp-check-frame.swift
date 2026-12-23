import Foundation
import CoreGraphics
import ImageIO
guard CommandLine.arguments.count==2,
  let source=CGImageSourceCreateWithURL(URL(fileURLWithPath:CommandLine.arguments[1]) as CFURL,nil),
  let image=CGImageSourceCreateImageAtIndex(source,0,nil) else { exit(1) }
let width=96, height=128
var pixels=[UInt8](repeating:0,count:width*height*4)
let draw=pixels.withUnsafeMutableBytes { buf -> Bool in
  guard let ctx=CGContext(data:buf.baseAddress,width:width,height:height,bitsPerComponent:8,bytesPerRow:width*4,space:CGColorSpaceCreateDeviceRGB(),bitmapInfo:CGImageAlphaInfo.premultipliedLast.rawValue) else { return false }
  ctx.interpolationQuality = .medium
  ctx.draw(image,in:CGRect(x:0,y:0,width:width,height:height))
  return true
}
guard draw else { exit(1) }
var count=0
var tones=Set<Int>()
for y in 15..<113 { for x in 2..<94 {
  let i=(y*width+x)*4
  let r=Int(pixels[i]), g=Int(pixels[i+1]), b=Int(pixels[i+2])
  if min(r,min(g,b))<190 { count+=1 }
  tones.insert((r>>3)*1024+(g>>3)*32+(b>>3))
}}
print("Content pixels: \(count); color bins: \(tones.count)")
exit(count>=95 && tones.count>=32 ? 0 : 1)

