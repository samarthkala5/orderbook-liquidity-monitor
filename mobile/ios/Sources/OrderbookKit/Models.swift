import Foundation

/// Mirrors of the Pydantic models in app/api.py. All metrics are computed by the server.

/// One book: a row of /history (has `id`) or a live entry of /compare (no `id`).
public struct BookMetrics: Codable, Equatable, Sendable {
    public let id: Int?
    public let tsUtc: String
    public let exchange: String
    public let symbol: String
    public let bestBid: Double
    public let bestAsk: Double
    public let mid: Double
    public let spreadBps: Double
    public let depthBid10bps: Double
    public let depthAsk10bps: Double
    public let imbalance10bps: Double
    /// nil when the book was too thin to fill $10k.
    public let slipBuy10kBps: Double?
    public let slipSell10kBps: Double?
    public let bidReachBps: Double
    public let askReachBps: Double
    public let depthIsLowerBound: Bool

    enum CodingKeys: String, CodingKey {
        case id, exchange, symbol, mid
        case tsUtc = "ts_utc"
        case bestBid = "best_bid"
        case bestAsk = "best_ask"
        case spreadBps = "spread_bps"
        case depthBid10bps = "depth_bid_10bps"
        case depthAsk10bps = "depth_ask_10bps"
        case imbalance10bps = "imbalance_10bps"
        case slipBuy10kBps = "slip_buy_10k_bps"
        case slipSell10kBps = "slip_sell_10k_bps"
        case bidReachBps = "bid_reach_bps"
        case askReachBps = "ask_reach_bps"
        case depthIsLowerBound = "depth_is_lower_bound"
    }
}

public struct Health: Codable, Equatable, Sendable {
    public let status: String
    public let snapshots: Int
}

public struct Comparison: Codable, Equatable, Sendable {
    public let symbol: String
    public let tsUtc: String
    public let note: String
    public let exchanges: [BookMetrics]

    enum CodingKeys: String, CodingKey {
        case symbol, note, exchanges
        case tsUtc = "ts_utc"
    }
}

public func formatBps(_ value: Double?) -> String {
    guard let value else { return "N/A" }
    return String(format: "%.4f bps", value)
}
