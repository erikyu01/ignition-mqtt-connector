#!/bin/bash

echo "🚀 Starting Mosquitto MQTT Broker..."

# Check if docker is available
if command -v docker &> /dev/null; then
    echo "🐳 Using Docker to start Mosquitto..."

    # Stop any existing mosquitto container
    docker stop ignition-mosquitto 2>/dev/null || true
    docker rm ignition-mosquitto 2>/dev/null || true

    # Start mosquitto with our config
    docker run -d \
        --name ignition-mosquitto \
        -p 1883:1883 \
        -p 9001:9001 \
        -v $(pwd)/mosquitto.conf:/mosquitto/config/mosquitto.conf \
        eclipse-mosquitto:2.0

    echo "✅ Mosquitto started on ports 1883 (MQTT) and 9001 (WebSocket)"
    echo "🔗 Bridge service can connect to mqtt://localhost:1883"

elif command -v mosquitto &> /dev/null; then
    echo "📦 Using local Mosquitto installation..."
    mosquitto -c mosquitto.conf

else
    echo "❌ Neither Docker nor Mosquitto is installed!"
    echo "Please install either:"
    echo "  - Docker: https://docs.docker.com/get-docker/"
    echo "  - Mosquitto: https://mosquitto.org/download/"
    exit 1
fi