#include "ota_manager.h"
#include "config.h"
#include <ArduinoOTA.h>
#include <HTTPClient.h>
#include <Update.h>

OTAManager ota;

OTAManager::OTAManager() {
    // Constructor
}

void OTAManager::begin(const char* hostname) {
    Serial.println("[OTA] Initializing OTA services...");
    setupArduinoOTA(hostname);
    Serial.printf("[OTA] Ready. Firmware version: %s\n", firmwareVersion);
}

void OTAManager::setupArduinoOTA(const char* hostname) {
    ArduinoOTA.setHostname(hostname);
    
    ArduinoOTA.onStart([]() {
        String type;
        if (ArduinoOTA.getCommand() == U_FLASH) {
            type = "firmware";
        } else {
            type = "filesystem";
        }
        Serial.printf("[OTA] Start updating %s\n", type.c_str());
    });
    
    ArduinoOTA.onEnd([]() {
        Serial.println("\n[OTA] Update complete!");
    });
    
    ArduinoOTA.onProgress([this](unsigned int progress, unsigned int total) {
        int percent = (progress / (total / 100));
        Serial.printf("[OTA] Progress: %u%%\r", percent);
        if (progressCallback) {
            progressCallback(progress, total);
        }
    });
    
    ArduinoOTA.onError([this](ota_error_t error) {
        const char* errorMsg;
        switch (error) {
            case OTA_AUTH_ERROR: errorMsg = "Auth Failed"; break;
            case OTA_BEGIN_ERROR: errorMsg = "Begin Failed"; break;
            case OTA_CONNECT_ERROR: errorMsg = "Connect Failed"; break;
            case OTA_RECEIVE_ERROR: errorMsg = "Receive Failed"; break;
            case OTA_END_ERROR: errorMsg = "End Failed"; break;
            default: errorMsg = "Unknown Error"; break;
        }
        Serial.printf("[OTA] Error[%u]: %s\n", error, errorMsg);
        if (errorCallback) {
            errorCallback(error, errorMsg);
        }
    });
    
    ArduinoOTA.begin();
}

void OTAManager::handle() {
    // Handle ArduinoOTA requests
    ArduinoOTA.handle();
    
    // Auto-check for updates if enabled
    if (autoCheckEnabled) {
        uint32_t now = millis();
        if (now - lastCheckTime > checkInterval) {
            lastCheckTime = now;
            // Trigger background update check
            // checkForUpdate(UPDATE_SERVER_URL);
        }
    }
}

bool OTAManager::checkForUpdate(const char* serverUrl) {
    Serial.printf("[OTA] Checking for updates at: %s\n", serverUrl);
    
    HTTPClient http;
    http.begin(String(serverUrl) + "/version.json");
    
    int httpCode = http.GET();
    if (httpCode != HTTP_CODE_OK) {
        Serial.printf("[OTA] Version check failed: %d\n", httpCode);
        http.end();
        return false;
    }
    
    String payload = http.getString();
    http.end();
    
    // Parse version JSON (simple string comparison for now)
    // In production, use ArduinoJson to parse properly
    if (payload.indexOf(firmwareVersion) == -1) {
        Serial.println("[OTA] New version available!");
        return true;
    }
    
    Serial.println("[OTA] Firmware is up to date");
    return false;
}

bool OTAManager::performUpdate(const char* firmwareUrl) {
    Serial.printf("[OTA] Downloading firmware from: %s\n", firmwareUrl);
    
    HTTPClient http;
    http.begin(firmwareUrl);
    
    int httpCode = http.GET();
    if (httpCode != HTTP_CODE_OK) {
        Serial.printf("[OTA] Download failed: %d\n", httpCode);
        http.end();
        return false;
    }
    
    int contentLength = http.getSize();
    if (contentLength <= 0) {
        Serial.println("[OTA] Invalid content length");
        http.end();
        return false;
    }
    
    bool canBegin = Update.begin(contentLength);
    if (!canBegin) {
        Serial.println("[OTA] Not enough space for update");
        http.end();
        return false;
    }
    
    WiFiClient* stream = http.getStreamPtr();
    
    size_t written = 0;
    uint8_t buffer[1024];
    
    while (http.connected() && written < contentLength) {
        size_t available = stream->available();
        if (available) {
            size_t readBytes = stream->readBytes(buffer, min(available, sizeof(buffer)));
            size_t writtenBytes = Update.write(buffer, readBytes);
            
            if (writtenBytes != readBytes) {
                Serial.println("[OTA] Write error");
                http.end();
                return false;
            }
            
            written += writtenBytes;
            
            if (progressCallback) {
                progressCallback(written, contentLength);
            }
        }
        delay(1);
    }
    
    http.end();
    
    if (Update.end()) {
        Serial.println("[OTA] Update successful, rebooting...");
        delay(1000);
        ESP.restart();
        return true;
    } else {
        Serial.printf("[OTA] Update failed: %s\n", Update.errorString());
        return false;
    }
}

