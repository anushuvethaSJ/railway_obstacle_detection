-- Railway Monitor — Supabase PostgreSQL Schema
-- Run this script in the Supabase SQL Editor.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Users (linked to Supabase auth.users)
CREATE TABLE IF NOT EXISTS public.users (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'operator' CHECK (role IN ('admin', 'operator', 'viewer')),
    can_register_signals BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Devices (Android phones & ESP32 gate modules)
CREATE TABLE IF NOT EXISTS public.devices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    device_uid TEXT UNIQUE NOT NULL,
    device_name TEXT NOT NULL,
    device_type TEXT NOT NULL CHECK (device_type IN ('ANDROID_PHONE', 'ESP32_GATE')),
    platform TEXT NOT NULL,
    app_version TEXT NOT NULL DEFAULT '1.0.0',
    device_token_hash TEXT NOT NULL,
    online_state TEXT NOT NULL DEFAULT 'OFFLINE' CHECK (online_state IN ('ONLINE', 'OFFLINE', 'STALE', 'REVOKED')),
    last_heartbeat TIMESTAMPTZ,
    is_revoked BOOLEAN NOT NULL DEFAULT FALSE,
    registered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Signals (Prototype monitoring identifiers, e.g., SIG-001)
CREATE TABLE IF NOT EXISTS public.signals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    signal_id TEXT UNIQUE NOT NULL,
    signal_name TEXT NOT NULL,
    prototype_location TEXT NOT NULL,
    monitoring_direction TEXT NOT NULL CHECK (monitoring_direction IN ('DIRECTION_A', 'DIRECTION_B', 'BIDIRECTIONAL')),
    is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    registration_type TEXT NOT NULL DEFAULT 'PREDEFINED' CHECK (registration_type IN ('PREDEFINED', 'MANUAL')),
    assignment_status TEXT NOT NULL DEFAULT 'AVAILABLE' CHECK (assignment_status IN ('AVAILABLE', 'ASSIGNED', 'DISABLED')),
    assigned_device_id UUID REFERENCES public.devices(id) ON DELETE SET NULL,
    status TEXT NOT NULL DEFAULT 'IDLE' CHECK (status IN ('ACTIVE', 'IDLE', 'OFFLINE', 'DISABLED')),
    created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Signal Assignment & Registration History
CREATE TABLE IF NOT EXISTS public.signal_assignment_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    signal_id TEXT NOT NULL,
    device_id UUID REFERENCES public.devices(id) ON DELETE SET NULL,
    device_name TEXT NOT NULL DEFAULT 'SYSTEM',
    action TEXT NOT NULL CHECK (action IN ('ASSIGNED', 'RELEASED', 'CREATED', 'DISABLED', 'ENABLED', 'MANUAL_REGISTERED')),
    performed_by TEXT NOT NULL,
    timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Camera Sessions
CREATE TABLE IF NOT EXISTS public.camera_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slot TEXT NOT NULL CHECK (slot IN ('CAMERA_A', 'CAMERA_B')),
    device_id UUID NOT NULL REFERENCES public.devices(id) ON DELETE CASCADE,
    signal_id TEXT NOT NULL REFERENCES public.signals(signal_id) ON DELETE CASCADE,
    monitoring_direction TEXT NOT NULL,
    stream_status TEXT NOT NULL DEFAULT 'CONNECTING' CHECK (stream_status IN ('STREAMING', 'CONNECTING', 'DISCONNECTED', 'ERROR')),
    ai_processing_status TEXT NOT NULL DEFAULT 'PAUSED' CHECK (ai_processing_status IN ('ACTIVE', 'PAUSED', 'UNAVAILABLE', 'ERROR')),
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ended_at TIMESTAMPTZ,
    last_frame_at TIMESTAMPTZ
);

-- 6. Camera ROI & Calibration Configurations
CREATE TABLE IF NOT EXISTS public.camera_configs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    signal_id TEXT NOT NULL REFERENCES public.signals(signal_id) ON DELETE CASCADE,
    device_id UUID REFERENCES public.devices(id) ON DELETE SET NULL,
    roi_polygon_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    calibration_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    is_calibrated BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (signal_id, device_id)
);

-- 7. Camera Detections (metadata only, no continuous raw video storage)
CREATE TABLE IF NOT EXISTS public.camera_detections (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID NOT NULL REFERENCES public.camera_sessions(id) ON DELETE CASCADE,
    signal_id TEXT NOT NULL REFERENCES public.signals(signal_id) ON DELETE CASCADE,
    tracking_id TEXT NOT NULL,
    class_name TEXT NOT NULL,
    confidence NUMERIC(4, 3) NOT NULL CHECK (confidence >= 0 AND confidence <= 1),
    classification TEXT NOT NULL CHECK (classification IN ('STATIONARY', 'MOVING', 'UNKNOWN')),
    stationary_duration_sec NUMERIC(8, 2) NOT NULL DEFAULT 0,
    in_track_roi BOOLEAN NOT NULL DEFAULT FALSE,
    bbox_json JSONB NOT NULL,
    detected_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Train Tracking
CREATE TABLE IF NOT EXISTS public.train_tracking (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID NOT NULL REFERENCES public.camera_sessions(id) ON DELETE CASCADE,
    signal_id TEXT NOT NULL REFERENCES public.signals(signal_id) ON DELETE CASCADE,
    train_tracking_id TEXT NOT NULL,
    camera_source TEXT NOT NULL CHECK (camera_source IN ('CAMERA_A', 'CAMERA_B')),
    assigned_track TEXT NOT NULL,
    estimated_direction TEXT NOT NULL,
    estimated_speed_kmh NUMERIC(6, 2),
    is_calibrated BOOLEAN NOT NULL DEFAULT FALSE,
    detection_confidence NUMERIC(4, 3) NOT NULL,
    detected_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Gate Devices (ESP32 Modules)
CREATE TABLE IF NOT EXISTS public.gate_devices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    gate_module_id TEXT UNIQUE NOT NULL,
    device_id UUID UNIQUE REFERENCES public.devices(id) ON DELETE CASCADE,
    location TEXT NOT NULL,
    gate_status TEXT NOT NULL DEFAULT 'UNKNOWN' CHECK (gate_status IN ('OPEN', 'CLOSED', 'UNKNOWN')),
    wifi_status TEXT NOT NULL DEFAULT 'OFFLINE' CHECK (wifi_status IN ('ONLINE', 'OFFLINE', 'STALE')),
    last_heartbeat TIMESTAMPTZ,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Gate Sensor Readings
CREATE TABLE IF NOT EXISTS public.sensor_readings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    gate_device_id UUID NOT NULL REFERENCES public.gate_devices(id) ON DELETE CASCADE,
    pir_motion BOOLEAN NOT NULL,
    ultrasonic_cm NUMERIC(6, 2) NOT NULL,
    servo_angle INTEGER NOT NULL CHECK (servo_angle >= 0 AND servo_angle <= 180),
    servo_scan_status TEXT NOT NULL CHECK (servo_scan_status IN ('IDLE', 'SCANNING', 'FAULT', 'OFFLINE')),
    obstacle_detected BOOLEAN NOT NULL,
    buzzer_active BOOLEAN NOT NULL,
    red_led_active BOOLEAN NOT NULL,
    green_led_active BOOLEAN NOT NULL,
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. Alerts
CREATE TABLE IF NOT EXISTS public.alerts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    alert_id TEXT UNIQUE NOT NULL,
    category TEXT NOT NULL CHECK (category IN (
        'HUMAN_DETECTION',
        'ANIMAL_DETECTION',
        'STATIONARY_OBSTACLE',
        'TRAIN_TRACKING',
        'POTENTIAL_CONFLICT',
        'GATE_MOTION',
        'GATE_OBSTACLE',
        'DEVICE_DISCONNECTION',
        'SENSOR_FAILURE'
    )),
    source_device TEXT NOT NULL,
    signal_id TEXT REFERENCES public.signals(signal_id) ON DELETE SET NULL,
    severity TEXT NOT NULL CHECK (severity IN ('info', 'warning', 'high', 'critical')),
    description TEXT NOT NULL,
    supporting_data JSONB,
    acknowledged BOOLEAN NOT NULL DEFAULT FALSE,
    acknowledged_by TEXT,
    acknowledged_at TIMESTAMPTZ,
    timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. System Settings
CREATE TABLE IF NOT EXISTS public.system_settings (
    key TEXT PRIMARY KEY,
    value_json JSONB NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.system_settings (key, value_json)
VALUES
    ('allow_manual_signal_registration', 'true'::jsonb),
    ('stationary_threshold_sec', '5'::jsonb),
    ('ai_confidence_threshold', '0.55'::jsonb),
    ('gate_obstacle_threshold_cm', '120'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- Indexes for query performance
CREATE INDEX IF NOT EXISTS idx_signals_enabled ON public.signals(is_enabled);
CREATE INDEX IF NOT EXISTS idx_devices_type_state ON public.devices(device_type, online_state);
CREATE INDEX IF NOT EXISTS idx_sessions_status ON public.camera_sessions(stream_status);
CREATE INDEX IF NOT EXISTS idx_detections_signal_time ON public.camera_detections(signal_id, detected_at DESC);
CREATE INDEX IF NOT EXISTS idx_sensor_readings_gate_time ON public.sensor_readings(gate_device_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_alerts_ack_time ON public.alerts(acknowledged, timestamp DESC);

-- Enable Row Level Security (RLS)
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.signals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.signal_assignment_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.camera_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.camera_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.camera_detections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.train_tracking ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gate_devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sensor_readings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;

-- Basic RLS Policies (Authenticated dashboard reads; backend service role performs validated writes)
CREATE POLICY "Authenticated users can read signals"
    ON public.signals FOR SELECT TO authenticated USING (true);

CREATE POLICY "Authenticated users can read devices"
    ON public.devices FOR SELECT TO authenticated USING (true);

CREATE POLICY "Authenticated users can read alerts"
    ON public.alerts FOR SELECT TO authenticated USING (true);

CREATE POLICY "Authenticated users can read gate_devices"
    ON public.gate_devices FOR SELECT TO authenticated USING (true);

CREATE POLICY "Authenticated users can read sensor_readings"
    ON public.sensor_readings FOR SELECT TO authenticated USING (true);
