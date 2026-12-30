import WidgetKit
import SwiftUI
struct WidgetSnapshot: Codable {
    var date: String
    var count: Int
    var nextTime: String?
    var nextTitle: String?
}
struct CalendarEntry: TimelineEntry {
    let date: Date
    let snapshot: WidgetSnapshot?
}
struct Provider: TimelineProvider {
    func placeholder(in context: Context) -> CalendarEntry { CalendarEntry(date: .now, snapshot: nil) }
    func getSnapshot(in context: Context, completion: @escaping (CalendarEntry) -> Void) { completion(load()) }
    func getTimeline(in context: Context, completion: @escaping (Timeline<CalendarEntry>) -> Void) {
        completion(Timeline(entries: [load()], policy: .after(Date().addingTimeInterval(900))))
    }
    private func load() -> CalendarEntry {
        let defaults = UserDefaults(suiteName: "group.com.mokyangdesk.calendar")
        let stored = defaults?.data(forKey: "dailyWidget").flatMap { try? JSONDecoder().decode(WidgetSnapshot.self, from: $0) }
        let formatter = DateFormatter(); formatter.timeZone = TimeZone(identifier: "Asia/Seoul"); formatter.dateFormat = "yyyy-MM-dd"
        return CalendarEntry(date: .now, snapshot: stored?.date == formatter.string(from: .now) ? stored : nil)
    }
}
struct CalendarWidgetView: View {
    var entry: CalendarEntry
    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Label("오늘의 사역", systemImage: "calendar").font(.caption.weight(.semibold)).foregroundStyle(.teal)
            Spacer(minLength: 2)
            if let snapshot = entry.snapshot {
                Text("\(snapshot.count)개").font(.system(size: 36, weight: .bold, design: .rounded))
                if let time = snapshot.nextTime { Text("일정 · \(time)").font(.caption) }
                if let title = snapshot.nextTitle {
                    Text(title).font(.caption).lineLimit(2).privacySensitive()
                }
            } else {
                Text("캘린더 앱에서 동기화").font(.subheadline)
            }
        }.frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        .containerBackground(.background, for: .widget)
    }
}
@main
struct ShepherdCalendarWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "ShepherdCalendarDaily", provider: Provider()) { entry in CalendarWidgetView(entry: entry) }
            .configurationDisplayName("목양 캘린더")
            .description("오늘의 개인 사역 일정 수와 시간을 표시합니다.")
            .supportedFamilies([.systemSmall,.systemMedium])
    }
}
