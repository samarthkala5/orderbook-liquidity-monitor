import Foundation
import OrderbookKit

@MainActor
public final class DashboardModel: ObservableObject {
    @Published public var baseURL = APIClient.defaultBaseURL
    @Published public var symbol = "BTC"
    @Published public private(set) var books: [BookMetrics] = []
    @Published public private(set) var history: [BookMetrics] = []
    @Published public private(set) var snapshots: Int?
    @Published public private(set) var errorText: String?

    public init() {}

    public func refresh() async {
        let requested = symbol
        do {
            let client = try APIClient(baseURL: baseURL)
            async let comparison = client.compare(symbol: requested)
            async let health = client.health()
            async let binance = client.history(exchange: "binance", symbol: requested, limit: 10)
            async let coinbase = client.history(exchange: "coinbase", symbol: requested, limit: 10)
            let result = try await (comparison, health, binance, coinbase)
            guard requested == symbol else { return }  // the user switched while we waited
            books = result.0.exchanges
            snapshots = result.1.snapshots
            history = (result.2 + result.3).sorted { $0.tsUtc > $1.tsUtc }
            errorText = nil
        } catch is CancellationError {
            return
        } catch {
            guard requested == symbol else { return }
            books = []
            history = []
            errorText = "Could not load: \(error.localizedDescription)"
        }
    }
}
