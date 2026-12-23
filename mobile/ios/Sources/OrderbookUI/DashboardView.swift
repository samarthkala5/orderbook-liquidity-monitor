import OrderbookKit
import SwiftUI

public struct DashboardView: View {
    @StateObject private var model = DashboardModel()

    public init() {}

    public var body: some View {
        List {
            Section("Server") {
                TextField("API URL", text: $model.baseURL)
                    .autocorrectionDisabled()
                Picker("Symbol", selection: $model.symbol) {
                    ForEach(["BTC", "ETH", "SOL"], id: \.self) { Text($0) }
                }
                .pickerStyle(.segmented)
                Text("Stored snapshots: \(model.snapshots.map(String.init) ?? "--")")
                if let message = model.errorText {
                    Text(message).foregroundColor(.red)
                }
            }
            ForEach(model.books, id: \.exchange) { book in
                Section(book.exchange.capitalized) {
                    row("Spread", formatBps(book.spreadBps))
                    row("$10k buy slip", formatBps(book.slipBuy10kBps))
                    row("$10k sell slip", formatBps(book.slipSell10kBps))
                    row("Mid", String(format: "%.2f", book.mid))
                }
            }
            Section("Latest snapshots") {
                ForEach(model.history, id: \.id) { item in
                    row("\(item.exchange.capitalized) \(item.tsUtc.dropFirst(11).prefix(8)) UTC",
                        formatBps(item.spreadBps))
                }
            }
        }
        .refreshable { await model.refresh() }
        // Restarts on a symbol change and stops when the view goes away.
        .task(id: model.symbol) {
            while !Task.isCancelled {
                await model.refresh()
                try? await Task.sleep(nanoseconds: 10_000_000_000)
            }
        }
    }

    private func row(_ label: String, _ value: String) -> some View {
        HStack {
            Text(label)
            Spacer()
            Text(value).monospacedDigit()
        }
    }
}
