#include <Arduino.h>
#include <WiFi.h>
#include <HTTPClient.h>
#include <driver/i2s.h>
#include "config.h"
#include "wake_word.h"
#include "power_manager.h"

// Audio buffer
int16_t audioBuffer[RECORDING_BUFFER_SIZE];
size_t audioBufferIndex = 0;
bool isRecording = false;

// State machine
enum class DeviceState {
    IDLE,
    LISTENING,
    RECORDING,
    STREAMING,
    PROCESSING
};

DeviceState deviceState = DeviceState::IDLE;

void setup_i2s() {
    Serial.println("[Audio] Configuring I2S...");
    
    i2s_config_t i2s_config = {
        .mode = (i2s_mode_t)(I2S_MODE_MASTER | I2S_MODE_RX),
        .sample_rate = AUDIO_SAMPLE_RATE,
        .bits_per_sample = I2S_BITS_PER_SAMPLE_16BIT,
        .channel_format = I2S_CHANNEL_FMT_ONLY_LEFT,
        .communication_format = I2S_COMM_FORMAT_I2S,
        .intr_alloc_flags = ESP_INTR_FLAG_LEVEL1,
        .dma_buf_count = 8,
        .dma_buf_len = 1024,
        .use_apll = false
    };

    i2s_pin_config_t pin_config = {
        .bck_io_num = I2S_SCK_PIN,
        .ws_io_num = I2S_WS_PIN,
        .data_out_num = -1,
        .data_in_num = I2S_SD_PIN
    };

    esp_err_t err = i2s_driver_install(I2S_NUM_0, &i2s_config, 0, NULL);
    if (err != ESP_OK) {
        Serial.printf("[Audio] I2S driver install failed: %d\n", err);
        return;
    }
    
    err = i2s_set_pin(I2S_NUM_0, &pin_config);
    if (err != ESP_OK) {
        Serial.printf("[Audio] I2S set pin failed: %d\n", err);
        return;
    }
    
    Serial.println("[Audio] I2S configured successfully");
}

void setup_wifi() {
    Serial.printf("[WiFi] Connecting to %s...\n", WIFI_SSID);
    
    WiFi.mode(WIFI_STA);
    WiFi.begin(WIFI_SSID, WIFI_PASS);

    int attempts = 0;
    while (WiFi.status() != WL_CONNECTED && attempts < 30) {
        delay(500);
        Serial.print(".");
        attempts++;
    }
    
    if (WiFi.status() == WL_CONNECTED) {
        Serial.println();
        Serial.printf("[WiFi] Connected! IP: %s\n", WiFi.localIP().toString().c_str());
    } else {
        Serial.println();
        Serial.println("[WiFi] Connection failed!");
    }
}

void streamAudioChunk(uint8_t* data, size_t len, const char* actionPhrase = nullptr) {
    if (WiFi.status() != WL_CONNECTED) {
        Serial.println("[Stream] WiFi not connected");
        return;
    }
    
    HTTPClient http;
    String url = String(AZURE_FUNCTION_URL) + "/ingestAudio";
    
    http.begin(url);
    http.addHeader("Content-Type", "audio/wav");
    http.addHeader("X-Device-ID", DEVICE_NAME);
    
    if (actionPhrase) {
        http.addHeader("X-Action-Phrase", actionPhrase);
    }
    
    int httpCode = http.POST(data, len);
    
    if (httpCode > 0) {
        Serial.printf("[Stream] Response: %d\n", httpCode);
    } else {
        Serial.printf("[Stream] Error: %s\n", http.errorToString(httpCode).c_str());
    }
    
    http.end();
}

void handleWakeWordResult(WakeWordResult result) {
    switch (result) {
        case WakeWordResult::WAKE_WORD:
            Serial.println("[Wake] Wake word detected!");
            deviceState = DeviceState::RECORDING;
            power.setState(PowerState::ACTIVE);
            digitalWrite(LED_RECORDING_PIN, HIGH);
            audioBufferIndex = 0;
            isRecording = true;
            break;
            
        case WakeWordResult::SLEEP_PHRASE:
            Serial.println("[Wake] Sleep phrase detected!");
            deviceState = DeviceState::IDLE;
            isRecording = false;
            digitalWrite(LED_RECORDING_PIN, LOW);
            // Stream any remaining audio
            if (audioBufferIndex > 0) {
                streamAudioChunk((uint8_t*)audioBuffer, audioBufferIndex * sizeof(int16_t));
                audioBufferIndex = 0;
            }
            power.setState(PowerState::LISTENING);
            break;
            
        case WakeWordResult::ACTION_NOTE:
            Serial.println("[Wake] Action: Start a note");
            streamAudioChunk((uint8_t*)audioBuffer, audioBufferIndex * sizeof(int16_t), ACTION_START_NOTE);
            break;
            
        case WakeWordResult::ACTION_REMEMBER:
            Serial.println("[Wake] Action: Remember this");
            streamAudioChunk((uint8_t*)audioBuffer, audioBufferIndex * sizeof(int16_t), ACTION_REMEMBER);
            break;
            
        default:
            break;
    }
}

void setup() {
    Serial.begin(115200);
    delay(1000);
    
    Serial.println();
    Serial.println("================================");
    Serial.printf("  %s v%s\n", DEVICE_NAME, DEVICE_VERSION);
    Serial.println("================================");
    
    // Initialize subsystems
    power.begin();
    setup_wifi();
    setup_i2s();
    
    if (!wakeWord.begin()) {
        Serial.println("[Error] Wake word engine failed to initialize!");
    }
    
    deviceState = DeviceState::LISTENING;
    Serial.println("[Main] Ready and listening...");
}

void loop() {
    // Read audio samples
    int16_t samples[1024];
    size_t bytesRead = 0;
    
    esp_err_t result = i2s_read(I2S_NUM_0, samples, sizeof(samples), &bytesRead, 100);
    
    if (result != ESP_OK || bytesRead == 0) {
        return;
    }
    
    size_t samplesRead = bytesRead / sizeof(int16_t);
    
    // Process based on current state
    switch (deviceState) {
        case DeviceState::LISTENING:
        case DeviceState::IDLE:
            {
                // Run wake word detection
                WakeWordResult wakeResult = wakeWord.process(samples, samplesRead);
                if (wakeResult != WakeWordResult::NONE) {
                    handleWakeWordResult(wakeResult);
                }
                
                // Check power management
                if (power.shouldReducePower()) {
                    if (power.getState() == PowerState::LISTENING) {
                        Serial.println("[Power] Entering deep sleep due to inactivity");
                        power.enterDeepSleep(DEEP_SLEEP_TIMEOUT_MS);
                    }
                }
            }
            break;
            
        case DeviceState::RECORDING:
            {
                // Buffer audio for streaming
                size_t spaceLeft = RECORDING_BUFFER_SIZE - audioBufferIndex;
                size_t toCopy = min(samplesRead, spaceLeft);
                
                memcpy(&audioBuffer[audioBufferIndex], samples, toCopy * sizeof(int16_t));
                audioBufferIndex += toCopy;
                
                // Check for buffer full or streaming threshold
                if (audioBufferIndex >= RECORDING_BUFFER_SIZE - STREAMING_CHUNK_SIZE) {
                    deviceState = DeviceState::STREAMING;
                }
                
                // Still check for sleep phrase while recording
                WakeWordResult wakeResult = wakeWord.process(samples, samplesRead);
                if (wakeResult == WakeWordResult::SLEEP_PHRASE) {
                    handleWakeWordResult(wakeResult);
                } else if (wakeResult == WakeWordResult::ACTION_NOTE || 
                           wakeResult == WakeWordResult::ACTION_REMEMBER) {
                    handleWakeWordResult(wakeResult);
                }
                
                power.resetActivityTimer();
            }
            break;
            
        case DeviceState::STREAMING:
            {
                // Stream buffered audio
                Serial.printf("[Stream] Sending %d bytes\n", audioBufferIndex * sizeof(int16_t));
                streamAudioChunk((uint8_t*)audioBuffer, audioBufferIndex * sizeof(int16_t));
                audioBufferIndex = 0;
                deviceState = DeviceState::RECORDING;
            }
            break;
            
        case DeviceState::PROCESSING:
            // Waiting for backend response (future enhancement)
            break;
    }
    
    // Small delay for power efficiency
    if (deviceState == DeviceState::LISTENING || deviceState == DeviceState::IDLE) {
        delay(10);
    }
}
