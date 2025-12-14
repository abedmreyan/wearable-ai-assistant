# Wearable AI Assistant Requirements

## Project Goal
Develop a complete, end-to-end wearable AI assistant using ESP32-S3, Azure, and Netlify. The system provides searchable, summarized, and speaker-identified archives of daily conversations.

## Core Components
1.  **Microcontroller**: ESP32-S3 (Audio capture, local wake word, power management)
2.  **Backend**: Microsoft Azure (Ingestion, storage, processing, API)
3.  **Frontend**: Netlify (Hosting), React/Next.js or Vue/Nuxt.js (UI)
4.  **Extensibility**: MCP Server Integration

## Detailed Specifications

### 1. ESP32-S3 Firmware (PlatformIO)
*   **Wake Word**: Local detection (TensorFlow Lite/Edge Impulse). Phrases: "Hey Assistant", "Go to sleep". Custom actions: "Start a note".
*   **Audio**: 16kHz, 16-bit mono capture. Buffer and stream to Azure via MQTT/HTTPS.
*   **Power**: Deep sleep utilization. <10mA idle consumption.

### 2. Azure Backend
*   **Ingestion**: Azure IoT Hub or Function (HTTP Trigger).
*   **Storage**: Azure Blob Storage (Raw audio).
*   **Processing**:
    *   **Diarization & Transcription**: Azure AI Speech.
    *   **Biometrics**: Azure AI Speaker Recognition (Enrollment & Recognition).
    *   **Summarization**: Azure OpenAI (GPT-4) with context-aware summaries.
*   **Database**: Azure Cosmos DB or PostgreSQL (Profiles, Transcripts, Summaries).
*   **API**: Azure Functions/App Service (REST API).

### 3. Frontend Web App (Netlify)
*   **Framework**: Next.js or Nuxt.js.
*   **Features**:
    *   Dashboard (Overview, Daily Summaries).
    *   Interaction View (Transcript, Speaker Labels, Notes).
    *   Speaker Management (Enrollment, History).
    *   Feedback Module (Confirm/Correct Speaker IDs).
    *   Search (Keywords, Speakers, Dates).

### 4. MCP Integration
*   Backend webhook/API to push data to registered MCP servers for external actions.

## Phasing Plan
1.  **Core Pipeline**: Audio -> Azure -> Transcription -> Simple Frontend.
2.  **Summarization & UI**: Add Azure OpenAI summaries, build full Web UI.
3.  **Biometrics**: Implement Speaker Recognition and Feedback Loop.
4.  **On-Device & MCP**: Local Wake Word, Backend Webhooks.
5.  **Optimization**: Power efficiency, Cloud costs, UI polish.

