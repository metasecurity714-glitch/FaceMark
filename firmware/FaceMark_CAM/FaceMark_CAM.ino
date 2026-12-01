#include "esp_camera.h"
#include <WiFi.h>
#include <WebServer.h>
#include "esp_http_server.h"
#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>
#include <ArduinoJson.h>

// AI Thinker ESP32-CAM pin map
#define PWDN_GPIO_NUM     32
#define RESET_GPIO_NUM    -1
#define XCLK_GPIO_NUM      0
#define SIOD_GPIO_NUM     26
#define SIOC_GPIO_NUM     27
#define Y9_GPIO_NUM       35
#define Y8_GPIO_NUM       34
#define Y7_GPIO_NUM       39
#define Y6_GPIO_NUM       36
#define Y5_GPIO_NUM       21
#define Y4_GPIO_NUM       19
#define Y3_GPIO_NUM       18
#define Y2_GPIO_NUM        5
#define VSYNC_GPIO_NUM    25
#define HREF_GPIO_NUM     23
#define PCLK_GPIO_NUM     22

// OLED: SDA GPIO13, SCL GPIO14 (microSD slot is not used)
#define OLED_SDA 13
#define OLED_SCL 14
#define SCREEN_WIDTH 128
#define SCREEN_HEIGHT 64
#define OLED_ADDR 0x3C

const char* AP_SSID = "FaceMark-CAM";
const char* AP_PASSWORD = "facemark123"; // Change before sharing or public use

Adafruit_SSD1306 display(SCREEN_WIDTH, SCREEN_HEIGHT, &Wire, -1);
WebServer api(80);
httpd_handle_t stream_httpd = NULL;
bool oledReady = false;
bool cameraReady = false;

void showOLED(String line1, String line2 = "", String line3 = "") {
  if (!oledReady) return;
  display.clearDisplay();
  display.setTextColor(SSD1306_WHITE);
  display.setTextSize(1);
  display.setCursor(0, 0);
  display.println(line1);
  if (line2.length()) display.println(line2);
  if (line3.length()) display.println(line3);
  display.display();
}

void addCORS() {
  api.sendHeader("Access-Control-Allow-Origin", "*");
  api.sendHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  api.sendHeader("Access-Control-Allow-Headers", "Content-Type");
}

void handleOptions() {
  addCORS();
  api.send(204);
}

void handleStatus() {
  addCORS();
  String json = "{\"device\":\"FaceMark-CAM\",\"camera\":\"";
  json += cameraReady ? "ready" : "error";
  json += "\",\"oled\":\"";
  json += oledReady ? "ready" : "not-detected";
  json += "\"}";
  api.send(200, "application/json", json);
}

void handleCapture() {
  if (!cameraReady) {
    addCORS();
    api.send(503, "application/json", "{\"error\":\"camera_not_ready\"}");
    return;
  }
  camera_fb_t* fb = esp_camera_fb_get();
  if (!fb) {
    addCORS();
    api.send(500, "application/json", "{\"error\":\"capture_failed\"}");
    return;
  }
  addCORS();
  api.sendHeader("Cache-Control", "no-store");
  // WebServer sends the JPEG as a binary-safe String with the exact frame length.
  String jpeg((const char*)fb->buf, fb->len);
  esp_camera_fb_return(fb);
  api.send(200, "image/jpeg", jpeg);
}

void handleDisplay() {
  addCORS();
  if (!api.hasArg("plain")) {
    api.send(400, "application/json", "{\"error\":\"missing_json\"}");
    return;
  }
  JsonDocument doc;
  DeserializationError error = deserializeJson(doc, api.arg("plain"));
  if (error) {
    api.send(400, "application/json", "{\"error\":\"invalid_json\"}");
    return;
  }

  String status = doc["status"] | "READY";
  String name = doc["name"] | "";
  String roll = doc["roll"] | "";

  if (status == "SUCCESS") {
    showOLED("SUCCESS!", name, "Roll: " + roll + "  PRESENT");
  } else if (status == "NOT_REGISTERED") {
    showOLED("NOT REGISTERED", "Student not found", "Register first");
  } else if (status == "ALREADY_PRESENT") {
    showOLED("ALREADY PRESENT", name, "Roll: " + roll);
  } else {
    showOLED("FaceMark ready", name, roll);
  }
  api.send(200, "application/json", "{\"ok\":true}");
}

static esp_err_t streamHandler(httpd_req_t *req) {
  camera_fb_t *fb = NULL;
  esp_err_t res = ESP_OK;
  char part_buf[64];
  static const char* boundary = "\r\n--facemarkframe\r\n";
  httpd_resp_set_type(req, "multipart/x-mixed-replace;boundary=facemarkframe");
  httpd_resp_set_hdr(req, "Access-Control-Allow-Origin", "*");
  httpd_resp_set_hdr(req, "Cache-Control", "no-store");

  while (true) {
    fb = esp_camera_fb_get();
    if (!fb) {
      res = ESP_FAIL;
    } else {
      size_t hlen = snprintf(part_buf, sizeof(part_buf),
        "Content-Type: image/jpeg\r\nContent-Length: %u\r\n\r\n",
        (unsigned)fb->len);
      res = httpd_resp_send_chunk(req, boundary, strlen(boundary));
      if (res == ESP_OK) res = httpd_resp_send_chunk(req, part_buf, hlen);
      if (res == ESP_OK) res = httpd_resp_send_chunk(req, (const char*)fb->buf, fb->len);
      esp_camera_fb_return(fb);
      fb = NULL;
    }
    if (res != ESP_OK) break;
    vTaskDelay(30 / portTICK_PERIOD_MS);
  }
  return res;
}

void startStreamServer() {
  httpd_config_t config = HTTPD_DEFAULT_CONFIG();
  config.server_port = 81;
  config.ctrl_port = 32769;
  httpd_uri_t stream_uri = {};
  stream_uri.uri = "/stream";
  stream_uri.method = HTTP_GET;
  stream_uri.handler = streamHandler;
  stream_uri.user_ctx = NULL;
  if (httpd_start(&stream_httpd, &config) == ESP_OK) {
    httpd_register_uri_handler(stream_httpd, &stream_uri);
  }
}

bool initCamera() {
  camera_config_t config;
  config.ledc_channel = LEDC_CHANNEL_0;
  config.ledc_timer = LEDC_TIMER_0;
  config.pin_d0 = Y2_GPIO_NUM;
  config.pin_d1 = Y3_GPIO_NUM;
  config.pin_d2 = Y4_GPIO_NUM;
  config.pin_d3 = Y5_GPIO_NUM;
  config.pin_d4 = Y6_GPIO_NUM;
  config.pin_d5 = Y7_GPIO_NUM;
  config.pin_d6 = Y8_GPIO_NUM;
  config.pin_d7 = Y9_GPIO_NUM;
  config.pin_xclk = XCLK_GPIO_NUM;
  config.pin_pclk = PCLK_GPIO_NUM;
  config.pin_vsync = VSYNC_GPIO_NUM;
  config.pin_href = HREF_GPIO_NUM;
  config.pin_sccb_sda = SIOD_GPIO_NUM;
  config.pin_sccb_scl = SIOC_GPIO_NUM;
  config.pin_pwdn = PWDN_GPIO_NUM;
  config.pin_reset = RESET_GPIO_NUM;
  config.xclk_freq_hz = 20000000;
  config.pixel_format = PIXFORMAT_JPEG;
  config.frame_size = FRAMESIZE_VGA;
  config.jpeg_quality = 12;
  config.fb_count = 1;
  config.grab_mode = CAMERA_GRAB_WHEN_EMPTY;
  config.fb_location = CAMERA_FB_IN_PSRAM;
  return esp_camera_init(&config) == ESP_OK;
}

void setup() {
  Serial.begin(115200);
  delay(500);

  Wire.begin(OLED_SDA, OLED_SCL);
  oledReady = display.begin(SSD1306_SWITCHCAPVCC, OLED_ADDR);
  showOLED("FaceMark starting", "Camera initializing");

  cameraReady = initCamera();
  if (!cameraReady) showOLED("CAMERA ERROR", "Check camera module");

  WiFi.mode(WIFI_AP);
  WiFi.softAP(AP_SSID, AP_PASSWORD);
  Serial.print("FaceMark AP IP: ");
  Serial.println(WiFi.softAPIP());

  api.on("/status", HTTP_GET, handleStatus);
  api.on("/capture", HTTP_GET, handleCapture);
  api.on("/display", HTTP_OPTIONS, handleOptions);
  api.on("/display", HTTP_POST, handleDisplay);
  api.onNotFound([]() {
    addCORS();
    api.send(404, "application/json", "{\"error\":\"not_found\"}");
  });
  api.begin();
  startStreamServer();

  showOLED(cameraReady ? "FaceMark ready" : "Camera error",
           "WiFi: FaceMark-CAM",
           "192.168.4.1");
  Serial.println("FaceMark CAM API ready");
  Serial.println("GET  /status");
  Serial.println("GET  /capture");
  Serial.println("POST /display");
  Serial.println("STREAM port 81 /stream");
}

void loop() {
  api.handleClient();
  delay(2);
}
