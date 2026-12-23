import Foundation

public enum APIError: Error, Equatable {
    case badURL
    case status(Int)
}

/// Read-only client. It only sends GET requests and needs no key.
public struct APIClient: Sendable {
    public static let defaultBaseURL = "https://orderbook-liquidity-monitor.onrender.com"

    private let baseURL: URL
    private let session: URLSession

    public init(baseURL: String = APIClient.defaultBaseURL, session: URLSession = .shared) throws {
        guard let url = URL(string: baseURL), let scheme = url.scheme,
              ["http", "https"].contains(scheme), url.host != nil
        else { throw APIError.badURL }
        self.baseURL = url
        self.session = session
    }

    public func health() async throws -> Health {
        try await get(["health"])
    }

    public func compare(symbol: String) async throws -> Comparison {
        try await get(["compare", symbol])
    }

    /// Stored rows, newest first.
    public func history(exchange: String, symbol: String, minutes: Int = 60, limit: Int = 60)
        async throws -> [BookMetrics]
    {
        try await get(
            ["history", exchange, symbol],
            query: [
                URLQueryItem(name: "minutes", value: String(minutes)),
                URLQueryItem(name: "limit", value: String(limit)),
            ])
    }

    private func get<T: Decodable>(_ path: [String], query: [URLQueryItem] = []) async throws -> T {
        var url = baseURL
        for part in path { url.appendPathComponent(part) }
        guard var components = URLComponents(url: url, resolvingAgainstBaseURL: false) else {
            throw APIError.badURL
        }
        if !query.isEmpty { components.queryItems = query }
        guard let final = components.url else { throw APIError.badURL }
        // A free host can take a while to wake up.
        var request = URLRequest(url: final)
        request.timeoutInterval = 60
        let (data, response) = try await session.data(for: request)
        let status = (response as? HTTPURLResponse)?.statusCode ?? 0
        guard status == 200 else { throw APIError.status(status) }
        return try JSONDecoder().decode(T.self, from: data)
    }
}
