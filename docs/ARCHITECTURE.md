# Architecture Overview

## System Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           WEARABLE AI ASSISTANT                             │
└─────────────────────────────────────────────────────────────────────────────┘

                    ┌─────────────────────────────┐
                    │      ESP32-S3 DEVICE        │
                    │  ┌─────────────────────┐    │
                    │  │  Wake Word Engine   │    │
                    │  │  (TensorFlow Lite)  │    │
                    │  └──────────┬──────────┘    │
                    │             │               │
                    │  ┌──────────▼──────────┐    │
                    │  │   I2S Microphone    │    │
                    │  │   Audio Capture     │    │
                    │  └──────────┬──────────┘    │
                    │             │               │
                    │  ┌──────────▼──────────┐    │
                    │  │   Power Manager     │    │
                    │  │   (Deep Sleep)      │    │
                    │  └──────────┬──────────┘    │
                    └─────────────┼───────────────┘
                                  │
                                  │ HTTPS/WiFi
                                  ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                              AZURE CLOUD                                     │
│                                                                              │
│  ┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐         │
│  │  Azure Blob     │    │ Azure Functions │    │  Cosmos DB      │         │
│  │  Storage        │◄───┤                 ├───►│                 │         │
│  │  (Audio Files)  │    │  • ingestAudio  │    │  • interactions │         │
│  └─────────────────┘    │  • processAudio │    │  • speakers     │         │
│                         │  • interactions │    │  • webhooks     │         │
│                         │  • speakers     │    └─────────────────┘         │
│                         │  • webhooks     │                                 │
│                         │  • feedback     │                                 │
│                         └────────┬────────┘                                 │
│                                  │                                          │
│         ┌────────────────────────┼────────────────────────┐                │
│         │                        │                        │                │
│         ▼                        ▼                        ▼                │
│  ┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐         │
│  │  Azure AI       │    │  Azure OpenAI   │    │  Azure Speaker  │         │
│  │  Speech         │    │  Service        │    │  Recognition    │         │
│  │                 │    │                 │    │                 │         │
│  │  • Transcribe   │    │  • Summarize    │    │  • Enroll       │         │
│  │  • Diarize      │    │  • Key Points   │    │  • Identify     │         │
│  └─────────────────┘    │  • Actions      │    └─────────────────┘         │
│                         └─────────────────┘                                 │
│                                                                              │
└─────────────────────────────────────────────────────────────────────────────┘
                                  │
                                  │ REST API
                                  ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                              NETLIFY                                         │
│                                                                              │
│  ┌─────────────────────────────────────────────────────────────────────┐    │
│  │                        NEXT.JS FRONTEND                              │    │
│  │                                                                      │    │
│  │   ┌───────────────┐  ┌───────────────┐  ┌───────────────┐          │    │
│  │   │   Dashboard   │  │  Interaction  │  │    Speaker    │          │    │
│  │   │               │  │    Detail     │  │   Management  │          │    │
│  │   │  • Stats      │  │               │  │               │          │    │
│  │   │  • Recent     │  │  • Transcript │  │  • Add/Delete │          │    │
│  │   │  • Search     │  │  • Summary    │  │  • Enroll     │          │    │
│  │   └───────────────┘  │  • Feedback   │  │  • Status     │          │    │
│  │                      └───────────────┘  └───────────────┘          │    │
│  │                                                                      │    │
│  └─────────────────────────────────────────────────────────────────────┘    │
│                                                                              │
└─────────────────────────────────────────────────────────────────────────────┘
                                  │
                                  │ Webhooks
                                  ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                          EXTERNAL INTEGRATIONS                               │
│                                                                              │
│   ┌───────────────┐  ┌───────────────┐  ┌───────────────┐                  │
│   │   Calendar    │  │  Task Manager │  │  Note Taking  │                  │
│   │   (Google)    │  │  (Todoist)    │  │  (Notion)     │                  │
│   └───────────────┘  └───────────────┘  └───────────────┘                  │
│                                                                              │
└─────────────────────────────────────────────────────────────────────────────┘
```

## Data Flow

### 1. Audio Capture Flow

```
User speaks "Hey Assistant"
        │
        ▼
┌───────────────────┐
│ Wake Word Engine  │──── No match ────► Continue listening
│ (TensorFlow Lite) │
└────────┬──────────┘
         │ Match detected
         ▼
┌───────────────────┐
│ Start Recording   │
│ (I2S @ 16kHz)     │
└────────┬──────────┘
         │
         ▼
┌───────────────────┐
│ Buffer Audio      │
│ (32KB chunks)     │
└────────┬──────────┘
         │
         ▼
┌───────────────────┐
│ Stream to Azure   │
│ (HTTPS POST)      │
└───────────────────┘
```

### 2. Processing Pipeline

```
Audio arrives at Azure
        │
        ▼
┌───────────────────┐
│ Blob Storage      │──── Trigger ────►┌───────────────────┐
│ (audio-uploads)   │                  │ processAudio      │
└───────────────────┘                  │ Function          │
                                       └────────┬──────────┘
                                                │
                    ┌───────────────────────────┼───────────────────────────┐
                    │                           │                           │
                    ▼                           ▼                           ▼
           ┌───────────────┐           ┌───────────────┐           ┌───────────────┐
           │ Transcribe    │           │ Diarize       │           │ Identify      │
           │ (Speech API)  │           │ (Speaker A/B) │           │ (Biometrics)  │
           └───────┬───────┘           └───────┬───────┘           └───────┬───────┘
                   │                           │                           │
                   └───────────────────────────┼───────────────────────────┘
                                               │
                                               ▼
                                    ┌───────────────────┐
                                    │ Summarize         │
                                    │ (Azure OpenAI)    │
                                    └────────┬──────────┘
                                             │
                                             ▼
                                    ┌───────────────────┐
                                    │ Save to Cosmos DB │
                                    └────────┬──────────┘
                                             │
                                             ▼
                                    ┌───────────────────┐
                                    │ Dispatch Webhooks │
                                    └───────────────────┘
```

### 3. User Feedback Loop

```
User views transcript
        │
        ▼
┌───────────────────┐
│ See "Speaker A"   │
│ (unidentified)    │
└────────┬──────────┘
         │ Click to identify
         ▼
┌───────────────────┐
│ Select from       │
│ enrolled speakers │
└────────┬──────────┘
         │
         ▼
┌───────────────────┐
│ POST /feedback    │
│ confirmedId=xyz   │
└────────┬──────────┘
         │
         ▼
┌───────────────────┐
│ Update segment    │
│ "Speaker A" → "John" │
└────────┬──────────┘
         │
         ▼
┌───────────────────┐
│ Improve future    │
│ identification    │
└───────────────────┘
```

## Component Details

### ESP32-S3 Firmware

| Module | File | Purpose |
|--------|------|---------|
| Main | `main.cpp` | State machine and coordination |
| Wake Word | `wake_word.cpp` | TFLite inference for phrase detection |
| Power | `power_manager.cpp` | Sleep modes and battery monitoring |
| OTA | `ota_manager.cpp` | Over-the-air firmware updates |
| Config | `config.h` | Hardware pins and constants |

### Azure Functions

| Function | Trigger | Purpose |
|----------|---------|---------|
| ingestAudio | HTTP POST | Receive and store audio |
| processAudio | Blob | Transcribe, summarize, webhook |
| interactions | HTTP | CRUD for interactions |
| speakers | HTTP | CRUD for speaker profiles |
| webhooks | HTTP | CRUD for webhook configs |
| feedback | HTTP | Speaker ID confirmation |

### Frontend Pages

| Route | Component | Purpose |
|-------|-----------|---------|
| `/` | Dashboard | Overview and stats |
| `/interactions/[id]` | Detail | Transcript and summary |
| `/speakers` | Management | Enroll voice profiles |

## Security Architecture

```
┌─────────────────────────────────────────────────────────┐
│                     SECURITY LAYERS                      │
├─────────────────────────────────────────────────────────┤
│                                                          │
│  Device ◄──── HTTPS/TLS ────► Azure Functions           │
│                                                          │
│  Browser ◄──── HTTPS ────► Netlify CDN                  │
│                                                          │
│  Functions ◄──── Managed Identity ────► Azure Services  │
│                                                          │
│  Webhooks ◄──── HMAC-SHA256 Signature ────► External    │
│                                                          │
│  Data ◄──── Encryption at Rest ────► Cosmos DB/Blob    │
│                                                          │
└─────────────────────────────────────────────────────────┘
```

## Scalability Considerations

- **Serverless**: Azure Functions scale automatically
- **Cosmos DB**: Partitioned by userId for horizontal scale
- **Blob Storage**: Unlimited audio storage capacity
- **CDN**: Netlify edge caching for frontend
- **Async Processing**: Blob triggers decouple ingestion from processing

