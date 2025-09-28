const mqtt = require('mqtt');
const WebSocket = require('ws');
const express = require('express');
const cors = require('cors');
const config = require('./config');

class IgnitionMQTTBridge {
  constructor() {
    this.mqttClient = null;
    this.wss = null;
    this.app = express();
    this.tagData = new Map();
    this.clients = new Set();
  }

  async start() {
    try {
      await this.setupHTTPServer();
      await this.setupWebSocketServer();
      await this.setupMQTTClient();

      console.log('🚀 Ignition MQTT Bridge started successfully');
      console.log(`📊 HTTP Server: http://localhost:${config.http.port}`);
      console.log(`🔌 WebSocket Server: ws://localhost:${config.websocket.port}`);
      console.log(`📡 MQTT Broker: ${config.mqtt.broker}`);
    } catch (error) {
      console.error('❌ Failed to start bridge:', error);
      process.exit(1);
    }
  }

  setupHTTPServer() {
    return new Promise((resolve) => {
      this.app.use(cors());
      this.app.use(express.json());

      // Health check endpoint
      this.app.get('/health', (req, res) => {
        res.json({
          status: 'healthy',
          mqtt: this.mqttClient?.connected || false,
          websocket: this.wss?.clients?.size || 0,
          tags: this.tagData.size
        });
      });

      // Get all current tag values
      this.app.get('/tags', (req, res) => {
        const tags = Object.fromEntries(this.tagData);
        res.json(tags);
      });

      this.app.listen(config.http.port, () => {
        console.log(`✅ HTTP Server listening on port ${config.http.port}`);
        resolve();
      });
    });
  }

  setupWebSocketServer() {
    return new Promise((resolve) => {
      this.wss = new WebSocket.Server({
        port: config.websocket.port,
        perMessageDeflate: false
      });

      this.wss.on('connection', (ws) => {
        console.log('🔗 New WebSocket client connected');
        this.clients.add(ws);

        // Send current tag data to new client
        const currentData = Object.fromEntries(this.tagData);
        ws.send(JSON.stringify({
          type: 'initial',
          data: currentData,
          timestamp: new Date().toISOString()
        }));

        ws.on('close', () => {
          console.log('🔌 WebSocket client disconnected');
          this.clients.delete(ws);
        });

        ws.on('error', (error) => {
          console.error('WebSocket error:', error);
          this.clients.delete(ws);
        });
      });

      console.log(`✅ WebSocket Server listening on port ${config.websocket.port}`);
      resolve();
    });
  }

  setupMQTTClient() {
    return new Promise((resolve, reject) => {
      this.mqttClient = mqtt.connect(config.mqtt.broker, config.mqtt.options);

      this.mqttClient.on('connect', () => {
        console.log('✅ Connected to MQTT broker');

        // Subscribe to all configured topics
        config.mqtt.topics.forEach(topic => {
          this.mqttClient.subscribe(topic, (err) => {
            if (err) {
              console.error(`❌ Failed to subscribe to ${topic}:`, err);
            } else {
              console.log(`📩 Subscribed to ${topic}`);
            }
          });
        });

        resolve();
      });

      this.mqttClient.on('message', (topic, message) => {
        try {
          const data = JSON.parse(message.toString());
          this.handleTagUpdate(topic, data);
        } catch (error) {
          // Handle non-JSON messages (raw values)
          const value = message.toString();
          this.handleTagUpdate(topic, { value, timestamp: new Date().toISOString() });
        }
      });

      this.mqttClient.on('error', (error) => {
        console.error('❌ MQTT error:', error);
        reject(error);
      });

      this.mqttClient.on('offline', () => {
        console.warn('⚠️  MQTT client offline');
      });

      this.mqttClient.on('reconnect', () => {
        console.log('🔄 Reconnecting to MQTT broker...');
      });
    });
  }

  handleTagUpdate(topic, data) {
    console.log(`📊 Tag update - ${topic}:`, typeof data === 'string' ? data.substring(0, 100) + '...' : data);

    // Handle Sparkplug B format
    if (topic.startsWith('spBv1.0/')) {
      this.handleSparkplugMessage(topic, data);
      return;
    }

    // Handle legacy/simple format
    this.handleLegacyMessage(topic, data);
  }

  handleSparkplugMessage(topic, data) {
    try {
      const sparkplugData = typeof data === 'string' ? JSON.parse(data) : data;
      const topicParts = topic.split('/');
      const messageType = topicParts[2]; // DDATA, DBIRTH, etc.
      const groupId = topicParts[1];
      const edgeNodeId = topicParts[3];
      const deviceId = topicParts[4];

      if (messageType === 'DDATA' || messageType === 'DBIRTH') {
        // Process Sparkplug metrics
        if (sparkplugData.metrics && Array.isArray(sparkplugData.metrics)) {
          sparkplugData.metrics.forEach(metric => {
            const tagName = `${groupId}/${edgeNodeId}/${deviceId}/${metric.name}`;

            this.tagData.set(tagName, {
              value: metric.value,
              timestamp: metric.timestamp ? new Date(metric.timestamp).toISOString() : new Date().toISOString(),
              topic: tagName,
              dataType: metric.dataType,
              unit: metric.properties?.unit?.value,
              sparkplug: true,
              messageType,
              seq: sparkplugData.seq
            });

            // Broadcast individual tag update
            const message = JSON.stringify({
              type: 'update',
              topic: tagName,
              data: this.tagData.get(tagName)
            });

            this.clients.forEach(client => {
              if (client.readyState === WebSocket.OPEN) {
                client.send(message);
              }
            });
          });

          console.log(`📊 Processed ${sparkplugData.metrics.length} Sparkplug metrics from ${messageType}`);
        }
      }
    } catch (error) {
      console.error('❌ Failed to parse Sparkplug message:', error);
      // Fallback to legacy handling
      this.handleLegacyMessage(topic, data);
    }
  }

  handleLegacyMessage(topic, data) {
    // Store the latest value (legacy format)
    this.tagData.set(topic, {
      value: data.value || data,
      timestamp: data.timestamp || new Date().toISOString(),
      topic,
      sparkplug: false
    });

    // Broadcast to all WebSocket clients
    const message = JSON.stringify({
      type: 'update',
      topic,
      data: this.tagData.get(topic)
    });

    this.clients.forEach(client => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(message);
      }
    });
  }

  stop() {
    if (this.mqttClient) {
      this.mqttClient.end();
    }
    if (this.wss) {
      this.wss.close();
    }
    console.log('🛑 Bridge stopped');
  }
}

// Handle graceful shutdown
process.on('SIGINT', () => {
  console.log('\n🛑 Shutting down gracefully...');
  bridge.stop();
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('\n🛑 Shutting down gracefully...');
  bridge.stop();
  process.exit(0);
});

// Start the bridge
const bridge = new IgnitionMQTTBridge();
bridge.start();