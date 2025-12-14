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

// Create WAV header for raw PCM data
void createWavHeader(uint8_t* header, uint32_t dataSize) {
    uint32_t sampleRate = AUDIO_SAMPLE_RATE;
    uint16_t bitsPerSample = AUDIO_BITS_PER_SAMPLE;
    uint16_t numChannels = AUDIO_CHANNELS;
    uint32_t byteRate = sampleRate * numChannels * bitsPerSample / 8;
    uint16_t blockAlign = numChannels * bitsPerSample / 8;
    uint32_t chunkSize = 36 + dataSize;
    
    // RIFF header
    header[0] = 'R'; header[1] = 'I'; header[2] = 'F'; header[3] = 'F';
    header[4] = chunkSize & 0xFF; header[5] = (chunkSize >> 8) & 0xFF;
    header[6] = (chunkSize >> 16) & 0xFF; header[7] = (chunkSize >> 24) & 0xFF;
    header[8] = 'W'; header[9] = 'A'; header[10] = 'V'; header[11] = 'E';
    
    // fmt chunk
    header[12] = 'f'; header[13] = 'm'; header[14] = 't'; header[15] = ' ';
    header[16] = 16; header[17] = 0; header[18] = 0; header[19] = 0; // Subchunk1Size
    header[20] = 1; header[21] = 0; // AudioFormat (PCM)
    header[22] = numChannels & 0xFF; header[23] = (numChannels >> 8) & 0xFF;
    header[24] = sampleRate & 0xFF; header[25] = (sampleRate >> 8) & 0xFF;
    header[26] = (sampleRate >> 16) & 0xFF; header[27] = (sampleRate >> 24) & 0xFF;
    header[28] = byteRate & 0xFF; header[29] = (byteRate >> 8) & 0xFF;
    header[30] = (byteRate >> 16) & 0xFF; header[31] = (byteRate >> 24) & 0xFF;
    header[32] = blockAlign & 0xFF; header[33] = (blockAlign >> 8) & 0xFF;
    header[34] = bitsPerSample & 0xFF; header[35] = (bitsPerSample >> 8) & 0xFF;
    
    // data chunk
    header[36] = 'd'; header[37] = 'a'; header[38] = 't'; header[39] = 'a';
    header[40] = dataSize & 0xFF; header[41] = (dataSize >> 8) & 0xFF;
    header[42] = (dataSize >> 16) & 0xFF; header[43] = (dataSize >> 24) & 0xFF;
}

void streamAudioChunk(uint8_t* data, size_t len, const char* actionPhrase = nullptr) {
    if (WiFi.status() != WL_CONNECTED) {
        Serial.println("[Stream] WiFi not connected");
        return;
    }
    
    HTTPClient http;
    // Use /process endpoint for full processing (transcription + diarization + summary)
    String url = String(BACKEND_URL) + "/process";
    
    http.begin(url);
    http.setTimeout(30000);  // 30 second timeout for processing
    
    // Create multipart form data with WAV file
    String boundary = "----ESP32AudioBoundary";
    http.addHeader("Content-Type", "multipart/form-data; boundary=" + boundary);
    http.addHeader("X-Device-ID", DEVICE_NAME);
    
    if (actionPhrase) {
        http.addHeader("X-Action-Phrase", actionPhrase);
    }
    
    // Create WAV header
    uint8_t wavHeader[44];
    createWavHeader(wavHeader, len);
    
    // Build multipart body
    String bodyStart = "--" + boundary + "\r\n";
    bodyStart += "Content-Disposition: form-data; name=\"file\"; filename=\"audio.wav\"\r\n";
    bodyStart += "Content-Type: audio/wav\r\n\r\n";
    
    String bodyEnd = "\r\n--" + boundary + "--\r\n";
    
    // Calculate total size
    size_t totalSize = bodyStart.length() + 44 + len + bodyEnd.length();
    
    // Allocate buffer for complete request
    uint8_t* requestBody = (uint8_t*)malloc(totalSize);
    if (!requestBody) {
        Serial.println("[Stream] Memory allocation failed");
        return;
    }
    
    // Build request body
    size_t offset = 0;
    memcpy(requestBody + offset, bodyStart.c_str(), bodyStart.length());
    offset += bodyStart.length();
    memcpy(requestBody + offset, wavHeader, 44);
    offset += 44;
    memcpy(requestBody + offset, data, len);
    offset += len;
    memcpy(requestBody + offset, bodyEnd.c_str(), bodyEnd.length());
    
    int httpCode = http.POST(requestBody, totalSize);
    
    if (httpCode > 0) {
        Serial.printf("[Stream] Response: %d\n", httpCode);
        if (httpCode == HTTP_CODE_OK) {
            String response = http.getString();
            Serial.printf("[Stream] Processed: %s\n", response.substring(0, 200).c_str());
        }
    } else {
        Serial.printf("[Stream] Error: %s\n", http.errorToString(httpCode).c_str());
    }
    
    free(requestBody);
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
