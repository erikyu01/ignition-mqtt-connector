module.exports = {
  mqtt: {
    broker: 'mqtt://localhost:1883',
    options: {
      clientId: 'ignition-bridge-' + Math.random().toString(16).substr(2, 8),
      clean: true,
      connectTimeout: 4000,
      reconnectPeriod: 1000,
    },
    // Sparkplug B topic structure used by Ignition MQTT Transmission
    topics: [
      'spBv1.0/+/DDATA/+/+',           // Sparkplug B device data
      'spBv1.0/+/DBIRTH/+/+',          // Sparkplug B device birth
      'spBv1.0/+/DDEATH/+/+',          // Sparkplug B device death
      'spBv1.0/+/NDATA/+',             // Sparkplug B node data
      'spBv1.0/+/NBIRTH/+',            // Sparkplug B node birth
      'spBv1.0/+/NDEATH/+',            // Sparkplug B node death
      // Legacy/custom topic support for testing
      'ignition/tags/+',
      'ignition/motor/+',
      'ignition/tank/+'
    ],
    // Sparkplug configuration
    sparkplug: {
      groupId: 'IgnitionDemo',
      edgeNodeId: 'EdgeNode01',
      deviceId: 'Device01'
    }
  },
  websocket: {
    port: 3001
  },
  http: {
    port: 3000
  }
};