import SwiftUI
import FirebaseCore
import FirebaseAuth
import FirebaseFirestore
import GoogleSignIn
#if os(iOS)
import UIKit
#elseif os(macOS)
import AppKit
#endif
import WidgetKit

@main
struct ShepherdCalendarApp: App {
    @StateObject private var model = CalendarModel()
    init() { if FirebaseApp.app() == nil { FirebaseApp.configure() } }
    var body: some Scene {
        WindowGroup {
            CalendarScreen(model: model)
                .onOpenURL { url in GIDSignIn.sharedInstance.handle(url) }
                .task { model.start() }
        }
    }
}

struct PersonalEvent: Identifiable, Decodable {
    var id: String
    var title: String
    var date: String
    var endDate: String
    var start: String
    var end: String
    var allDay: Bool
    var category: String
    var done: Bool
}
struct WidgetSnapshot: Codable {
    var date: String
    var count: Int
    var nextTime: String?
    var nextTitle: String?
}
@MainActor
final class CalendarModel: ObservableObject {
    @Published var user: User?
    @Published var events = [PersonalEvent]()
    @Published var error = ""
    @Published var shareWidgetTitles = false
    private var listener: ListenerRegistration?
    private var authHandle: AuthStateDidChangeListenerHandle?
    private let defaults = UserDefaults(suiteName: "group.com.mokyangdesk.calendar")
    var today: String {
        let f = DateFormatter()
        f.timeZone = TimeZone(identifier: "Asia/Seoul")
        f.dateFormat = "yyyy-MM-dd"
        return f.string(from: Date())
    }
    func start() {
        guard authHandle == nil else { return }
        authHandle = Auth.auth().addStateDidChangeListener { [weak self] _, user in
            Task { @MainActor in
                guard let self else { return }
                self.listener?.remove()
                self.events = []
                self.user = user
                self.clearWidget()
                guard let user, user.isEmailVerified else { return }
                self.listener = Firestore.firestore().collection("shepherdCalendarUsers").document(user.uid).collection("events")
                    .order(by: "date").limit(to: 1000).addSnapshotListener { [weak self] snap, error in
                        Task { @MainActor in
                            guard let self, self.user?.uid == user.uid else { return }
                            if let error { self.error = error.localizedDescription; self.events = []; self.clearWidget(); return }
                            let rows = snap?.documents.compactMap { try? $0.data(as: PersonalEvent.self) } ?? []
                            self.events = rows
                            self.updateWidget()
                        }
                    }
            }
        }
    }
    func signIn() async {
        do {
            guard let client = FirebaseApp.app()?.options.clientID else { throw LoginError.noConfiguration }
            GIDSignIn.sharedInstance.configuration = GIDConfiguration(clientID: client)
            #if os(iOS)
            guard let scene = UIApplication.shared.connectedScenes.compactMap({$0 as? UIWindowScene}).first,
                  let root = scene.windows.first(where: {$0.isKeyWindow})?.rootViewController else { throw LoginError.noWindow }
            let result = try await GIDSignIn.sharedInstance.signIn(withPresenting: root)
            #elseif os(macOS)
            guard let window = NSApp.keyWindow ?? NSApp.windows.first else { throw LoginError.noWindow }
            let result = try await GIDSignIn.sharedInstance.signIn(withPresenting: window)
            #endif
            guard let token = result.user.idToken?.tokenString else { throw LoginError.noConfiguration }
            let credential = GoogleAuthProvider.credential(withIDToken: token, accessToken: result.user.accessToken.tokenString)
            _ = try await Auth.auth().signIn(with: credential)
        } catch { self.error = error.localizedDescription }
    }
    func signOut() {
        do { try Auth.auth().signOut(); GIDSignIn.sharedInstance.signOut(); clearWidget() }
        catch { self.error = error.localizedDescription }
    }
    func updateWidget() {
        // Explicit privacy preference: titles remain off by default. Only same-day personal events enter App Group.
        guard user != nil else { clearWidget(); return }
        let list = events.filter { $0.date <= today && $0.endDate >= today && !$0.done }.sorted { $0.start < $1.start }
        let snap = WidgetSnapshot(date: today, count: list.count, nextTime: list.first?.allDay == true ? "종일" : list.first?.start, nextTitle: shareWidgetTitles ? list.first?.title : nil)
        if let data = try? JSONEncoder().encode(snap) { defaults?.set(data, forKey: "dailyWidget") }
        WidgetCenter.shared.reloadAllTimelines()
    }
    private func clearWidget() {
        defaults?.removeObject(forKey: "dailyWidget")
        WidgetCenter.shared.reloadAllTimelines()
    }
    enum LoginError: Error { case noConfiguration, noWindow }
}
struct CalendarScreen: View {
    @ObservedObject var model: CalendarModel
    var body: some View {
        NavigationStack {
            if model.user == nil {
                VStack(spacing: 20) {
                    Image(systemName: "calendar").font(.system(size: 54)).foregroundStyle(.teal)
                    Text("목양 캘린더").font(.largeTitle.bold())
                    Text("개인 사역 일정과 위젯")
                    Button("Google 계정으로 로그인") { Task { await model.signIn() } }.buttonStyle(.borderedProminent)
                    if !model.error.isEmpty { Text(model.error).foregroundStyle(.red) }
                }.padding()
            } else {
                List {
                    Section("나의 일정") {
                        ForEach(model.events.filter { $0.endDate >= model.today }) { event in
                            VStack(alignment: .leading, spacing: 5) {
                                Text(event.title).font(.headline)
                                Text("\(event.date) · \(event.allDay ? "종일" : event.start)").font(.subheadline).foregroundStyle(.secondary)
                            }
                        }
                    }
                    Section("위젯") {
                        Toggle("위젯에 일정 제목 표시", isOn: $model.shareWidgetTitles)
                            .onChange(of: model.shareWidgetTitles) { _, _ in model.updateWidget() }
                        Text("기본적으로 일정 수와 시간만 표시합니다.").font(.caption)
                    }
                    Section {
                        Button("Google 계정 로그아웃", role: .destructive) { model.signOut() }
                        if !model.error.isEmpty { Text(model.error).foregroundStyle(.red) }
                    }
                }.navigationTitle("목양 캘린더")
            }
        }
    }
}
