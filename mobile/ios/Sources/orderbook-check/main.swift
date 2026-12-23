// Calls a running API with OrderbookKit and prints the decoded values as JSON.
//     swift run orderbook-check http://127.0.0.1:4210
import Foundation
import OrderbookKit

let arguments = CommandLine.arguments
let client = try APIClient(baseURL: arguments.count > 1 ? arguments[1] : APIClient.defaultBaseURL)

let health = try await client.health()
var live: [String: [String: BookMetrics]] = [:]
var rows: [String: Int] = [:]
for symbol in ["BTC", "ETH", "SOL"] {
    let comparison = try await client.compare(symbol: symbol)
    live[symbol] = Dictionary(uniqueKeysWithValues: comparison.exchanges.map { ($0.exchange, $0) })
    for exchange in ["binance", "coinbase"] {
        let history = try await client.history(exchange: exchange, symbol: symbol, limit: 500)
        rows["\(exchange) \(symbol)"] = history.count
    }
}

struct Report: Encodable {
    let status: String
    let snapshots: Int
    let historyRows: [String: Int]
    let live: [String: [String: BookMetrics]]
}

let encoder = JSONEncoder()
encoder.outputFormatting = [.sortedKeys]
let report = Report(status: health.status, snapshots: health.snapshots, historyRows: rows, live: live)
print(String(decoding: try encoder.encode(report), as: UTF8.self))
