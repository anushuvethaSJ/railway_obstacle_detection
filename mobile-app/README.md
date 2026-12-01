# RAILWAY MONITOR — Expo Android Application

Mobile camera node application for **Phone A (Redmi/Samsung)** and **Phone B (iQOO Z10x)**.

## Important Expo SDK / WebRTC Compatibility Note
- `expo-camera` preview, device registration, `expo-secure-store` token storage, and signal selection/registration work in Expo SDK 52.
- **WebRTC (`react-native-webrtc`) in Phase 5 requires an Expo Development Build (`expo-dev-client`)** and will **not** run inside Expo Go.

## Setup & Development Build
```bash
cd mobile-app
npm install
cp .env.example .env
# Edit EXPO_PUBLIC_API_BASE_URL to your FastAPI server LAN IP or HTTPS URL

# Typecheck
npm run typecheck

# Build Android Development Client (via EAS or local Android SDK)
npx eas build --profile development --platform android
# Or locally with Android Studio / SDK installed:
npx expo run:android
```
