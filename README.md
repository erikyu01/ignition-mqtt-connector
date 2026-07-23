# Ignition → MQTT → Vue 3 Dashboard: Setup Guide

This guide walks you through connecting an Ignition SCADA gateway to the MQTT broker and Vue 3 dashboard in this project. Everything runs on the **same machine** (localhost), so no network configuration is needed.

---

## Architecture Overview

```
Ignition Gateway
  └── MQTT Transmission Module (Sparkplug B)
        └── Mosquitto MQTT Broker  (localhost:1883)
              └── Bridge Service   (localhost:3000 HTTP / localhost:3001 WebSocket)
                    └── Vue 3 Dashboard  (localhost:5173)
```

- **Ignition** publishes tag data as Sparkplug B messages over MQTT.
- **Mosquitto** is the message broker — it receives and routes those messages.
- **Bridge Service** (Node.js) subscribes to MQTT, decodes Sparkplug B, and streams updates to the frontend over WebSocket.
- **Vue 3 Dashboard** connects to the WebSocket and displays live tag values and charts.

---

## Prerequisites

| Requirement | Notes |
|-------------|-------|
| Node.js 18+ | For the bridge service and frontend |
| npm | Comes with Node.js |
| Docker Desktop | To run the Mosquitto broker |
| Ignition 8.1+ | Trial or licensed |
| MQTT Transmission Module | From Cirrus Link Solutions (`.modl` file) |

---

## Part 1: Start the Local Stack

Open **three separate terminals** in the project root (`ignition-mqtt-connector/`).

### Terminal 1 — Start the MQTT Broker
```bash
docker-compose up mosquitto
```
Mosquitto will start and listen on `localhost:1883` (TCP) and `localhost:9001` (WebSocket).

### Terminal 2 — Start the Bridge Service
```bash
cd bridge-service
npm install   # first time only
npm start
```
You should see:
```
✅ HTTP Server listening on port 3000
✅ WebSocket Server listening on port 3001
✅ Connected to MQTT broker
```

Verify it is healthy: open `http://localhost:3000/health` in a browser. You should see:
```json
{ "status": "healthy", "mqtt": true, "websocket": 0, "tags": 0 }
```

### Terminal 3 — Start the Vue Frontend
```bash
cd frontend
npm install   # first time only
npm run dev
```
Open the dashboard at `http://localhost:5173`. It will show **"Disconnected"** until Ignition starts publishing — that is expected.

---

## Part 2: Install the MQTT Transmission Module in Ignition

1. Download the **MQTT Transmission** module (`.modl` file) from [Cirrus Link Solutions](https://www.cirrus-link.com/mqtt-modules/).  
   *(A trial version is available — no license key needed to test.)*

2. In your browser, go to the **Ignition Gateway** web interface (typically `http://localhost:8088`).

3. Navigate to **Config → System → Modules**.

4. Click **Install or Upgrade a Module**, upload the `.modl` file, and follow the prompts.

5. **Restart the Ignition Gateway** when prompted.

---

## Part 3: Configure the MQTT Server Connection in Ignition

After the module is installed:

1. Go to **Config → MQTT Transmission → Servers**.
2. Click **Create new Server**.
3. Fill in the following:

| Field | Value |
|-------|-------|
| Server Name | `Local Mosquitto` |
| URL | `tcp://localhost:1883` |
| Username | *(leave blank)* |
| Password | *(leave blank)* |
| Keep Alive | `60` |
| Quality of Service | `0` |
| Retain | `false` |

4. Click **Save**. The status should change to **Connected**.

> **If Ignition is on a different machine in the future:** Replace `localhost` with the IP address of the machine running Docker (e.g., `tcp://192.168.1.100:1883`). Also ensure port 1883 is open in the firewall on that machine.

---

## Part 4: Configure the MQTT Transmitter in Ignition

1. Go to **Config → MQTT Transmission → Transmitters**.
2. Click **Create new Transmitter**.
3. Fill in the following:

| Field | Value | Why it matters |
|-------|-------|----------------|
| Transmitter Name | `EdgeNode01` | Any name |
| Enabled | ✓ | Must be checked |
| Server Set | `Local Mosquitto` | The server you just created |
| **Group ID** | `IgnitionDemo` | Must match `bridge-service/config.js` |
| **Edge Node ID** | `EdgeNode01` | Must match `bridge-service/config.js` |
| **Device ID** | `Device01` | Must match `bridge-service/config.js` |
| Publish Type | `Sparkplug B` | Required format |
| Tag Path | `/` | Publishes all tags (narrow down later) |

4. Click **Save**. The status should change to **Publishing**.

> [!IMPORTANT]
> The **Group ID**, **Edge Node ID**, and **Device ID** must exactly match what is in `bridge-service/config.js`:
> ```js
> sparkplug: {
>   groupId: 'IgnitionDemo',
>   edgeNodeId: 'EdgeNode01',
>   deviceId: 'Device01'
> }
> ```
> If these don't match, the bridge will not receive any data.

---

## Part 5: Create Tags in Ignition Designer

1. Open **Ignition Designer** and connect to your gateway.
2. Open the **Tag Browser** panel.
3. Create a folder structure like this (right-click → New Tag):

```
[default]/
└── MQTT Tags/
    ├── Motor/
    │   ├── Speed        (Data Type: Double)
    │   └── Temperature  (Data Type: Double)
    ├── Tank/
    │   ├── Level        (Data Type: Double)
    │   └── Pressure     (Data Type: Double)
    └── Process/
        ├── FlowRate     (Data Type: Double)
        └── Vibration    (Data Type: Double)
```

- Use **Memory Tags** if you want to manually enter values for testing.
- Use **OPC Tags** if you have real PLC/device data.
- Make sure to set an **initial value** on Memory Tags so they publish immediately.

---

## Part 6: Verify the Full Pipeline

### Step 1 — Check Ignition is publishing
In a terminal on the machine running Mosquitto:
```bash
docker exec -it ignition-mosquitto mosquitto_sub -h localhost -t "spBv1.0/+/+/+/+"
```
You should see binary output appearing every few seconds. This confirms Ignition is publishing.

### Step 2 — Check the bridge is receiving tags
Open `http://localhost:3000/tags` in your browser. You should see a JSON object with tag names and their latest values:
```json
{
  "IgnitionDemo/EdgeNode01/Device01/Motor/Speed": {
    "value": 75.3,
    "timestamp": "2026-01-01T00:00:00.000Z",
    "dataType": "Double"
  }
}
```

### Step 3 — Check the Vue dashboard
Open `http://localhost:5173`. The dashboard should now show:
- **Tag cards** for each Ignition tag
- **Live line charts** for numeric tags updating in real time

---

## Troubleshooting

| Symptom | Likely Cause | Fix |
|---------|-------------|-----|
| Ignition shows "Connection Refused" | Mosquitto not running | Run `docker-compose up mosquitto` |
| Bridge `/health` shows `"mqtt": false` | Bridge can't reach Mosquitto | Confirm Mosquitto started, then restart the bridge |
| Dashboard shows "Disconnected" | Bridge not running | Run `cd bridge-service && npm start` |
| Dashboard connects but shows no tags | Ignition not publishing yet | Check Transmitter status in Ignition → should say "Publishing" |
| Tags appear in `/health` but not dashboard | Group/Node/Device ID mismatch | Match `config.js` values with Ignition Transmitter settings |
| Ignition Transmitter status is "Error" | Wrong broker URL | Double-check the URL in MQTT Transmission → Servers |

---

## Ports Reference

| Port | Service | Used by |
|------|---------|---------|
| `1883` | Mosquitto MQTT (TCP) | Ignition, Bridge |
| `9001` | Mosquitto MQTT (WebSocket) | Browser-based MQTT clients |
| `3000` | Bridge HTTP API | Health checks, tag snapshot |
| `3001` | Bridge WebSocket | Vue 3 frontend |
| `5173` | Vue 3 Dev Server | Your browser |
| `8088` | Ignition Gateway | Designer, module config |

---

## Quick Start (All-in-One)

If dependencies are already installed, you can start everything in one terminal:
```bash
docker-compose up mosquitto &
npm run dev:all
```
*(You still need Mosquitto running before the bridge starts.)*
