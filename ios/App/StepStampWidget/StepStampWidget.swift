import WidgetKit
import SwiftUI

private let suiteName = "group.com.ugurbilgin.stepstamp"
private let kindName = "StepStampSteps"
private func text(_ turkish: String, _ english: String) -> String {
    Locale.preferredLanguages.first?.hasPrefix("tr") == true ? turkish : english
}

struct StepsEntry: TimelineEntry {
    let date: Date
    let steps: Int?
    let goal: Int?
    let measuredAt: Date?
    let enabled: Bool
}

struct StepsProvider: TimelineProvider {
    func placeholder(in context: Context) -> StepsEntry {
        StepsEntry(date: Date(), steps: nil, goal: nil, measuredAt: nil, enabled: false)
    }
    private func read(at date: Date) -> StepsEntry {
        let defaults = UserDefaults(suiteName: suiteName)
        let enabled = defaults?.bool(forKey: "widget.enabled") ?? false
        let none = StepsEntry(date: date, steps: nil, goal: nil, measuredAt: nil, enabled: enabled)
        guard enabled,
              let snapshot = defaults?.dictionary(forKey: "widget.snapshot"),
              let steps = snapshot["steps"] as? Int, steps >= 0,
              let goal = snapshot["goal"] as? Int, (1...100000).contains(goal),
              let timestamp = snapshot["measuredAt"] as? Double, timestamp.isFinite else { return none }
        let measured = Date(timeIntervalSince1970: timestamp)
        guard measured <= date, Calendar.current.isDate(date, inSameDayAs: measured) else { return none }
        return StepsEntry(date: date, steps: steps, goal: goal, measuredAt: measured, enabled: true)
    }
    func getSnapshot(in context: Context, completion: @escaping (StepsEntry) -> Void) {
        completion(read(at: Date()))
    }
    func getTimeline(in context: Context, completion: @escaping (Timeline<StepsEntry>) -> Void) {
        let now = Date()
        let tomorrow = Calendar.current.date(byAdding: .day, value: 1,
                                             to: Calendar.current.startOfDay(for: now)) ?? now.addingTimeInterval(15 * 60)
        // A midnight entry always removes yesterday's data, even before the next app launch.
        let entries = [read(at: now), StepsEntry(date: tomorrow, steps: nil, goal: nil, measuredAt: nil,
                                                  enabled: UserDefaults(suiteName: suiteName)?.bool(forKey: "widget.enabled") ?? false)]
        completion(Timeline(entries: entries, policy: .after(min(now.addingTimeInterval(30 * 60), tomorrow))))
    }
}

struct StepsWidgetView: View {
    @Environment(\.widgetFamily) private var family
    let entry: StepsEntry
    private let ink = Color(red: 0.09, green: 0.14, blue: 0.25)
    private let blue = Color(red: 0.15, green: 0.42, blue: 0.95)
    private let mint = Color(red: 0.23, green: 0.81, blue: 0.70)
    private var fraction: Double {
        guard let steps = entry.steps, let goal = entry.goal else { return 0 }
        return min(1, Double(steps) / Double(goal))
    }
    private var badge: some View {
        ZStack {
            Circle().stroke(blue.opacity(0.14), lineWidth: 7)
            Circle().trim(from: 0, to: CGFloat(fraction))
                .stroke(blue, style: StrokeStyle(lineWidth: 7, lineCap: .round))
                .rotationEffect(.degrees(-90))
            Image(systemName: fraction >= 1 ? "checkmark" : "figure.walk")
                .font(.system(size: 24, weight: .semibold)).foregroundColor(blue)
        }
        .frame(width: 62, height: 62)
        .accessibilityHidden(true)
    }
    @ViewBuilder private var detail: some View {
        VStack(alignment: .leading, spacing: 3) {
            Text("StepStamp").font(.system(size: 12, weight: .bold)).foregroundColor(blue)
            if let steps = entry.steps, let goal = entry.goal {
                Text(NumberFormatter.localizedString(from: NSNumber(value: steps), number: .decimal))
                    .font(.system(size: family == .systemMedium ? 32 : 27, weight: .heavy, design: .rounded))
                    .lineLimit(1).minimumScaleFactor(0.5)
                    .accessibilityLabel(text("\(steps) adım", "\(steps) steps"))
                Text(text("Hedef: \(goal)", "Goal: \(goal)")).font(.system(size: 11, weight: .medium))
                if let measured = entry.measuredAt {
                    Text(text("Son: ", "Updated: ")) + Text(measured, style: .time)
                }
            } else {
                Text("—").font(.system(size: 30, weight: .heavy, design: .rounded))
                Text(entry.enabled ? text("Veri yok • uygulamayı aç", "No data • open app") : text("Ayarlardan widget’ı aç", "Enable widget in settings"))
                    .font(.system(size: 11, weight: .medium)).lineLimit(3)
            }
        }.foregroundColor(ink)
    }
    private var content: some View {
        Group {
            if family == .systemMedium {
                HStack(spacing: 16) { badge; detail; Spacer(minLength: 0) }
            } else {
                VStack(alignment: .leading, spacing: 8) {
                    HStack { badge; Spacer(minLength: 0) }
                    detail
                    Spacer(minLength: 0)
                }
            }
        }.font(.system(size: 10)).frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    }
    var body: some View {
        let background = LinearGradient(gradient: Gradient(colors: [.white, mint.opacity(0.18)]),
                                        startPoint: .topLeading, endPoint: .bottomTrailing)
        if #available(iOS 17.0, *) {
            content.containerBackground(for: .widget) { background }
        } else {
            content.padding(12).background(background)
        }
    }
}

@main
struct StepStampStepsWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kindName, provider: StepsProvider()) { entry in
            StepsWidgetView(entry: entry)
        }
        .configurationDisplayName(Text(text("StepStamp · Adımlar", "StepStamp · Steps")))
        .description(Text(text("Bugünkü iPhone adımların ve günlük hedefin. Uygulamayı açtıkça güncellenir.", "Today’s iPhone steps and goal. Updates when you open the app.")))
        .supportedFamilies([.systemSmall, .systemMedium])
    }
}
