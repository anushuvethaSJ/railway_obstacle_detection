import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Alert } from 'react-native';
import { useMobile } from '../context/MobileContext';

export const DeviceStatusScreen: React.FC = () => {
  const {
    deviceUid,
    deviceName,
    platformInfo,
    appVersion,
    isRegistered,
    assignedSignal,
    activeSession,
    lastHeartbeat,
    registerDevice,
    gateModuleId,
    firebaseStatus,
    firebaseError,
    gateTelemetry,
  } = useMobile();

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Device Status</Text>

      <View style={styles.card}>
        <Row label="Unique Device ID" value={deviceUid} />
        <Row label="Device Name" value={deviceName} />
        <Row label="Platform" value={platformInfo} />
        <Row label="App Version" value={appVersion} />
        <Row label="Registration" value={isRegistered ? 'REGISTERED' : 'UNREGISTERED'} />
        <Row label="Assigned Signal" value={assignedSignal ? assignedSignal.signal_id : 'NONE'} />
        <Row label="Current Session" value={activeSession ? activeSession.id : 'IDLE'} />
        <Row
          label="Last Heartbeat"
          value={lastHeartbeat ? new Date(lastHeartbeat).toLocaleTimeString() : 'NO HEARTBEAT'}
        />
      </View>

      <TouchableOpacity
        style={styles.btn}
        onPress={async () => {
          const res = await registerDevice();
          if (res.ok) {
            Alert.alert('Registered', 'Device registered and token saved in SecureStore.');
          } else {
            Alert.alert('Registration Failed', res.error);
          }
        }}
      >
        <Text style={styles.btnText}>
          {isRegistered ? 'Re-Register Device & Refresh Token' : 'Register Device with Backend'}
        </Text>
      </TouchableOpacity>

      <Text style={styles.title}>Live Gate Telemetry (Firebase RTDB)</Text>
      <View style={styles.card}>
        <Row label="Gate Module" value={gateModuleId} />
        <Row label="Firebase Status" value={firebaseStatus} />
        {firebaseError ? <Text style={styles.errorText}>{firebaseError}</Text> : null}
        <Row label="Gate Status" value={gateTelemetry ? gateTelemetry.gate_status : 'WAITING'} />
        <Row
          label="PIR Motion"
          value={gateTelemetry ? (gateTelemetry.pir_motion ? 'DETECTED' : 'CLEAR') : 'WAITING'}
        />
        <Row
          label="Ultrasonic Distance"
          value={gateTelemetry ? `${gateTelemetry.distance_cm.toFixed(1)} cm` : 'WAITING'}
        />
        <Row
          label="Servo Angle"
          value={
            gateTelemetry
              ? `${gateTelemetry.servo_angle}° (${gateTelemetry.scan_status})`
              : 'WAITING'
          }
        />
        <Row
          label="Obstacle Detected"
          value={
            gateTelemetry ? (gateTelemetry.obstacle_detected ? 'OBSTACLE' : 'CLEAR') : 'WAITING'
          }
        />
        <Row
          label="Buzzer / LEDs"
          value={
            gateTelemetry
              ? `Buzzer:${gateTelemetry.buzzer_on ? 'ON' : 'OFF'} | R:${gateTelemetry.red_led_on ? 'ON' : 'OFF'} | G:${gateTelemetry.green_led_on ? 'ON' : 'OFF'}`
              : 'WAITING'
          }
        />
        <Row
          label="Last Update"
          value={
            gateTelemetry?.timestamp
              ? new Date(gateTelemetry.timestamp).toLocaleTimeString()
              : 'NO TELEMETRY'
          }
        />
      </View>
    </ScrollView>
  );
};

const Row: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <View style={styles.row}>
    <Text style={styles.label}>{label}</Text>
    <Text style={styles.value}>{value}</Text>
  </View>
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0b111e' },
  content: { padding: 16, gap: 14 },
  title: { fontSize: 18, fontWeight: '600', color: '#f8fafc' },
  card: {
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#233048',
    borderRadius: 10,
    padding: 14,
    gap: 10,
  },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  label: { fontSize: 12, color: '#94a3b8' },
  value: { fontSize: 12, color: '#e2e8f0', fontWeight: '600', flexShrink: 1, textAlign: 'right' },
  btn: {
    backgroundColor: '#0284c7',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  btnText: { color: '#ffffff', fontWeight: '600', fontSize: 13 },
  errorText: { fontSize: 12, color: '#f87171' },
});
