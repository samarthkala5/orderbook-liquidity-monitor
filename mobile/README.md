# Read-only mobile clients

Both call the same endpoints as the web dashboard: `/health`, `/compare/{symbol}` and `/history/{exchange}/{symbol}`. They send GET requests only, store nothing and need no key. The server computes every metric.

The default server is the Render deployment. It sleeps when idle, so the first request can take a while, and its history restarts after a sleep.

## iOS (`ios/`)

A Swift package:

| Target | Content |
|---|---|
| `OrderbookKit` | models and `URLSession` client |
| `OrderbookUI` | SwiftUI screen |
| `OrderbookApp` | app entry point |
| `orderbook-check` | command line check against a running server |

```bash
cd mobile/ios
swift build
swift run orderbook-check http://127.0.0.1:8000
```

To run on an iPhone or simulator you need Xcode: create an iOS App project, add this folder as a local package, add the `OrderbookUI` library to the app and show `DashboardView()` in the app's scene. iOS blocks plain http to other hosts, so use an https server.

## Android (`android/`)

Kotlin, Retrofit, one screen built in code. Needs JDK 17 and the Android SDK (platform 36). There is no Gradle wrapper in the repo. Open the folder in Android Studio, or with Gradle 8.14 installed:

```bash
cd mobile/android
gradle :app:testDebugUnitTest :app:assembleDebug
```

To reach a server on your computer from an emulator, use `http://10.0.2.2:8000/` (debug builds allow http).

## Build status

The required CI does not need Xcode or the Android SDK. `.github/workflows/mobile.yml` is an optional check that does not block anything. On 2026-12-23 ([run](https://github.com/samarthkala5/orderbook-liquidity-monitor/actions/runs/51284580217)) it built the Swift package for macOS and for the iOS simulator, ran the Android unit test and built the debug APK.

Neither client has been run on a phone, simulator or emulator. Locally, only the Swift package was compiled (command line tools, macOS), and `orderbook-check` was run against the parity fixture server. No Android tool was run locally.
