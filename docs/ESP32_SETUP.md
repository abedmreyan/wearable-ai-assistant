# ESP32-S3 Wearable AI Setup Guide

Complete hardware and software setup for the ESP32-S3 wearable AI assistant.

## Hardware Requirements

### Core Components

| Component | Recommended Model | Purpose |
|-----------|-------------------|---------|
| **Microcontroller** | ESP32-S3 DevKit | Main processor with WiFi |
| **Microphone** | INMP441 I2S MEMS | Audio capture |
| **Battery** | 3.7V LiPo 500mAh+ | Power source |
| **Power Module** | TP4056 or similar | Battery charging |

### Optional Components

| Component | Purpose |
|-----------|---------|
| Status LED (3mm) | Recording indicator |
| Push button | Manual control |
| 3D printed case | Enclosure |

---

## Wiring Diagram

### INMP441 Microphone to ESP32-S3

```
INMP441          ESP32-S3
─────────────────────────
VDD     ────────  3.3V
GND     ────────  GND
SD      ────────  GPIO 41
WS      ────────  GPIO 42
SCK     ────────  GPIO 40
L/R     ────────  GND (left channel)
```

### Status LED (Optional)

```
LED (Recording)  ────────  GPIO 2  (with 220Ω resistor)
LED (Processing) ────────  GPIO 4  (with 220Ω resistor)
```

### Battery Connection

```
LiPo Battery (+) ────────  VIN (or battery connector)
LiPo Battery (-) ────────  GND
```

---

## Software Setup

### 1. Install PlatformIO

```bash
# Install PlatformIO CLI
pip install platformio

# Or use VS Code extension
# Install "PlatformIO IDE" from VS Code marketplace
```

### 2. Clone the Repository

```bash
git clone https://github.com/abedmreyan/wearable-ai-assistant.git
cd wearable-ai-assistant/firmware
```

### 3. Configure Credentials

```bash
# Copy the template
cp include/secrets.h.template include/secrets.h

# Edit with your values
nano include/secrets.h
```

Edit `secrets.h` with your WiFi credentials and backend URL:

```cpp
#define WIFI_SSID "YourWiFiName"
#define WIFI_PASS "YourWiFiPassword"
#define BACKEND_URL "http://YOUR_BACKEND_IP:8000"
```

### 4. Build and Upload

```bash
# Build the firmware
pio run

# Upload to ESP32-S3
pio run --target upload

# Monitor serial output
pio device monitor
```

---

## Backend Setup

### Option A: Local Development

Run the audio processor on your computer:

```bash
cd backend/audio-processor
python -m venv venv
source venv/bin/activate  # or venv\Scripts\activate on Windows
pip install -r requirements.txt
python -m uvicorn main:app --host 0.0.0.0 --port 8000
```

Set `BACKEND_URL` to your computer's IP:
```cpp
#define BACKEND_URL "http://192.168.1.100:8000"
```

### Option B: Azure Container Apps

After deployment, set `BACKEND_URL` to your Azure endpoint:
```cpp
#define BACKEND_URL "https://audio-processor.eastus.azurecontainerapps.io"
```

---

## Testing the Setup

### 1. Serial Monitor Check

After uploading, open serial monitor (115200 baud):

```
================================
  WearableAI v1.0.0
================================
[WiFi] Connecting to YourWiFi...
[WiFi] Connected! IP: 192.168.1.50
[Audio] I2S configured successfully
[Main] Ready and listening...
```

### 2. Backend Health Check

From ESP32's network, test the backend:

```bash
curl http://YOUR_BACKEND_IP:8000/health
# Should return: {"status": "healthy", ...}
```

### 3. Audio Capture Test

Speak near the microphone and watch serial output:
- Recording should start automatically
- Audio chunks are sent to backend
- Transcription results displayed

---

## Troubleshooting

### WiFi Connection Failed

- Verify SSID and password are correct
- Check 2.4GHz network (ESP32 doesn't support 5GHz)
- Ensure router is within range

### No Audio Captured

- Check microphone wiring (especially L/R to GND)
- Verify I2S pins match config.h settings
- Try swapping SD and SCK pins

### Backend Connection Error

- Verify backend is running and accessible
- Check firewall allows port 8000
- Ensure ESP32 and backend are on same network

### Build Errors

```bash
# Clean build files
pio run --target clean

# Update PlatformIO
pio upgrade

# Reinstall platforms
pio platform update
```

---

## Power Consumption

| Mode | Current Draw | Notes |
|------|--------------|-------|
| Active Recording | ~120mA | WiFi + I2S active |
| Listening | ~80mA | WiFi connected, I2S active |
| Deep Sleep | ~10µA | Wakes on timer/button |

With a 500mAh battery:
- Active use: ~4 hours
- Mixed use: ~6 hours
- With power management: ~8+ hours

---

## Pin Reference (ESP32-S3 DevKit)

```
┌───────────────────────────────────────┐
│                ESP32-S3               │
│                                       │
│  GPIO 40 ── I2S SCK (Clock)          │
│  GPIO 41 ── I2S SD (Data)            │
│  GPIO 42 ── I2S WS (Word Select)     │
│  GPIO 2  ── LED Recording            │
│  GPIO 4  ── LED Processing           │
│  GPIO 1  ── Battery ADC              │
│                                       │
│  3.3V    ── Microphone VDD           │
│  GND     ── Microphone GND           │
│                                       │
└───────────────────────────────────────┘
```

---

## Next Steps

1. ✅ Hardware assembled and wired
2. ✅ Firmware configured and uploaded
3. ✅ Backend running and accessible
4. 🔄 Test audio capture and processing
5. 🔄 Deploy to production (Azure)
6. 🔄 Add custom wake word (optional)

