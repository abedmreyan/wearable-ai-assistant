#pragma once

#include <Arduino.h>

// TensorFlow Lite Micro model interface for wake word detection
// This is a placeholder for the actual TFLite model integration

enum class WakeWordResult {
    NONE,
    WAKE_WORD,      // "Hey Assistant"
    SLEEP_PHRASE,   // "Go to sleep"
    ACTION_NOTE,    // "Start a note"
    ACTION_REMEMBER // "Remember this"
};

class WakeWordEngine {
public:
    WakeWordEngine();
    ~WakeWordEngine();

    // Initialize the TFLite model
    bool begin();

    // Process audio samples and detect wake words
    // Returns the detected phrase or NONE
    WakeWordResult process(const int16_t* samples, size_t sampleCount);

    // Get confidence score of last detection
    float getConfidence() const { return lastConfidence; }

    // Check if engine is ready
    bool isReady() const { return initialized; }

private:
    bool initialized = false;
    float lastConfidence = 0.0f;
    
    // TFLite model buffer (would be loaded from SPIFFS or embedded)
    uint8_t* modelBuffer = nullptr;
    size_t modelSize = 0;

    // Feature extraction
    void extractFeatures(const int16_t* samples, size_t count, float* features);
    
    // Run inference
    WakeWordResult runInference(const float* features);
};

// Global instance
extern WakeWordEngine wakeWord;

