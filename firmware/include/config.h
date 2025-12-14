#pragma once

#include <Arduino.h>

// Device Configuration
#define DEVICE_NAME "WearableAI"
#define DEVICE_VERSION "1.0.0"

// WiFi Credentials (Override in secrets.h)
#ifndef WIFI_SSID
#define WIFI_SSID "YOUR_SSID"
#endif

#ifndef WIFI_PASS
#define WIFI_PASS "YOUR_PASSWORD"
#endif

// Backend URL (local audio processor or Azure)
#ifndef BACKEND_URL
#define BACKEND_URL "http://localhost:8000"  // Local: http://localhost:8000, Azure: https://your-function.azurewebsites.net/api
#endif

// Legacy Azure support
#ifndef AZURE_FUNCTION_URL
#define AZURE_FUNCTION_URL BACKEND_URL
#endif

// Audio Configuration
#define AUDIO_SAMPLE_RATE 16000
#define AUDIO_BITS_PER_SAMPLE 16
#define AUDIO_CHANNELS 1

// I2S Pins (INMP441 Microphone)
#define I2S_WS_PIN 42
#define I2S_SD_PIN 41
#define I2S_SCK_PIN 40

// Wake Word Detection
#define WAKE_WORD_THRESHOLD 0.85f
#define SLEEP_PHRASE_THRESHOLD 0.80f
#define SILENCE_TIMEOUT_MS 5000
#define DEEP_SLEEP_TIMEOUT_MS 60000

// Recording Settings
#define RECORDING_BUFFER_SIZE 32000  // ~2 seconds at 16kHz
#define STREAMING_CHUNK_SIZE 4096

// Power Management
#define LOW_POWER_MODE_ENABLED true
#define BATTERY_ADC_PIN 1

// LED Indicators (optional)
#define LED_RECORDING_PIN 2
#define LED_PROCESSING_PIN 4

// Action Phrases
#define ACTION_START_NOTE "start a note"
#define ACTION_REMEMBER "remember this"
#define ACTION_SUMMARIZE "summarize"
