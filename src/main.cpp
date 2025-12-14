#include <Arduino.h>

// If LED_BUILTIN is not defined, define it as a common pin (e.g. 2)
// For ESP32-S3-DevKitC-1, the RGB LED is usually controlled differently (Neopixel),
// but for a simple blink we'll assume a standard LED or just print to Serial.
#ifndef LED_BUILTIN
#define LED_BUILTIN 2
#endif

void setup() {
  Serial.begin(115200);
  delay(1000); // Give time for serial monitor to connect
  Serial.println("ESP32-S3 PlatformIO Setup Complete!");
  
  pinMode(LED_BUILTIN, OUTPUT);
}

void loop() {
  digitalWrite(LED_BUILTIN, HIGH);
  delay(1000);
  digitalWrite(LED_BUILTIN, LOW);
  delay(1000);
  Serial.println("Tick");
}
