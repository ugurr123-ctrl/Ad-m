import Foundation
import Capacitor
import CoreMotion
import WidgetKit

@objc(StepStampWidgetPlugin)
public final class StepStampWidgetPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "StepStampWidgetPlugin"
    public let jsName = "StepStampWidget"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setEnabled", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "refresh", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "clear", returnType: CAPPluginReturnPromise)
    ]
    private let pedometer = CMPedometer()
    private let suite = "group.com.ugurbilgin.stepstamp"
    private let enabledKey = "widget.enabled"
    private let snapshotKey = "widget.snapshot"
    private var generation = 0
    private var lastReload = Date.distantPast

    private func defaults() -> UserDefaults? {
        guard FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: suite) != nil else { return nil }
        return UserDefaults(suiteName: suite)
    }
    private var motionAuthorized: Bool {
        CMPedometer.isStepCountingAvailable() && CMPedometer.authorizationStatus() == .authorized
    }
    private func reload(force: Bool = false) {
        let now = Date()
        // Respect WidgetKit's refresh budget. Consent changes are reloaded immediately.
        if force || now.timeIntervalSince(lastReload) >= 300 {
            lastReload = now
            WidgetCenter.shared.reloadTimelines(ofKind: "StepStampSteps")
        }
    }
    private func clearSnapshot(_ defaults: UserDefaults, force: Bool = false) {
        let existed = defaults.object(forKey: snapshotKey) != nil
        defaults.removeObject(forKey: snapshotKey)
        if existed || force { reload(force: true) }
    }
    @objc public func status(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let defaults = self.defaults() else { call.reject("Widget app group unavailable"); return }
            if !self.motionAuthorized { self.generation += 1; self.clearSnapshot(defaults) }
            call.resolve(["enabled": defaults.bool(forKey: self.enabledKey), "motionAuthorized": self.motionAuthorized])
        }
    }
    @objc public func setEnabled(_ call: CAPPluginCall) {
        guard let enabled = call.getBool("enabled") else { call.reject("Missing consent"); return }
        DispatchQueue.main.async {
            guard let defaults = self.defaults() else { call.reject("Widget app group unavailable"); return }
            self.generation += 1
            defaults.set(enabled, forKey: self.enabledKey)
            self.clearSnapshot(defaults, force: true)
            call.resolve(["enabled": enabled, "motionAuthorized": self.motionAuthorized])
        }
    }
    @objc public func clear(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let defaults = self.defaults() else { call.reject("Widget app group unavailable"); return }
            self.generation += 1
            self.clearSnapshot(defaults)
            call.resolve()
        }
    }
    @objc public func refresh(_ call: CAPPluginCall) {
        guard let goal = call.getInt("goal"), (1...100000).contains(goal) else {
            call.reject("Invalid goal"); return
        }
        DispatchQueue.main.async {
            guard let defaults = self.defaults() else { call.reject("Widget app group unavailable"); return }
            self.generation += 1
            let token = self.generation
            guard defaults.bool(forKey: self.enabledKey), self.motionAuthorized else {
                self.clearSnapshot(defaults); call.resolve(); return
            }
            // Query native Core Motion, not JavaScript or HealthKit, and share only today's total locally.
            let now = Date()
            var calendar = Calendar(identifier: .gregorian)
            calendar.timeZone = .current
            let start = calendar.startOfDay(for: now)
            guard now > start else { self.clearSnapshot(defaults); call.resolve(); return }
            self.pedometer.queryPedometerData(from: start, to: now) { data, error in
                DispatchQueue.main.async {
                    guard token == self.generation else { call.resolve(); return }
                    guard defaults.bool(forKey: self.enabledKey), self.motionAuthorized,
                          calendar.isDate(now, inSameDayAs: Date()),
                          error == nil, let steps = data?.numberOfSteps.intValue, steps >= 0 else {
                        self.clearSnapshot(defaults); call.resolve(); return
                    }
                    let hadData = defaults.object(forKey: self.snapshotKey) != nil
                    defaults.set(["steps": steps, "goal": goal, "measuredAt": now.timeIntervalSince1970], forKey: self.snapshotKey)
                    self.reload(force: !hadData)
                    call.resolve()
                }
            }
        }
    }
}
