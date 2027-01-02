import SwiftUI

@main struct LinguaLiveApp: App {
    @StateObject private var model = Interpreter()
    var body: some Scene { WindowGroup { MainView(model:model) } }
}
