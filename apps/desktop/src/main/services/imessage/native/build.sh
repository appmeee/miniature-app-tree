#!/bin/bash

# Build script for iMessage native bindings with Swift

set -e

echo "Building iMessage native bindings with Swift..."

# Change to the script directory
cd "$(dirname "$0")"

# Clean previous builds
echo "Cleaning previous builds..."
rm -rf build/
rm -rf swift/.build/

# Step 1: Build Swift framework
echo "Step 1: Building Swift framework..."
cd swift
swift build -c release
cd ..

# Step 2: Copy Swift dynamic library to expected location
echo "Step 2: Setting up Swift library..."
mkdir -p build/
cp swift/.build/release/libIMessageBridge.dylib build/
# Also copy to where node-gyp expects it
mkdir -p build/Release
cp swift/.build/release/libIMessageBridge.dylib build/Release/

# Step 3: Build Node.js native bindings
echo "Step 3: Building Node.js native bindings..."
# Resolve desktop package root (5 levels up from native/)
DESKTOP_ROOT="$(cd ../../../../.. && pwd)"
# Use node-gyp from desktop node_modules to avoid npx cwd issues
NODE_GYP="$DESKTOP_ROOT/node_modules/.bin/node-gyp"
"$NODE_GYP" configure
"$NODE_GYP" build

# Step 4: Set up runtime paths
echo "Step 4: Setting up runtime paths..."
install_name_tool -add_rpath "@loader_path/../../../swift/.build/release" build/Release/imessage_native.node 2>/dev/null || true
install_name_tool -add_rpath "@loader_path/../" build/Release/imessage_native.node 2>/dev/null || true

echo "Build complete!"
echo "Native binding location: build/Release/imessage_native.node"
echo "Swift library location: swift/.build/release/libIMessageBridge.dylib"