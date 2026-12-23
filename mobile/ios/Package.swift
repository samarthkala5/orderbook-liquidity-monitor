// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "OrderbookMobile",
    platforms: [.iOS(.v16), .macOS(.v13)],
    products: [
        .library(name: "OrderbookKit", targets: ["OrderbookKit"]),
        .library(name: "OrderbookUI", targets: ["OrderbookUI"]),
    ],
    targets: [
        // Models and networking. No UI.
        .target(name: "OrderbookKit"),
        // SwiftUI screen.
        .target(name: "OrderbookUI", dependencies: ["OrderbookKit"]),
        // App entry point. Runs on macOS with `swift run`; use it as the body of an iOS app in Xcode.
        .executableTarget(name: "OrderbookApp", dependencies: ["OrderbookUI"]),
        // Calls a running API and prints what was decoded.
        .executableTarget(name: "orderbook-check", dependencies: ["OrderbookKit"]),
    ]
)
