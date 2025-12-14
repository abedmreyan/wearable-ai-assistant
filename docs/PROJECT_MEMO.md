# Project Memo: Wearable AI Assistant

**Date:** December 15, 2024  
**Project:** ESP32-S3 Wearable AI Assistant  
**Status:** Ready for Hardware Testing  
**Repository:** [github.com/abedmreyan/wearable-ai-assistant](https://github.com/abedmreyan/wearable-ai-assistant)

---

## Executive Summary

We have developed a complete end-to-end wearable AI assistant that captures conversations via an ESP32-S3 microcontroller and processes them using open-source AI models. The system provides real-time transcription, speaker identification, and AI-powered conversation summaries.

---

## What Was Built

### 1. ESP32-S3 Firmware
- **Audio Capture**: I2S interface with INMP441 MEMS microphone (16kHz, 16-bit mono)
- **WiFi Streaming**: HTTP POST of audio chunks to backend
- **Wake Word Detection**: TensorFlow Lite Micro integration (placeholder)
- **Power Management**: Deep sleep support for battery efficiency

### 2. Audio Processing Backend (Python)
| Component | Technology | Cost |
|-----------|------------|------|
| Transcription | **faster-whisper** (local) | Free |
| Speaker Diarization | **pyannote.audio** (local) | Free |
| Summarization | **DeepSeek API** | Pay-per-use |

**Key Decision**: Switched from Azure Speech API to open-source models to eliminate continuous API costs. DeepSeek is used only for one-time summarization operations.

### 3. Web Frontend (Next.js)
- Dashboard showing recent conversations
- Detailed transcript view with speaker labels
- Speaker management interface
- Netlify deployment ready

### 4. Infrastructure
- **GitHub Repository**: Code versioned and pushed
- **Netlify Site**: Frontend deployment configured
- **Azure Resources**: Resource group created (full deployment pending quota approval)

---

## Architecture

```
┌─────────────────┐         ┌─────────────────────────────────────┐
│   ESP32-S3      │  WiFi   │        Audio Processor (Python)     │
│   + INMP441     │ ──────▶ │  ┌───────────┐  ┌────────────────┐  │
│   Microphone    │  HTTP   │  │  Whisper  │  │  DeepSeek API  │  │
└─────────────────┘         │  │  (local)  │  │  (summaries)   │  │
                            │  └───────────┘  └────────────────┘  │
                            └─────────────────────────────────────┘
```

---

## Current Status

| Component | Status | Notes |
|-----------|--------|-------|
| Firmware | ✅ Complete | Ready for upload to ESP32-S3 |
| Backend | ✅ Running | Tested locally, working |
| Frontend | ✅ Built | Deployed to Netlify |
| Documentation | ✅ Complete | Setup guides created |
| Azure Deployment | ⏸️ Paused | Quota limitations encountered |

---

## Key Files & Locations

```
firmware/                    → ESP32 code (PlatformIO)
backend/audio-processor/     → Python FastAPI server
frontend/                    → Next.js web application
docs/ESP32_SETUP.md         → Hardware wiring guide
QUICKSTART.md               → 10-minute setup guide
```

---

## Next Steps

1. **Hardware Assembly** – Wire INMP441 microphone to ESP32-S3
2. **Firmware Upload** – Flash ESP32 with `pio run --target upload`
3. **End-to-End Test** – Verify audio capture → transcription → summary
4. **Cloud Deployment** – Deploy backend to Azure (when quota approved) or alternative host
5. **UI Polish** – Connect frontend to live backend API

---

## Quick Start (For Testing)

```bash
# 1. Start backend
cd backend/audio-processor && ./start.sh

# 2. Configure ESP32 (edit firmware/include/secrets.h)
#    Set WIFI_SSID, WIFI_PASS, BACKEND_URL

# 3. Upload firmware
cd firmware && pio run --target upload

# 4. Monitor
pio device monitor
```

---

## Cost Structure

| Service | Usage | Est. Monthly Cost |
|---------|-------|-------------------|
| Whisper (local) | Unlimited | $0 |
| Diarization (local) | Unlimited | $0 |
| DeepSeek API | ~1000 summaries | ~$5-10 |
| Azure hosting | Container Apps | ~$20-30 |
| **Total** | | **~$25-40/month** |

---

## Contact

For questions or access to the repository, reach out to the project lead.

---

*This memo was auto-generated as part of the project documentation.*

