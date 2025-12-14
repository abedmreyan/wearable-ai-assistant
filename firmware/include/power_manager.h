#pragma once

#include <Arduino.h>
#include "config.h"

enum class PowerState {
    ACTIVE,         // Full operation, recording
    LISTENING,      // Low-power listening for wake word
    DEEP_SLEEP      // Minimal power, timer wake
};

class PowerManager {
public:
    PowerManager();

    // Initialize power management
    void begin();

    // Get current power state
    PowerState getState() const { return currentState; }

    // Transition to new power state
    void setState(PowerState state);

    // Get battery voltage (0-100%)
    int getBatteryPercent();

    // Check if battery is low
    bool isBatteryLow();

    // Enter deep sleep for specified duration
    void enterDeepSleep(uint32_t sleepTimeMs);

    // Reset activity timer (call when audio detected)
    void resetActivityTimer();

    // Check if should enter lower power state
    bool shouldReducePower();

private:
    PowerState currentState = PowerState::LISTENING;
    uint32_t lastActivityTime = 0;
    uint32_t silenceStartTime = 0;

    void configureForState(PowerState state);
};

// Global instance
extern PowerManager power;

