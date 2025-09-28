const mqtt = require('mqtt');

class IgnitionSparkplugSimulator {
  constructor() {
    this.client = null;
    this.intervals = [];
    this.seq = 0; // Sparkplug sequence number
    this.sparkplugConfig = {
      groupId: 'IgnitionDemo',
      edgeNodeId: 'EdgeNode01',
      deviceId: 'Device01'
    };

    // Define Ignition-style tags with Sparkplug metrics
    this.tags = {
      'Motor/Speed': { min: 0, max: 100, value: 50, trend: 0.5, dataType: 'Double', unit: 'RPM' },
      'Motor/Temperature': { min: 20, max: 80, value: 45, trend: 0.2, dataType: 'Double', unit: 'C' },
      'Tank/Level': { min: 0, max: 100, value: 75, trend: -0.1, dataType: 'Double', unit: '%' },
      'Tank/Pressure': { min: 0, max: 50, value: 25, trend: 0.3, dataType: 'Double', unit: 'PSI' },
      'Process/FlowRate': { min: 0, max: 200, value: 150, trend: 0.8, dataType: 'Double', unit: 'L/min' },
      'Equipment/Vibration': { min: 0, max: 10, value: 2.5, trend: 0.1, dataType: 'Double', unit: 'mm/s' },
      'System/Online': { value: true, dataType: 'Boolean' },
      'System/Alarm': { value: false, dataType: 'Boolean' }
    };

    this.bdSeq = 0; // Birth/Death sequence
  }

  async connect() {
    return new Promise((resolve, reject) => {
      console.log('🔌 Connecting to MQTT broker...');

      this.client = mqtt.connect('mqtt://localhost:1883', {
        clientId: 'ignition-sparkplug-simulator-' + Math.random().toString(16).substr(2, 8),
        clean: true,
        connectTimeout: 4000,
        reconnectPeriod: 1000,
      });

      this.client.on('connect', () => {
        console.log('✅ Connected to MQTT broker');
        this.publishNodeBirth();
        this.publishDeviceBirth();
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

  // Publish Sparkplug B Node Birth certificate
  publishNodeBirth() {
    const topic = `spBv1.0/${this.sparkplugConfig.groupId}/NBIRTH/${this.sparkplugConfig.edgeNodeId}`;
    const payload = {
      timestamp: Date.now(),
      metrics: [
        {
          name: 'bdSeq',
          timestamp: Date.now(),
          dataType: 'UInt64',
          value: this.bdSeq++
        },
        {
          name: 'Node Control/Rebirth',
          timestamp: Date.now(),
          dataType: 'Boolean',
          value: false
        }
      ],
      seq: this.seq++
    };

    this.client.publish(topic, JSON.stringify(payload), { qos: 0, retain: false });
    console.log('📤 Published Node Birth');
  }

  // Publish Sparkplug B Device Birth certificate
  publishDeviceBirth() {
    const topic = `spBv1.0/${this.sparkplugConfig.groupId}/DBIRTH/${this.sparkplugConfig.edgeNodeId}/${this.sparkplugConfig.deviceId}`;

    const metrics = Object.entries(this.tags).map(([name, tag]) => ({
      name: name,
      timestamp: Date.now(),
      dataType: tag.dataType,
      value: tag.value,
      ...(tag.unit && { properties: { unit: { type: 'String', value: tag.unit } } })
    }));

    const payload = {
      timestamp: Date.now(),
      metrics: metrics,
      seq: this.seq++
    };

    this.client.publish(topic, JSON.stringify(payload), { qos: 0, retain: false });
    console.log('📤 Published Device Birth');
  }

  startSimulation() {
    console.log('🚀 Starting Ignition Sparkplug simulation...');

    // Publish data updates every 2-5 seconds
    const interval = setInterval(() => {
      this.publishDeviceData();
    }, 2000 + Math.random() * 3000);

    this.intervals.push(interval);

    // Publish initial device data
    this.publishDeviceData();

    console.log(`📊 Simulating ${Object.keys(this.tags).length} tags in Sparkplug B format`);
    console.log(`📡 Group ID: ${this.sparkplugConfig.groupId}`);
    console.log(`🏢 Edge Node: ${this.sparkplugConfig.edgeNodeId}`);
    console.log(`⚙️  Device ID: ${this.sparkplugConfig.deviceId}`);
  }

  publishDeviceData() {
    const topic = `spBv1.0/${this.sparkplugConfig.groupId}/DDATA/${this.sparkplugConfig.edgeNodeId}/${this.sparkplugConfig.deviceId}`;

    const changedMetrics = [];

    Object.entries(this.tags).forEach(([name, tag]) => {
      if (tag.dataType === 'Double') {
        // Simulate value changes for numeric tags
        const noise = (Math.random() - 0.5) * 2;
        const trend = tag.trend + noise * 0.5;
        tag.value += trend;

        // Keep values within bounds
        if (tag.value > tag.max) {
          tag.value = tag.max;
          tag.trend = -Math.abs(tag.trend);
        } else if (tag.value < tag.min) {
          tag.value = tag.min;
          tag.trend = Math.abs(tag.trend);
        }

        // Occasionally change trend direction
        if (Math.random() < 0.1) {
          tag.trend *= -1;
        }

        tag.value = Math.round(tag.value * 100) / 100;
      } else if (tag.dataType === 'Boolean' && name === 'System/Alarm') {
        // Simulate occasional alarms
        if (Math.random() < 0.05) { // 5% chance
          tag.value = !tag.value;
        }
      }

      changedMetrics.push({
        name: name,
        timestamp: Date.now(),
        dataType: tag.dataType,
        value: tag.value,
        ...(tag.unit && { properties: { unit: { type: 'String', value: tag.unit } } })
      });
    });

    const payload = {
      timestamp: Date.now(),
      metrics: changedMetrics,
      seq: this.seq++
    };

    this.client.publish(topic, JSON.stringify(payload), { qos: 0, retain: false });

    console.log('📊 Published device data:');
    changedMetrics.slice(0, 3).forEach(metric => {
      console.log(`  ${metric.name}: ${metric.value}${this.tags[metric.name].unit || ''}`);
    });
  }

  publishDeviceDeath() {
    const topic = `spBv1.0/${this.sparkplugConfig.groupId}/DDEATH/${this.sparkplugConfig.edgeNodeId}/${this.sparkplugConfig.deviceId}`;
    const payload = {
      timestamp: Date.now(),
      seq: this.seq++
    };

    this.client.publish(topic, JSON.stringify(payload), { qos: 0, retain: false });
    console.log('📤 Published Device Death');
  }

  publishNodeDeath() {
    const topic = `spBv1.0/${this.sparkplugConfig.groupId}/NDEATH/${this.sparkplugConfig.edgeNodeId}`;
    const payload = {
      timestamp: Date.now(),
      metrics: [
        {
          name: 'bdSeq',
          timestamp: Date.now(),
          dataType: 'UInt64',
          value: this.bdSeq
        }
      ]
    };

    this.client.publish(topic, JSON.stringify(payload), { qos: 0, retain: false });
    console.log('📤 Published Node Death');
  }

  stop() {
    console.log('🛑 Stopping simulation...');

    this.intervals.forEach(interval => clearInterval(interval));
    this.intervals = [];

    if (this.client) {
      this.publishDeviceDeath();
      this.publishNodeDeath();

      setTimeout(() => {
        this.client.end();
        this.client = null;
        console.log('✅ Simulation stopped');
      }, 1000);
    }
  }
}

// Handle graceful shutdown
const simulator = new IgnitionSparkplugSimulator();

process.on('SIGINT', () => {
  console.log('\n🛑 Shutting down gracefully...');
  simulator.stop();
  setTimeout(() => process.exit(0), 2000);
});

process.on('SIGTERM', () => {
  console.log('\n🛑 Shutting down gracefully...');
  simulator.stop();
  setTimeout(() => process.exit(0), 2000);
});

// Start the simulator
async function main() {
  console.log('🎯 Ignition Sparkplug B Simulator');
  console.log('🔗 This simulator mimics Ignition MQTT Transmission Module output');
  console.log('');

  try {
    await simulator.connect();
    simulator.startSimulation();

    console.log('\n📋 Sparkplug B Topics Published:');
    console.log(`  📤 spBv1.0/${simulator.sparkplugConfig.groupId}/NBIRTH/${simulator.sparkplugConfig.edgeNodeId}`);
    console.log(`  📤 spBv1.0/${simulator.sparkplugConfig.groupId}/DBIRTH/${simulator.sparkplugConfig.edgeNodeId}/${simulator.sparkplugConfig.deviceId}`);
    console.log(`  📤 spBv1.0/${simulator.sparkplugConfig.groupId}/DDATA/${simulator.sparkplugConfig.edgeNodeId}/${simulator.sparkplugConfig.deviceId}`);

    console.log('\n📊 Simulated Tags:');
    Object.entries(simulator.tags).forEach(([name, tag]) => {
      console.log(`  - ${name} (${tag.dataType})${tag.unit ? ' [' + tag.unit + ']' : ''}`);
    });

    console.log('\n🎯 Press Ctrl+C to stop the simulation');

  } catch (error) {
    console.error('❌ Failed to start simulator:', error);
    process.exit(1);
  }
}

main();