const mqtt = require('mqtt');

class MQTTSimulator {
  constructor() {
    this.client = null;
    this.intervals = [];
    this.tags = {
      'ignition/motor/speed': { min: 0, max: 100, value: 50, trend: 0.5 },
      'ignition/motor/temperature': { min: 20, max: 80, value: 45, trend: 0.2 },
      'ignition/tank/level': { min: 0, max: 100, value: 75, trend: -0.1 },
      'ignition/tank/pressure': { min: 0, max: 50, value: 25, trend: 0.3 },
      'ignition/tags/flow_rate': { min: 0, max: 200, value: 150, trend: 0.8 },
      'ignition/tags/vibration': { min: 0, max: 10, value: 2.5, trend: 0.1 }
    };
  }

  async connect() {
    return new Promise((resolve, reject) => {
      console.log('🔌 Connecting to MQTT broker...');

      this.client = mqtt.connect('mqtt://localhost:1883', {
        clientId: 'ignition-simulator-' + Math.random().toString(16).substr(2, 8),
        clean: true,
        connectTimeout: 4000,
        reconnectPeriod: 1000,
      });

      this.client.on('connect', () => {
        console.log('✅ Connected to MQTT broker');
        resolve();
      });

      this.client.on('error', (error) => {
        console.error('❌ MQTT connection error:', error);
        reject(error);
      });

      this.client.on('offline', () => {
        console.warn('⚠️  MQTT client offline');
      });

      this.client.on('reconnect', () => {
        console.log('🔄 Reconnecting to MQTT broker...');
      });
    });
  }

  startSimulation() {
    console.log('🚀 Starting tag simulation...');

    Object.keys(this.tags).forEach(topic => {
      const interval = setInterval(() => {
        this.updateAndPublishTag(topic);
      }, 2000 + Math.random() * 3000); // Random interval between 2-5 seconds

      this.intervals.push(interval);
    });

    // Publish initial values
    Object.keys(this.tags).forEach(topic => {
      this.updateAndPublishTag(topic);
    });

    console.log(`📊 Simulating ${Object.keys(this.tags).length} tags`);
  }

  updateAndPublishTag(topic) {
    const tag = this.tags[topic];

    // Simulate realistic value changes
    const noise = (Math.random() - 0.5) * 2; // Random noise between -1 and 1
    const trend = tag.trend + noise * 0.5;

    tag.value += trend;

    // Keep values within bounds
    if (tag.value > tag.max) {
      tag.value = tag.max;
      tag.trend = -Math.abs(tag.trend); // Reverse trend
    } else if (tag.value < tag.min) {
      tag.value = tag.min;
      tag.trend = Math.abs(tag.trend); // Reverse trend
    }

    // Occasionally change trend direction
    if (Math.random() < 0.1) {
      tag.trend *= -1;
    }

    const message = {
      value: Math.round(tag.value * 100) / 100, // Round to 2 decimal places
      timestamp: new Date().toISOString(),
      quality: 'Good',
      source: 'Simulator'
    };

    this.client.publish(topic, JSON.stringify(message), { qos: 0 }, (error) => {
      if (error) {
        console.error(`❌ Failed to publish ${topic}:`, error);
      } else {
        console.log(`📤 ${topic}: ${message.value}`);
      }
    });
  }

  stop() {
    console.log('🛑 Stopping simulation...');

    this.intervals.forEach(interval => clearInterval(interval));
    this.intervals = [];

    if (this.client) {
      this.client.end();
      this.client = null;
    }

    console.log('✅ Simulation stopped');
  }
}

// Handle graceful shutdown
const simulator = new MQTTSimulator();

process.on('SIGINT', () => {
  console.log('\\n🛑 Shutting down gracefully...');
  simulator.stop();
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('\\n🛑 Shutting down gracefully...');
  simulator.stop();
  process.exit(0);
});

// Start the simulator
async function main() {
  try {
    await simulator.connect();
    simulator.startSimulation();

    console.log('\\n📋 Simulated Tags:');
    Object.keys(simulator.tags).forEach(topic => {
      console.log(`  - ${topic}`);
    });

    console.log('\\n🎯 Press Ctrl+C to stop the simulation');

  } catch (error) {
    console.error('❌ Failed to start simulator:', error);
    process.exit(1);
  }
}

main();