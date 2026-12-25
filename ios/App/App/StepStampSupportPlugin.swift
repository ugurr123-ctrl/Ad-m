import Foundation
import UIKit
import MessageUI
import Capacitor

@objc(StepStampSupportPlugin)
public class StepStampSupportPlugin: CAPPlugin, CAPBridgedPlugin, MFMailComposeViewControllerDelegate {
    public let identifier = "StepStampSupportPlugin"
    public let jsName = "StepStampSupport"
    public let pluginMethods: [CAPPluginMethod] = [CAPPluginMethod(name: "compose", returnType: CAPPluginReturnPromise)]
    private var pending: CAPPluginCall?
    // Configured support mailbox; never auto-attach account, health or location data.
    private let mailbox = "partyboxsup@gmail.com"
    @objc public func compose(_ call: CAPPluginCall) {
        let body = call.getString("message") ?? ""
        guard !body.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty, body.count <= 3000 else {
            call.reject("Invalid support message"); return
        }
        DispatchQueue.main.async {
            guard self.pending == nil, let presenter = self.bridge?.viewController, presenter.presentedViewController == nil else {
                call.resolve(["result":"busy"]); return
            }
            if MFMailComposeViewController.canSendMail() {
                self.pending = call
                let composer = MFMailComposeViewController()
                composer.mailComposeDelegate = self
                composer.setToRecipients([self.mailbox])
                composer.setSubject("StepStamp Support")
                composer.setMessageBody(body, isHTML:false)
                presenter.present(composer, animated:true)
            } else {
                var components = URLComponents()
                components.scheme = "mailto"
                components.path = self.mailbox
                components.queryItems = [URLQueryItem(name:"subject",value:"StepStamp Support"), URLQueryItem(name:"body",value:body)]
                guard let url = components.url else { call.resolve(["result":"unavailable"]); return }
                UIApplication.shared.open(url, options:[:]) { opened in call.resolve(["result":opened ? "opened" : "unavailable"]) }
            }
        }
    }
    public func mailComposeController(_ controller: MFMailComposeViewController, didFinishWith result: MFMailComposeResult, error: Error?) {
        let call = pending
        pending = nil
        controller.dismiss(animated:true) {
            if error != nil { call?.resolve(["result":"failed"]); return }
            switch result {
            case .sent: call?.resolve(["result":"sent"])
            case .saved: call?.resolve(["result":"saved"])
            case .cancelled: call?.resolve(["result":"cancelled"])
            case .failed: call?.resolve(["result":"failed"])
            @unknown default: call?.resolve(["result":"failed"])
            }
        }
    }
}
