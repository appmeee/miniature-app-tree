// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "IMessageBridge",
    platforms: [
        .macOS(.v11)
    ],
    products: [
        .library(
            name: "IMessageBridge",
            type: .dynamic,
            targets: ["IMessageBridge"]
        ),
    ],
    targets: [
        .target(
            name: "IMessageBridge",
            dependencies: [],
            cSettings: [
                .headerSearchPath("include")
            ],
            swiftSettings: [
                .unsafeFlags(["-enable-library-evolution"])
            ]
        ),
    ]
)