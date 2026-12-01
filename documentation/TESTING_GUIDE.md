# Railway Monitor — End-to-End Testing Guide (35-Point Verification)

Use this checklist to verify the complete integrated system before field/lab demonstration.

> **Current Automated Checks Verified:**
> - Website production build (`npm run build` -> `tsc -b && vite build`) — **PASSED**
> - Expo Mobile App TypeScript check (`cd mobile-app && npm run typecheck`) — **PASSED**
> - Deployed Vercel website (`https://railway-obstacle-detection.vercel.app/`) — **HTTP 200 OK**
> - Runtime checks requiring Supabase `.env`, Python 3.10–3.12, two Android phones, and ESP32 hardware must be executed on the target host/devices using the steps below.

---

## A. Website & Signal Management (Items 1–8)
1. **Website opens correctly:** Open `http://localhost:3000` (or Vercel URL) and confirm Overview Dashboard loads without console errors.
2. **Existing features preserved:** Verify sidebar navigation, URL routing (`/signals`, `/track`, `/collision`, `/gate`, `/alerts`, `/devices`, `/settings`, `/about`), alert filtering, and JSON export.
3. **Admin creates predefined signal:** In `/signals`, click **Create Predefined Signal**, submit `SIG-001`, verify `201 Created` from `POST /api/signals` and persistence in Supabase `signals` table.
4. **Expo app retrieves registered signals:** Open **Select Signal** tab in `RAILWAY MONITOR` app, tap **Refresh**, verify `SIG-001` appears.
5. **Authorized user manually registers signal:** In **New Signal** tab (with valid Operator JWT in Settings), submit `SIG-002`; verify `201 Created` and immediate appearance on website via WebSocket `SIGNAL_UPDATED`.
6. **Duplicate signal ID rejected:** Attempt to register `SIG-001` again from website or mobile app; verify backend returns `409 Conflict`.
7. **Disabled signal cannot be selected:** Disable `SIG-001` on website, attempt assignment from Expo app; verify backend returns `403 Forbidden` and app blocks selection.
8. **Device assignment works:** Assign `SIG-002` to Phone A; verify `assignment_status = ASSIGNED` and entry logged in `signal_assignment_history`.

## B. Mobile App & Dual WebRTC Streaming (Items 9–14)
9. **Two phones register independently:** Register Phone A (Redmi/Samsung) and Phone B (iQOO Z10x); verify distinct `device_uid` and `device_token` values in `devices`.
10. **Camera permission handling:** Deny then grant rear camera permission on Camera tab; verify permission prompt and recovery.
11. **Camera preview works:** Confirm rear camera preview renders in `CameraMonitoringScreen`.
12. **Actual video transmission works:** Tap **Start Monitoring** on Phone A (Expo Dev Build); verify `/ws/webrtc/publisher/{session_id}` negotiates SDP and backend `aiortc` receives frames.
13. **Both camera streams work simultaneously:** Start Phone A (`CAMERA_A`) and Phone B (`CAMERA_B`) together; verify both streams render independently on `/track`.
14. **Camera disconnection displayed correctly:** Force-close Phone A app or disable Wi-Fi; verify website updates slot to `DISCONNECTED` (never fake `LIVE`).

## C. AI Detection & Collision Analysis (Items 15–19)
15. **AI detects supported objects:** Place person/toy animal/train in view; verify `detector.py` emits detections.
16. **ROI filtering works:** Configure polygon ROI via `PUT /api/ai/roi/{signal_id}`; verify objects outside ROI are ignored.
17. **Stationary detection uses consecutive frames:** Place static object in ROI; verify classification stays `UNKNOWN` on frame 1 and transitions to `STATIONARY` only after `stationary_duration_threshold_sec`.
18. **Train tracking handles missing detections:** Occlude train briefly (`<= max_missed_frames`); verify tracking ID persists without crash.
19. **Collision analysis handles insufficient data:** With only 1 camera or uncalibrated speed, verify `/collision` displays `INSUFFICIENT DATA`.

## D. ESP32 Gate Hardware & Wireless Wi-Fi (Items 20–29)
20. **PIR sensor works:** Trigger HC-SR501 (`GPIO 27`) while gate switch (`GPIO 32`) is `LOW` (`CLOSED`).
21. **Ultrasonic measurement works:** Verify HC-SR04 (`GPIO 25/26` via 5V->3.3V divider) measures accurate cm distances.
22. **Servo scanning works:** Verify MG90S (`GPIO 18` on external 5V supply) sweeps `0°–180°` on PIR trigger.
23. **Buzzer works:** Place obstacle `<= OBSTACLE_THRESHOLD_CM`; verify active buzzer (`GPIO 17`) sounds.
24. **Red and green LEDs work:** Verify Red LED (`GPIO 4`) turns ON when obstacle detected and Green LED (`GPIO 16`) turns ON when clear.
25. **ESP32 connects through Wi-Fi:** Unplug USB data cable, power ESP32 via 5V supply, verify Wi-Fi connection.
26. **ESP32 sends sensor readings wirelessly:** Verify `POST /api/gate/telemetry` receives JSON payloads with `X-Device-Uid` and `X-Device-Token`.
27. **Website receives actual ESP32 readings:** Open `/gate` and verify live PIR, ultrasonic cm, servo angle, buzzer, and LED states update via WebSocket.
28. **ESP32 continues local operation without internet:** Disable Wi-Fi router; verify PIR + servo + ultrasonic + buzzer + LEDs continue operating locally.
29. **ESP32 reconnects after Wi-Fi recovery:** Re-enable Wi-Fi; verify ESP32 reconnects and flushes buffered ring-buffer readings.

## E. Security, Alerts & Resilience (Items 30–35)
30. **Alerts stored and displayed:** Verify alerts appear in `/alerts`, persist in Supabase `alerts`, and support operator acknowledgement.
31. **Unauthorized devices rejected:** Send telemetry with invalid `X-Device-Token` or revoked device; verify `401`/`403`.
32. **Backend restart handled safely:** Restart `uvicorn`; verify website WebSocket reconnects and devices resume heartbeats.
33. **Mobile app handles backend unavailability:** Stop backend; verify app shows `OFFLINE` without crashing.
34. **Website displays stale data correctly:** Stop device heartbeats for `> HEARTBEAT_STALE_SECONDS`; verify device state becomes `STALE` in `/devices`.
35. **Vercel frontend deployment remains functional:** Verify all routes (`/signals`, `/track`, `/gate`, etc.) load cleanly on Vercel without 404s (`vercel.json` rewrites).
