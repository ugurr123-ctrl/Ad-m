import Foundation
import Capacitor
import CoreMotion

@objc(StepStampMotionPlugin)
public class StepStampMotionPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "StepStampMotionPlugin"
    public let jsName = "StepStampMotion"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "requestSteps", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "readSteps", returnType: CAPPluginReturnPromise)
    ]
    private let pedometer = CMPedometer()

    private func accessStatus() -> String {
        guard CMPedometer.isStepCountingAvailable() else { return "unavailable" }
        switch CMPedometer.authorizationStatus() {
        case .authorized: return "authorized"
        case .denied: return "denied"
        case .restricted: return "restricted"
        case .notDetermined: return "notDetermined"
        @unknown default: return "unavailable"
        }
    }
    @objc public func status(_ call: CAPPluginCall) {
        call.resolve(["status": accessStatus()])
    }
    @objc public func requestSteps(_ call: CAPPluginCall) {
        query(call, requestPermission: true)
    }
    @objc public func readSteps(_ call: CAPPluginCall) {
        query(call, requestPermission: false)
    }
    private func query(_ call: CAPPluginCall, requestPermission: Bool) {
        DispatchQueue.main.async {
            let initial = self.accessStatus()
            guard initial == "authorized" || (requestPermission && initial == "notDetermined") else {
                call.resolve(["status": initial, "readings": []])
                return
            }
            let now = Date()
            var calendar = Calendar(identifier: .gregorian)
            calendar.timeZone = .current
            let today = calendar.startOfDay(for: now)
            let formatter = DateFormatter()
            formatter.calendar = calendar
            formatter.timeZone = calendar.timeZone
            formatter.locale = Locale(identifier: "en_US_POSIX")
            formatter.dateFormat = "yyyy-MM-dd"
            // Query at most six prior days, within CoreMotion's seven-day history.
            // Refresh yesterday as well: a cached prior day may have been read before midnight.
            let offsets = Array(0...(requestPermission ? 6 : 1))
            var readings: [[String: Any]] = []
            func next(_ index: Int) {
                guard index < offsets.count else {
                    let status = self.accessStatus()
                    call.resolve(["status": status == "authorized" && readings.isEmpty ? "error" : status,
                                  "readings": status == "authorized" ? readings : []])
                    return
                }
                let offset = offsets[index]
                guard let begin = calendar.date(byAdding: .day, value: -offset, to: today),
                      let nextDay = calendar.date(byAdding: .day, value: 1, to: begin) else {
                    next(index + 1); return
                }
                let end = min(now, nextDay)
                if end <= begin || begin < now.addingTimeInterval(-7 * 86400) { next(index + 1); return }
                self.pedometer.queryPedometerData(from: begin, to: end) { data, error in
                    DispatchQueue.main.async {
                        let status = self.accessStatus()
                        guard status == "authorized" else {
                            call.resolve(["status": status, "readings": []]); return
                        }
                        if let data = data, error == nil {
                            readings.append(["day": formatter.string(from: begin),
                                             "steps": data.numberOfSteps.intValue,
                                             "measuredAt": end.timeIntervalSince1970 * 1000])
                        } else if offset == 0 {
                            // Do not silently claim current-day success when today's query fails.
                            call.resolve(["status": "error", "readings": []]); return
                        }
                        next(index + 1)
                    }
                }
            }
            next(0)
        }
    }
}
