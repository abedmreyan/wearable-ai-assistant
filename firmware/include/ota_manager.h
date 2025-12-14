#pragma once

#include <Arduino.h>

// OTA Update Manager for firmware updates over WiFi
// Supports both ArduinoOTA (local network) and HTTP updates (remote server)

class OTAManager {
public:
    OTAManager();

    // Initialize OTA services
    void begin(const char* hostname = "WearableAI");

    // Process OTA events (call in loop)
    void handle();

    // Check for updates from remote server
    bool checkForUpdate(const char* serverUrl);

    // Perform HTTP OTA update
    bool performUpdate(const char* firmwareUrl);

    // Get current firmware version
    const char* getVersion() const { return firmwareVersion; }

    // Set update check interval (ms)
    void setCheckInterval(uint32_t intervalMs) { checkInterval = intervalMs; }

    // Enable/disable auto-update checks
    void setAutoCheck(bool enabled) { autoCheckEnabled = enabled; }

    // Callbacks
    typedef void (*ProgressCallback)(int progress, int total);
    typedef void (*ErrorCallback)(int error, const char* message);
    
    void onProgress(ProgressCallback cb) { progressCallback = cb; }
    void onError(ErrorCallback cb) { errorCallback = cb; }

private:
    const char* firmwareVersion = DEVICE_VERSION;
    uint32_t checkInterval = 3600000; // 1 hour default
    uint32_t lastCheckTime = 0;
    bool autoCheckEnabled = false;
    
    ProgressCallback progressCallback = nullptr;
    ErrorCallback errorCallback = nullptr;

    void setupArduinoOTA(const char* hostname);
};

// Global instance
extern OTAManager ota;

