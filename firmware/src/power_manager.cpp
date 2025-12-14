#include "power_manager.h"
#include <esp_sleep.h>
#include <esp_pm.h>
#include <driver/rtc_io.h>

PowerManager power;

PowerManager::PowerManager() {
    lastActivityTime = millis();
}

void PowerManager::begin() {
    Serial.println("[Power] Initializing power management...");
    
    // Configure CPU frequency scaling for power saving
    #if LOW_POWER_MODE_ENABLED
    esp_pm_config_esp32s3_t pm_config = {
        .max_freq_mhz = 240,
        .min_freq_mhz = 80,
        .light_sleep_enable = true
    };
    esp_pm_configure(&pm_config);
    #endif
    
    // Configure battery ADC
    pinMode(BATTERY_ADC_PIN, INPUT);
    
    // Configure LED pins
    pinMode(LED_RECORDING_PIN, OUTPUT);
    pinMode(LED_PROCESSING_PIN, OUTPUT);
    digitalWrite(LED_RECORDING_PIN, LOW);
    digitalWrite(LED_PROCESSING_PIN, LOW);
    
    currentState = PowerState::LISTENING;
    Serial.println("[Power] Ready in LISTENING mode");
}

void PowerManager::setState(PowerState state) {
    if (state == currentState) return;
    
    Serial.printf("[Power] State change: %d -> %d\n", (int)currentState, (int)state);
    currentState = state;
    configureForState(state);
}

void PowerManager::configureForState(PowerState state) {
    switch (state) {
        case PowerState::ACTIVE:
            // Full power for recording
            digitalWrite(LED_RECORDING_PIN, HIGH);
            setCpuFrequencyMhz(240);
            break;
            
        case PowerState::LISTENING:
            // Low power listening
            digitalWrite(LED_RECORDING_PIN, LOW);
            digitalWrite(LED_PROCESSING_PIN, LOW);
            setCpuFrequencyMhz(80);
            break;
            
        case PowerState::DEEP_SLEEP:
            // Prepare for deep sleep
            digitalWrite(LED_RECORDING_PIN, LOW);
            digitalWrite(LED_PROCESSING_PIN, LOW);
            break;
    }
}

int PowerManager::getBatteryPercent() {
    // Read battery voltage via ADC
    int rawValue = analogRead(BATTERY_ADC_PIN);
    
    // Convert to voltage (assuming voltage divider)
    // Adjust these values based on your hardware
    float voltage = (rawValue / 4095.0f) * 3.3f * 2.0f; // 2x for voltage divider
    
    // Convert to percentage (3.0V = 0%, 4.2V = 100% for LiPo)
    int percent = (int)((voltage - 3.0f) / 1.2f * 100.0f);
    return constrain(percent, 0, 100);
}

bool PowerManager::isBatteryLow() {
    return getBatteryPercent() < 15;
}

void PowerManager::enterDeepSleep(uint32_t sleepTimeMs) {
    Serial.printf("[Power] Entering deep sleep for %d ms\n", sleepTimeMs);
    
    // Configure wake sources
    esp_sleep_enable_timer_wakeup(sleepTimeMs * 1000ULL);
    
    // Optional: Configure GPIO wake (e.g., button press)
    // esp_sleep_enable_ext0_wakeup(GPIO_NUM_0, 0);
    
    // Isolate GPIO to save power
    rtc_gpio_isolate(GPIO_NUM_12);
    rtc_gpio_isolate(GPIO_NUM_13);
    
    // Enter deep sleep
    esp_deep_sleep_start();
}

void PowerManager::resetActivityTimer() {
    lastActivityTime = millis();
    silenceStartTime = 0;
}

bool PowerManager::shouldReducePower() {
    uint32_t now = millis();
    
    if (currentState == PowerState::ACTIVE) {
        // Check for silence timeout
        if (silenceStartTime == 0) {
            silenceStartTime = now;
        }
        
        if (now - silenceStartTime > SILENCE_TIMEOUT_MS) {
            return true; // Should go to LISTENING
        }
    } else if (currentState == PowerState::LISTENING) {
        // Check for deep sleep timeout
        if (now - lastActivityTime > DEEP_SLEEP_TIMEOUT_MS) {
            return true; // Should go to DEEP_SLEEP
        }
    }
    
    return false;
}

