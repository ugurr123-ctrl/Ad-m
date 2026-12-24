import Foundation
import Capacitor
import HealthKit

/// A read-only bridge. HealthKit intentionally hides read authorization decisions:
/// a successful request is not proof that the user granted access.
@objc(StepStampHealthPlugin)
public class StepStampHealthPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "StepStampHealthPlugin"
    public let jsName = "StepStampHealth"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "requestHealth", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "readHealth", returnType: CAPPluginReturnPromise)
    ]
    private let store = HKHealthStore()
    private struct Metric {
        let field: String
        let identifier: HKQuantityTypeIdentifier
        let unit: HKUnit
        let options: HKStatisticsOptions
    }

    private var metrics: [Metric] {
        let bpm = HKUnit.count().unitDivided(by: .minute())
        return [
            Metric(field: "steps", identifier: .stepCount, unit: .count(), options: .cumulativeSum),
            Metric(field: "distanceM", identifier: .distanceWalkingRunning, unit: .meter(), options: .cumulativeSum),
            Metric(field: "activeCalories", identifier: .activeEnergyBurned, unit: .kilocalorie(), options: .cumulativeSum),
            Metric(field: "dietaryCalories", identifier: .dietaryEnergyConsumed, unit: .kilocalorie(), options: .cumulativeSum),
            Metric(field: "exerciseMinutes", identifier: .appleExerciseTime, unit: .minute(), options: .cumulativeSum),
            Metric(field: "flights", identifier: .flightsClimbed, unit: .count(), options: .cumulativeSum),
            Metric(field: "avgBpm", identifier: .heartRate, unit: bpm, options: [.discreteAverage, .discreteMin, .discreteMax]),
            Metric(field: "restingBpm", identifier: .restingHeartRate, unit: bpm, options: .discreteAverage)
        ]
    }
    private var readTypes: Set<HKObjectType> {
        var types = Set<HKObjectType>()
        for metric in metrics {
            if let type = HKObjectType.quantityType(forIdentifier: metric.identifier) { types.insert(type) }
        }
        for identifier in [HKQuantityTypeIdentifier.bodyMass, .height] {
            if let type = HKObjectType.quantityType(forIdentifier: identifier) { types.insert(type) }
        }
        if let sleep = HKObjectType.categoryType(forIdentifier: .sleepAnalysis) { types.insert(sleep) }
        types.insert(HKObjectType.workoutType())
        return types
    }

    @objc public func requestHealth(_ call: CAPPluginCall) {
        guard HKHealthStore.isHealthDataAvailable() else { call.resolve(["status": "unavailable"]); return }
        DispatchQueue.main.async {
            self.store.requestAuthorization(toShare: [], read: self.readTypes) { ok, error in
                DispatchQueue.main.async {
                    guard ok, error == nil else { call.resolve(["status": "error"]); return }
                    self.snapshot(call)
                }
            }
        }
    }

    @objc public func readHealth(_ call: CAPPluginCall) {
        guard HKHealthStore.isHealthDataAvailable() else { call.resolve(["status": "unavailable"]); return }
        store.getRequestStatusForAuthorization(toShare: [], read: readTypes) { status, error in
            DispatchQueue.main.async {
                guard error == nil else { call.resolve(["status": "error"]); return }
                switch status {
                case .unnecessary: self.snapshot(call)
                case .shouldRequest: call.resolve(["status": "notDetermined"])
                default: call.resolve(["status": "error"])
                }
            }
        }
    }

    /// All collection result mutations occur on the main queue.
    private func snapshot(_ call: CAPPluginCall) {
        let now = Date()
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = .current
        let today = calendar.startOfDay(for: now)
        guard let first = calendar.date(byAdding: .day, value: -29, to: today) else {
            call.resolve(["status": "error"]); return
        }
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.calendar = calendar
        formatter.timeZone = calendar.timeZone
        formatter.dateFormat = "yyyy-MM-dd"
        let iso = ISO8601DateFormatter()
        let null = NSNull()
        let fields = metrics.map { $0.field } + ["minBpm", "maxBpm", "sleepHours", "sleepStart", "sleepEnd"]
        let starts = (0..<30).compactMap { calendar.date(byAdding: .day, value: $0, to: first) }
        var days: [String: [String: Any]] = [:]
        for date in starts {
            let key = formatter.string(from: date)
            var row = Dictionary(uniqueKeysWithValues: fields.map { ($0, null as Any) })
            row["day"] = key
            days[key] = row
        }
        var latestWeightKg: Any = null
        var latestWeightAt: Any = null
        var heightCm: Any = null
        var workouts: [[String: Any]] = []
        var successfulQueries = 0
        let group = DispatchGroup()
        let predicate = HKQuery.predicateForSamples(withStart: first, end: now, options: .strictStartDate)

        // HealthKit's aggregate statistics, rather than summing raw source rows,
        // avoid counting duplicate overlapping phone/watch step or energy samples.
        for metric in metrics {
            guard let type = HKObjectType.quantityType(forIdentifier: metric.identifier) else { continue }
            group.enter()
            let query = HKStatisticsCollectionQuery(quantityType: type, quantitySamplePredicate: predicate,
                options: metric.options, anchorDate: today, intervalComponents: DateComponents(day: 1))
            query.initialResultsHandler = { _, collection, error in
                DispatchQueue.main.async {
                    defer { group.leave() }
                    guard error == nil, let result = collection else { return }
                    successfulQueries += 1
                    result.enumerateStatistics(from: first, to: now) { stats, _ in
                        let key = formatter.string(from: stats.startDate)
                        let q = metric.options.contains(.cumulativeSum) ? stats.sumQuantity() : stats.averageQuantity()
                        if let value = q?.doubleValue(for: metric.unit), value.isFinite, value >= 0 {
                            days[key]?[metric.field] = value
                        }
                        if metric.field == "avgBpm" {
                            if let min = stats.minimumQuantity()?.doubleValue(for: metric.unit), min.isFinite, min > 0 { days[key]?["minBpm"] = min }
                            if let max = stats.maximumQuantity()?.doubleValue(for: metric.unit), max.isFinite, max > 0 { days[key]?["maxBpm"] = max }
                        }
                    }
                }
            }
            store.execute(query)
        }

        // Include the previous evening and assign overnight sleep to wake-day,
        // using noon boundaries to avoid splitting a night's sleep at midnight.
        if let type = HKObjectType.categoryType(forIdentifier: .sleepAnalysis),
           let sleepFirst = calendar.date(byAdding: .hour, value: -12, to: first) {
            group.enter()
            let sleepPredicate = HKQuery.predicateForSamples(withStart: sleepFirst, end: now, options: [])
            let query = HKSampleQuery(sampleType: type, predicate: sleepPredicate, limit: HKObjectQueryNoLimit, sortDescriptors: nil) { _, samples, error in
                DispatchQueue.main.async {
                    defer { group.leave() }
                    guard error == nil else { return }
                    successfulQueries += 1
                    // Apple sleep values: 1 = asleep/unspecified, 3 = core, 4 = deep, 5 = REM.
                    // Exclude in-bed and awake entries. Union overlaps from all sources.
                    let asleep = (samples as? [HKCategorySample] ?? []).filter { [1,3,4,5].contains($0.value) }
                    for day in starts {
                        guard let previous = calendar.date(byAdding: .day, value: -1, to: day),
                              let from = calendar.date(bySettingHour: 12, minute: 0, second: 0, of: previous),
                              let noon = calendar.date(bySettingHour: 12, minute: 0, second: 0, of: day) else { continue }
                        let to = min(noon, now)
                        guard to > from else { continue }
                        let intervals = asleep.compactMap { sample -> (Date, Date)? in
                            let a = max(from, sample.startDate), b = min(to, sample.endDate)
                            return b > a ? (a,b) : nil
                        }.sorted { $0.0 < $1.0 }
                        guard let initial = intervals.first else { continue }
                        var begin = initial.0, end = initial.1, duration: TimeInterval = 0
                        for interval in intervals.dropFirst() {
                            if interval.0 <= end { end = max(end, interval.1) }
                            else {
                                duration += end.timeIntervalSince(begin)
                                begin = interval.0; end = interval.1
                            }
                        }
                        duration += end.timeIntervalSince(begin)
                        let key = formatter.string(from: day)
                        days[key]?["sleepHours"] = duration / 3600
                        days[key]?["sleepStart"] = iso.string(from: initial.0)
                        days[key]?["sleepEnd"] = iso.string(from: end)
                    }
                }
            }
            store.execute(query)
        }

        for (identifier, unit) in [(HKQuantityTypeIdentifier.bodyMass, HKUnit.gramUnit(with: .kilo)), (.height, HKUnit.meterUnit(with: .centi))] {
            guard let type = HKObjectType.quantityType(forIdentifier: identifier) else { continue }
            group.enter()
            let history = HKQuery.predicateForSamples(withStart: nil, end: now, options: .strictEndDate)
            let query = HKSampleQuery(sampleType: type, predicate: history, limit: 1,
                                      sortDescriptors: [NSSortDescriptor(key: HKSampleSortIdentifierEndDate, ascending: false)]) { _, samples, error in
                DispatchQueue.main.async {
                    defer { group.leave() }
                    guard error == nil else { return }
                    successfulQueries += 1
                    guard let sample = samples?.first as? HKQuantitySample else { return }
                    let value = sample.quantity.doubleValue(for: unit)
                    guard value.isFinite, value > 0 else { return }
                    if identifier == .bodyMass { latestWeightKg = value; latestWeightAt = iso.string(from: sample.endDate) }
                    else { heightCm = value }
                }
            }
            store.execute(query)
        }

        group.enter()
        let workoutQuery = HKSampleQuery(sampleType: HKObjectType.workoutType(), predicate: predicate, limit: HKObjectQueryNoLimit,
            sortDescriptors: [NSSortDescriptor(key: HKSampleSortIdentifierStartDate, ascending: false)]) { _, samples, error in
            DispatchQueue.main.async {
                defer { group.leave() }
                guard error == nil else { return }
                successfulQueries += 1
                for sample in samples as? [HKWorkout] ?? [] {
                    guard sample.duration.isFinite, sample.duration >= 0 else { continue }
                    let type: String
                    switch sample.workoutActivityType {
                    case .walking: type = "walking"
                    case .running: type = "running"
                    case .hiking: type = "hiking"
                    case .cycling: type = "cycling"
                    default: type = "other"
                    }
                    var row: [String: Any] = [
                        "id": sample.uuid.uuidString, "type": type,
                        "start": iso.string(from: sample.startDate), "end": iso.string(from: sample.endDate),
                        "durationSec": sample.duration, "distanceM": null, "calories": null
                    ]
                    if let v = sample.totalDistance?.doubleValue(for: .meter()), v.isFinite, v >= 0 { row["distanceM"] = v }
                    if let v = sample.totalEnergyBurned?.doubleValue(for: .kilocalorie()), v.isFinite, v >= 0 { row["calories"] = v }
                    workouts.append(row)
                }
            }
        }
        store.execute(workoutQuery)

        group.notify(queue: .main) {
            guard successfulQueries > 0 else { call.resolve(["status": "error"]); return }
            call.resolve([
                "status": "ready",
                "days": starts.compactMap { days[formatter.string(from: $0)] },
                "workouts": workouts, "latestWeightKg": latestWeightKg,
                "latestWeightAt": latestWeightAt, "heightCm": heightCm
            ])
        }
    }
}
