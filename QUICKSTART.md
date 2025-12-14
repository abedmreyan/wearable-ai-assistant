# 🚀 Quick Start Guide

Get your Wearable AI Assistant running in 10 minutes!

## Prerequisites

- **ESP32-S3** development board
- **INMP441** I2S microphone
- **Computer** with Python 3.9+ (for backend)
- **WiFi network** (2.4GHz, ESP32 and computer on same network)

---

## Step 1: Start the Backend (2 minutes)

```bash
cd backend/audio-processor
./start.sh
```

You'll see:
```
================================
  Wearable AI Audio Processor   
================================

Starting server...

Local URL:   http://localhost:8000
Network URL: http://192.168.1.100:8000

For ESP32, set BACKEND_URL to: http://192.168.1.100:8000
```

**Note your Network URL** - you'll need this for ESP32!

---

## Step 2: Wire the Microphone (5 minutes)

Connect INMP441 to ESP32-S3:

```
INMP441    →    ESP32-S3
───────────────────────
VDD        →    3.3V
GND        →    GND
SD         →    GPIO 41
WS         →    GPIO 42
SCK        →    GPIO 40
L/R        →    GND
```

---

## Step 3: Configure ESP32 (2 minutes)

```bash
cd firmware/include

# Create secrets file
cp secrets.h.template secrets.h

# Edit with your settings
```

Edit `secrets.h`:
```cpp
#define WIFI_SSID "YourWiFiName"
#define WIFI_PASS "YourWiFiPassword"
#define BACKEND_URL "http://192.168.1.100:8000"  // From Step 1
```

---

## Step 4: Upload Firmware (1 minute)

```bash
cd firmware

# Build and upload
pio run --target upload

# Monitor output
pio device monitor
```

---

## Step 5: Test It!

1. Watch the serial monitor for:
   ```
   [WiFi] Connected! IP: 192.168.1.50
   [Main] Ready and listening...
   ```

2. Speak near the microphone

3. Check backend logs for transcription results

---

## Troubleshooting

| Issue | Solution |
|-------|----------|
| WiFi won't connect | Check SSID/password, use 2.4GHz network |
| No audio detected | Check microphone wiring, verify GPIO pins |
| Backend unreachable | Ensure same network, check firewall |
| Build fails | Run `pio run --target clean` then retry |

---

## Architecture Overview

```
┌─────────────────┐      WiFi      ┌─────────────────┐
│    ESP32-S3     │  ──────────▶  │  Audio Processor │
│  + INMP441 Mic  │    HTTP POST   │   (Your PC)     │
└─────────────────┘                └─────────────────┘
                                          │
                           ┌──────────────┴──────────────┐
                           ▼                              ▼
                   ┌───────────────┐            ┌───────────────┐
                   │ faster-whisper│            │  DeepSeek API │
                   │ (Transcribe)  │            │  (Summarize)  │
                   └───────────────┘            └───────────────┘
```

---

## Next Steps

- 📖 Read full docs: `docs/ESP32_SETUP.md`
- 🔧 Customize wake words: `firmware/src/wake_word.cpp`
- ☁️ Deploy to cloud: See Azure deployment docs
- 🎨 Build frontend: `cd frontend && npm run dev`

---

## Need Help?

- Open an issue on GitHub
- Check existing issues for solutions
- Review the architecture docs in `docs/`

Happy hacking! 🎉

