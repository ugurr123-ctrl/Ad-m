import Foundation
import Capacitor
import UIKit
import UserNotifications

@objc(StepStampNotificationPlugin)
public class StepStampNotificationPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "StepStampNotificationPlugin"
    public let jsName = "StepStampNotifications"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "requestPermission", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "scheduleDaily", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "scheduleTest", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "cancel", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "openSettings", returnType: CAPPluginReturnPromise)
    ]
    private let center = UNUserNotificationCenter.current()
    private let prefix = "stepstamp.local."
    private let slots = ["morning", "evening", "test"]

    private func authorization(_ status: UNAuthorizationStatus) -> String {
        switch status {
        case .notDetermined: return "notDetermined"
        case .denied: return "denied"
        case .authorized: return "authorized"
        case .provisional, .ephemeral: return "provisional"
        @unknown default: return "unknown"
        }
    }
    private func snapshot(_ call: CAPPluginCall) {
        center.getNotificationSettings { settings in
            self.center.getPendingNotificationRequests { requests in
                var daily: [String: Any] = [:]
                for slot in ["morning", "evening"] {
                    if let request = requests.first(where: { $0.identifier == self.prefix + slot }),
                       let trigger = request.trigger as? UNCalendarNotificationTrigger,
                       trigger.repeats,
                       let hour = trigger.dateComponents.hour,
                       let minute = trigger.dateComponents.minute {
                        daily[slot] = ["hour": hour, "minute": minute]
                    }
                }
                let testPending = requests.contains { $0.identifier == self.prefix + "test" }
                call.resolve(["permission": self.authorization(settings.authorizationStatus),
                              "alertsEnabled": settings.alertSetting == .enabled,
                              "daily": daily, "testPending": testPending])
            }
        }
    }
    @objc public func status(_ call: CAPPluginCall) { snapshot(call) }

    @objc public func requestPermission(_ call: CAPPluginCall) {
        // Invoked only from the user's explicit enable action.
        center.requestAuthorization(options: [.alert, .sound]) { _, error in
            if let error = error { call.reject(error.localizedDescription); return }
            self.snapshot(call)
        }
    }
    private func content(_ language: String, _ slot: String) -> UNMutableNotificationContent {
        let result = UNMutableNotificationContent()
        result.title = "StepStamp"
        let copy: [String: [String]] = [
            "tr": ["Bugün kendine küçük bir yürüyüş molası ayır.", "Günü kendine iyi gelecek küçük bir adımla bitir.", "Hatırlatma testi. Bildirimler cihazında çalışır."],
            "en": ["Make some time for a little walk today.", "End your day with a small step for yourself.", "Reminder test. Notifications run on your device."],
            "de": ["Nimm dir heute Zeit für einen kleinen Spaziergang.", "Beende den Tag mit einem kleinen Schritt für dich.", "Erinnerungstest auf deinem Gerät."],
            "fr": ["Prends un moment pour une petite promenade.", "Termine ta journée par un petit pas pour toi.", "Test de rappel sur ton appareil."],
            "es": ["Dedica un momento a un breve paseo.", "Termina el día con un pequeño paso para ti.", "Prueba de recordatorio en tu dispositivo."],
            "it": ["Prenditi un momento per una breve passeggiata.", "Concludi la giornata con un piccolo passo per te.", "Test del promemoria sul tuo dispositivo."],
            "ru": ["Найди время для короткой прогулки сегодня.", "Заверши день небольшим шагом для себя.", "Проверка напоминаний на устройстве."],
            "ar": ["خصص بعض الوقت لنزهة قصيرة اليوم.", "اختم يومك بخطوة صغيرة لنفسك.", "اختبار التذكير على جهازك."]
        ]
        result.body = (copy[language] ?? copy["en"]!)[slot == "test" ? 2 : slot == "evening" ? 1 : 0]
        result.sound = .default
        return result
    }
    private func schedule(_ call: CAPPluginCall, slot: String, trigger: UNNotificationTrigger) {
        center.getNotificationSettings { settings in
            let permission = self.authorization(settings.authorizationStatus)
            guard permission == "authorized" || permission == "provisional" else {
                self.snapshot(call)
                return
            }
            let request = UNNotificationRequest(identifier: self.prefix + slot,
                                                content: self.content(call.getString("language") ?? "en", slot),
                                                trigger: trigger)
            // Scheduling under the same identifier replaces only this reminder.
            self.center.add(request) { error in
                if let error = error { call.reject(error.localizedDescription); return }
                self.snapshot(call)
            }
        }
    }
    @objc public func scheduleDaily(_ call: CAPPluginCall) {
        guard let slot = call.getString("slot"), ["morning", "evening"].contains(slot),
              let hour = call.getInt("hour"), (0...23).contains(hour),
              let minute = call.getInt("minute"), (0...59).contains(minute) else {
            call.reject("Invalid daily reminder"); return
        }
        var components = DateComponents()
        components.hour = hour
        components.minute = minute
        schedule(call, slot: slot, trigger: UNCalendarNotificationTrigger(dateMatching: components, repeats: true))
    }
    @objc public func scheduleTest(_ call: CAPPluginCall) {
        schedule(call, slot: "test", trigger: UNTimeIntervalNotificationTrigger(timeInterval: 10, repeats: false))
    }
    @objc public func cancel(_ call: CAPPluginCall) {
        guard let slot = call.getString("slot"), slots.contains(slot) else {
            call.reject("Invalid reminder ID"); return
        }
        center.removePendingNotificationRequests(withIdentifiers: [prefix + slot])
        center.removeDeliveredNotifications(withIdentifiers: [prefix + slot])
        snapshot(call)
    }
    @objc public func openSettings(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let url = URL(string: UIApplication.openSettingsURLString) else {
                call.resolve(["opened": false]); return
            }
            UIApplication.shared.open(url, options: [:]) { opened in call.resolve(["opened": opened]) }
        }
    }
}
