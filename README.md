# Wearable AI Assistant

A complete end-to-end wearable AI assistant that captures conversations, transcribes them with speaker identification, generates AI summaries, and provides a searchable archive through a modern web interface.

![Architecture Overview](docs/architecture.png)

## 🌟 Features

- **🎙️ Wake Word Detection** - Local on-device wake word using TensorFlow Lite Micro
- **🔊 High-Quality Audio Capture** - 16kHz, 16-bit mono with I2S microphone
- **📝 Automatic Transcription** - Azure AI Speech with speaker diarization
- **🧠 AI Summarization** - GPT-4 powered summaries with key points and action items
- **👤 Voice Biometrics** - Identify speakers by their voice signature
- **🔔 MCP Webhooks** - Push events to external services (calendars, task managers, etc.)
- **🔋 Power Optimized** - Deep sleep modes for all-day battery life
- **📱 Modern Web UI** - Beautiful, responsive dashboard hosted on Netlify

## 📁 Project Structure

```
├── firmware/           # ESP32-S3 PlatformIO project
│   ├── include/        # Header files
│   ├── src/            # Source files
│   └── platformio.ini  # PlatformIO configuration
│
├── backend/            # Azure Functions backend
│   ├── src/
│   │   ├── functions/  # API endpoints
│   │   └── lib/        # Shared libraries
│   ├── infra/          # Bicep IaC templates
│   └── package.json
│
├── frontend/           # Next.js web application
│   ├── app/            # App router pages
│   ├── components/     # React components
│   ├── lib/            # Utilities and API client
│   └── package.json
│
└── docs/               # Documentation
```

## 🚀 Quick Start

### Prerequisites

- [Node.js 18+](https://nodejs.org/)
- [PlatformIO](https://platformio.org/)
- [Azure CLI](https://docs.microsoft.com/cli/azure/)
- [Azure Subscription](https://azure.microsoft.com/)

### 1. Deploy Azure Infrastructure

```bash
cd backend/infra

# Login to Azure
az login

# Create resource group
az group create --name wearable-ai-rg --location eastus

# Deploy infrastructure
az deployment group create \
  --resource-group wearable-ai-rg \
  --template-file main.bicep \
  --parameters @parameters.json
```

### 2. Deploy Backend Functions

```bash
cd backend

# Install dependencies
npm install

# Build
npm run build

# Deploy to Azure (requires Azure Functions Core Tools)
func azure functionapp publish <your-function-app-name>
```

### 3. Deploy Frontend

```bash
cd frontend

# Install dependencies
npm install

# Create .env.local
echo "NEXT_PUBLIC_API_URL=https://<your-function-app>.azurewebsites.net/api" > .env.local

# Build and deploy to Netlify
npm run build
npx netlify deploy --prod
```

### 4. Flash Firmware

```bash
cd firmware

# Update WiFi credentials in include/config.h
# Update Azure endpoint in include/config.h

# Build and upload
pio run --target upload

# Monitor serial output
pio device monitor
```

## 🔧 Hardware Setup

### Required Components

| Component | Description | Link |
|-----------|-------------|------|
| ESP32-S3-DevKitC-1 | Main microcontroller | [Espressif](https://docs.espressif.com/projects/esp-idf/en/latest/esp32s3/hw-reference/esp32s3/user-guide-devkitc-1.html) |
| INMP441 | I2S MEMS Microphone | [Datasheet](https://invensense.tdk.com/products/digital/inmp441/) |
| LiPo Battery | 3.7V, 1000mAh+ recommended | - |
| TP4056 | Battery charging module | - |

### Wiring Diagram

```
ESP32-S3          INMP441
---------         -------
GPIO42  ------->  WS (Word Select)
GPIO41  ------->  SD (Serial Data)
GPIO40  ------->  SCK (Clock)
3.3V    ------->  VDD
GND     ------->  GND
GND     ------->  L/R (Left channel)
```

## 📚 API Reference

### Interactions

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/interactions` | List all interactions |
| GET | `/api/interactions/{id}` | Get interaction details |
| GET | `/api/interactions/{id}/suggestions` | Get speaker suggestions |
| POST | `/api/interactions/{id}/feedback` | Submit speaker feedback |

### Speakers

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/speakers` | List all speakers |
| POST | `/api/speakers` | Create new speaker |
| DELETE | `/api/speakers/{id}` | Delete speaker |
| POST | `/api/speakers/{id}/enroll` | Enroll voice sample |

### Webhooks

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/webhooks` | List all webhooks |
| POST | `/api/webhooks` | Register webhook |
| PATCH | `/api/webhooks/{id}` | Update webhook |
| DELETE | `/api/webhooks/{id}` | Delete webhook |
| POST | `/api/webhooks/{id}/test` | Test webhook delivery |

### Webhook Events

| Event | Description |
|-------|-------------|
| `interaction.created` | New interaction started |
| `interaction.transcribed` | Transcription complete |
| `interaction.summarized` | Summary generated |
| `action.note` | "Start a note" phrase detected |
| `action.remember` | "Remember this" phrase detected |
| `action.summarize` | "Summarize" phrase detected |

## ⚡ Power Management

The device has three power states:

| State | CPU Freq | Current Draw | Description |
|-------|----------|--------------|-------------|
| ACTIVE | 240 MHz | ~150mA | Recording and streaming |
| LISTENING | 80 MHz | ~50mA | Wake word detection only |
| DEEP_SLEEP | - | <10µA | Timer-based wake |

### Battery Life Estimates

| Usage Pattern | Battery (1000mAh) |
|---------------|-------------------|
| Always listening | ~20 hours |
| 2 hours active/day | ~3 days |
| Occasional use | ~1 week |

## 🔐 Security Considerations

- All communications use HTTPS/TLS
- Webhook payloads include HMAC-SHA256 signatures
- Audio stored encrypted at rest in Azure Blob Storage
- Voice biometric profiles are user-specific
- API endpoints support authentication (configure in production)

## 🛠️ Development

### Running Locally

**Backend:**
```bash
cd backend
npm install
npm start  # Requires Azure Functions Core Tools
```

**Frontend:**
```bash
cd frontend
npm install
npm run dev
```

### Testing

```bash
# Backend
cd backend && npm test

# Frontend
cd frontend && npm test
```

## 📈 Monitoring

- **Azure Application Insights** - Backend telemetry and logs
- **Netlify Analytics** - Frontend performance metrics
- **Device Serial** - Firmware debug output

## 🗺️ Roadmap

- [ ] Mobile app (React Native)
- [ ] Multi-language support
- [ ] Real-time streaming transcription
- [ ] Integration with popular productivity tools
- [ ] Custom wake word training
- [ ] Edge AI for offline summarization

## 📄 License

MIT License - See [LICENSE](LICENSE) for details.

## 🤝 Contributing

Contributions are welcome! Please read our [Contributing Guide](CONTRIBUTING.md) first.

## 📞 Support

- 📧 Email: support@wearableai.example.com
- 💬 Discord: [Join our community](#)
- 📖 Docs: [Full documentation](docs/)

