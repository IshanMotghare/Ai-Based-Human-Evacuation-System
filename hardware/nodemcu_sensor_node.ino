/*
 * NodeMCU (ESP8266) Hardware Integration Sketch for AI-Based Human Evacuation System
 * 
 * Board: NodeMCU 1.0 (ESP-12E Module)
 * Sensors Supported:
 *   - MQ-2 / MQ-135 Gas/Smoke Sensor (Analog input on Pin A0)
 *   - Flame Sensor (Digital input on Pin D1 / GPIO 5)
 * 
 * Function:
 *   Reads live sensor metrics and sends HTTP POST payloads to the central Next.js server
 *   at /api/sensors authenticated with x-api-key.
 */

#include <ESP8266WiFi.h>
#include <ESP8266HTTPClient.h>
#include <WiFiClient.h>
#include <WiFiUdp.h>

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------
// 1. Enter your Wi-Fi credentials
const char* WIFI_SSID     = "YOUR_WIFI_SSID";
const char* WIFI_PASSWORD = "YOUR_WIFI_PASSWORD";

const char* SENSOR_API_KEY = "sensor-secret-key";
const unsigned int DISCOVERY_PORT = 4210;
String serverUrl;

// Hardware Sensor Metadata
const char* SENSOR_ID   = "s1";
const char* SENSOR_ZONE = "Conference Room A"; // The zone on your dashboard map

// Pin Definitions for NodeMCU
#define SMOKE_PIN A0   // Analog pin for MQ-2
#define FLAME_PIN D1   // Digital pin for Flame sensor

void setup() {
  Serial.begin(115200);
  pinMode(SMOKE_PIN, INPUT);
  pinMode(FLAME_PIN, INPUT);

  Serial.println("\n--- Initializing NodeMCU Evacuation Sensor Node ---");
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }

  Serial.println("\nWiFi Connected!");
  Serial.print("IP Address: ");
  Serial.println(WiFi.localIP());

  discoverServer();
}

void loop() {
  if (WiFi.status() == WL_CONNECTED) {
    if (serverUrl.length() == 0) {
      discoverServer();
      delay(1000);
      return;
    }
    // Read Smoke Sensor
    int rawSmoke = analogRead(SMOKE_PIN);
    // NodeMCU analog read returns 0-1023
    int smokePpm = map(rawSmoke, 0, 1023, 0, 1000); 

    // Read Flame Sensor
    int flameVal = digitalRead(FLAME_PIN) == LOW ? 1 : 0; // Active LOW flame sensor

    // Send Smoke Data
    sendSensorData(SENSOR_ID, "smoke", smokePpm, SENSOR_ZONE);
    delay(1000); // Wait 1 second before sending next data

    // If flame is detected, send flame data
    if (flameVal == 1) {
      sendSensorData("s_flame_1", "flame", 1, SENSOR_ZONE);
    }
  } else {
    Serial.println("WiFi Disconnected. Retrying...");
  }

  delay(4000); // Push telemetry every ~5 seconds total
}

void sendSensorData(const char* id, const char* type, float value, const char* zone) {
  WiFiClient client;
  HTTPClient http;
  
  http.begin(client, serverUrl + "/api/sensors");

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
    Serial.printf("[HTTP] POST %s (%f) -> Code: %d\n", type, value, httpCode);
  } else {
    Serial.printf("[HTTP] POST failed, error: %s\n", http.errorToString(httpCode).c_str());
  }

  http.end();
}

void discoverServer() {
  WiFiUDP udp;
  udp.begin(DISCOVERY_PORT);
  udp.beginPacket(IPAddress(255, 255, 255, 255), DISCOVERY_PORT);
  udp.print("EVACUATION_SERVER_DISCOVERY");
  udp.endPacket();

  Serial.println("Searching for evacuation server...");
  unsigned long started = millis();
  while (millis() - started < 3000) {
    int packetSize = udp.parsePacket();
    if (packetSize > 0) {
      char response[80];
      int length = udp.read(response, sizeof(response) - 1);
      response[length] = '\0';
      if (String(response).startsWith("EVACUATION_SERVER:")) {
        serverUrl = String(response).substring(21);
        Serial.print("Server found: ");
        Serial.println(serverUrl);
        udp.stop();
        return;
      }
    }
    delay(20);
  }
  udp.stop();
  Serial.println("Server not found; will retry.");
}
