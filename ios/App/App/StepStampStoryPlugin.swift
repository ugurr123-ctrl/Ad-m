import Foundation
import UIKit
import AVFoundation
import Photos
import Capacitor

/// Local-only camera, photo export and system sharing. No network or social SDK.
@objc(StepStampStoryPlugin)
public class StepStampStoryPlugin: CAPPlugin, CAPBridgedPlugin, UIImagePickerControllerDelegate, UINavigationControllerDelegate {
    public let identifier = "StepStampStoryPlugin"
    public let jsName = "StepStampStory"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "capture", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "savePhoto", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "sharePhoto", returnType: CAPPluginReturnPromise)
    ]
    private var captureCall: CAPPluginCall?

    @objc public func capture(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard self.captureCall == nil else { call.reject("Camera already open"); return }
            guard UIImagePickerController.isSourceTypeAvailable(.camera) else { call.reject("Camera unavailable"); return }
            self.captureCall = call
            let show: (Bool) -> Void = { allowed in DispatchQueue.main.async {
                guard allowed else { self.captureCall = nil; call.reject("Camera permission denied"); return }
                guard let vc = self.bridge?.viewController, vc.presentedViewController == nil else {
                    self.captureCall = nil; call.reject("Camera unavailable"); return
                }
                let picker = UIImagePickerController()
                picker.sourceType = .camera
                picker.delegate = self
                picker.modalPresentationStyle = .fullScreen
                vc.present(picker, animated: true)
            } }
            switch AVCaptureDevice.authorizationStatus(for: .video) {
            case .authorized: show(true)
            case .notDetermined: AVCaptureDevice.requestAccess(for: .video, completionHandler: show)
            default: show(false)
            }
        }
    }
    public func imagePickerControllerDidCancel(_ picker: UIImagePickerController) {
        let call = captureCall
        captureCall = nil
        picker.dismiss(animated: true) { call?.resolve(["cancelled": true]) }
    }
    public func imagePickerController(_ picker: UIImagePickerController, didFinishPickingMediaWithInfo info: [UIImagePickerController.InfoKey: Any]) {
        let call = captureCall
        captureCall = nil
        guard let image = info[.originalImage] as? UIImage else {
            picker.dismiss(animated: true) { call?.reject("No photo") }; return
        }
        // Draw upright into a bounded image, removing source metadata.
        let scale = min(1, 2048 / max(image.size.width, image.size.height))
        let size = CGSize(width: max(1,image.size.width * scale),height: max(1,image.size.height * scale))
        let format = UIGraphicsImageRendererFormat(); format.scale = 1
        let rendered = UIGraphicsImageRenderer(size: size, format: format).image { _ in image.draw(in: CGRect(origin: .zero, size: size)) }
        let data = rendered.jpegData(compressionQuality: 0.85)
        picker.dismiss(animated: true) {
            guard let data = data else { call?.reject("Photo encoding failed"); return }
            call?.resolve(["cancelled":false, "base64":data.base64EncodedString()])
        }
    }
    private func imageData(_ call: CAPPluginCall) -> Data? {
        guard let encoded = call.getString("base64"), encoded.count <= 18000000,
              let d = Data(base64Encoded: encoded), UIImage(data: d) != nil else { call.reject("Invalid photo"); return nil }
        return d
    }
    @objc public func savePhoto(_ call: CAPPluginCall) {
        guard let data = imageData(call) else { return }
        let save: (PHAuthorizationStatus)->Void = { status in
            guard status == .authorized || status == .limited else { call.reject("Photos permission denied"); return }
            PHPhotoLibrary.shared().performChanges({
                PHAssetCreationRequest.forAsset().addResource(with: .photo, data: data, options: nil)
            }) { ok, error in
                DispatchQueue.main.async {
                    if ok { call.resolve(["saved":true]) } else { call.reject(error?.localizedDescription ?? "Photo save failed") }
                }
            }
        }
        let status = PHPhotoLibrary.authorizationStatus(for: .addOnly)
        if status == .notDetermined { PHPhotoLibrary.requestAuthorization(for: .addOnly, handler: save) } else { save(status) }
    }
    @objc public func sharePhoto(_ call: CAPPluginCall) {
        guard let data = imageData(call) else { return }
        DispatchQueue.main.async {
            guard let vc = self.bridge?.viewController, vc.presentedViewController == nil else { call.reject("Share unavailable"); return }
            let directory = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory:true)
            let url = directory.appendingPathComponent("StepStamp-Story.png")
            do {
                try FileManager.default.createDirectory(at: directory, withIntermediateDirectories:true)
                try data.write(to:url, options:.atomic)
            } catch { try? FileManager.default.removeItem(at:directory); call.reject("Share image unavailable"); return }
            let controller = UIActivityViewController(activityItems:[url], applicationActivities:nil)
            controller.popoverPresentationController?.sourceView = vc.view
            controller.popoverPresentationController?.sourceRect = CGRect(x:vc.view.bounds.midX,y:vc.view.bounds.midY,width:1,height:1)
            controller.completionWithItemsHandler = { _, completed, _, error in
                try? FileManager.default.removeItem(at:directory)
                if let error = error { call.reject(error.localizedDescription) } else { call.resolve(["completed":completed]) }
            }
            vc.present(controller, animated:true)
        }
    }
}
