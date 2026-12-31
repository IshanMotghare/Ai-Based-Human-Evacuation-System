/*
 * ESP32 Hardware Integration Sketch for AI-Based Human Evacuation System
 * 
 * Board: ESP32 Dev Module
 * Sensors Supported:
 *   - MQ-2 / MQ-135 Gas/Smoke Sensor (Analog input on Pin A0 / GPIO 34)
 *   - Flame Sensor (Digital input on GPIO 35)
 *   - DHT11 / DHT22 Temperature & Humidity Sensor (GPIO 4)
 * 
 * Function:
 *   Reads live sensor metrics and sends HTTP POST payloads to the central Next.js server
 *   at /api/sensors authenticated with x-api-key.
 */

#include <WiFi.h>
#include <HTTPClient.h>

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------
const char* WIFI_SSID     = "YOUR_WIFI_SSID";
const char* WIFI_PASSWORD = "YOUR_WIFI_PASSWORD";

// Central Evacuation System Server URL (IP of Next.js server or production domain)
const char* SERVER_URL    = "http://192.168.1.100:3000/api/sensors"; 
const char* SENSOR_API_KEY = "sensor-secret-key";

// Hardware Sensor Metadata
const char* SENSOR_ID   = "s1";
const char* SENSOR_ZONE = "Conference Room A";

// Pin Definitions
#define SMOKE_PIN 34
#define FLAME_PIN 35

void setup() {
  Serial.begin(115200);
  pinMode(SMOKE_PIN, INPUT);
  pinMode(FLAME_PIN, INPUT);

  Serial.println("\n--- Initializing ESP32 Evacuation Sensor Node ---");
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }

  Serial.println("\nWiFi Connected!");
  Serial.print("IP Address: ");
  Serial.println(WiFi.localIP());
}

void loop() {
  if (WiFi.status() == WL_CONNECTED) {
    int rawSmoke = analogRead(SMOKE_PIN);
    int smokePpm = map(rawSmoke, 0, 4095, 0, 1000); // Normalized scale
    int flameVal = digitalRead(FLAME_PIN) == LOW ? 1 : 0; // Active LOW flame sensor

    sendSensorData(SENSOR_ID, "smoke", smokePpm, SENSOR_ZONE);
    delay(1000);

    if (flameVal == 1) {
      sendSensorData("s_flame_1", "flame", 1, SENSOR_ZONE);
    }
  } else {
    Serial.println("WiFi Disconnected. Retrying...");
    WiFi.reconnect();
  }

  delay(5000); // Push telemetry every 5 seconds
}

void sendSensorData(const char* id, const char* type, float value, const char* zone) {
  HTTPClient http;
  http.begin(SERVER_URL);

  http.addHeader("Content-Type", "application/json");
  http.addHeader("x-api-key", SENSOR_API_KEY);

  String jsonPayload = "{";
  jsonPayload += "\"sensorId\":\"" + String(id) + "\",";
  jsonPayload += "\"type\":\"" + String(type) + "\",";
  jsonPayload += "\"value\":" + String(value) + ",";
  jsonPayload += "\"zone\":\"" + String(zone) + "\"";
  jsonPayload += "}";

  int httpCode = http.POST(jsonPayload);

  if (httpCode > 0) {
    Serial.printf("[HTTP] POST %s -> Code: %d\n", type, httpCode);
  } else {
    Serial.printf("[HTTP] POST failed, error: %s\n", http.errorToString(httpCode).c_str());
  }

  http.end();
}
