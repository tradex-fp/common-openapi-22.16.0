#!/bin/bash

# Build script for common-openapi library
# Based on common-model build script

set -e

echo "Building common-openapi library..."

# Clean previous build
echo "Cleaning previous build..."
rm -rf dist/

# Install dependencies
echo "Installing dependencies..."
yarn install

# Run TypeScript compilation
echo "Compiling TypeScript..."
yarn build

# Make CLI executable
echo "Making CLI executable..."
chmod +x dist/cli/cli.js

echo "Build completed successfully!"
echo "Generated files in dist/ directory"
