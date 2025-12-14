{
  "targets": [
    {
      "target_name": "imessage_native",
      "sources": [
        "cpp/node_bindings.cpp",
        "cpp/swift_bridge.mm"
      ],
      "include_dirs": [
        "<!@(node -p \"require('node-addon-api').include\")",
        "cpp"
      ],
      "dependencies": [
        "<!(node -p \"require('node-addon-api').gyp\")"
      ],
      "cflags!": [ "-fno-exceptions" ],
      "cflags_cc!": [ "-fno-exceptions" ],
      "xcode_settings": {
        "GCC_ENABLE_CPP_EXCEPTIONS": "YES",
        "CLANG_CXX_LIBRARY": "libc++",
        "MACOSX_DEPLOYMENT_TARGET": "11.0",
        "OTHER_CFLAGS": [
          "-fobjc-arc",
          "-std=c++17"
        ],
        "OTHER_LDFLAGS": [
          "-L../swift/.build/release",
          "-lIMessageBridge",
          "-Wl,-rpath,@loader_path/../swift/.build/release",
          "-Wl,-rpath,@loader_path/../"
        ]
      },
      "conditions": [
        ["OS=='mac'", {
          "link_settings": {
            "libraries": [
              "-framework Foundation",
              "-framework Cocoa",
              "-L../build/Release",
              "-lIMessageBridge"
            ]
          }
        }]
      ],
      "defines": [ "NAPI_DISABLE_CPP_EXCEPTIONS" ]
    }
  ],
  "variables": {
    "build_swift": [
      "cd swift && swift build -c release"
    ]
  }
}