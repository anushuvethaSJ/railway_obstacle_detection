import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useMobile } from '../context/MobileContext';

export const CameraMonitoringScreen: React.FC = () => {
  const [permission, requestPermission] = useCameraPermissions();
  const {
    assignedSignal,
    activeSession,
    backendConnected,
    cameraSlot,
    calibrationConfirmed,
    setCalibrationConfirmed,
    startMonitoring,
    stopMonitoring,
  } = useMobile();

  if (!permission) {
    return (
      <View style={styles.center}>
        <Text style={styles.infoText}>Checking camera permissions...</Text>
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>Rear Camera Permission Required</Text>
        <Text style={styles.infoText}>
          RAILWAY MONITOR needs access to the rear camera to monitor the assigned track section.
        </Text>
        <TouchableOpacity style={styles.primaryBtn} onPress={requestPermission}>
          <Text style={styles.btnText}>Grant Camera Permission</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Top Telemetry Bar */}
      <View style={styles.hudTop}>
        <Text style={styles.hudText}>
          {cameraSlot} • Signal: {assignedSignal ? assignedSignal.signal_id : 'UNASSIGNED'}
        </Text>
        <Text style={[styles.hudText, { color: backendConnected ? '#34d399' : '#f87171' }]}>
          {backendConnected ? 'NET: OK' : 'NET: OFFLINE'}
        </Text>
      </View>

      {/* Rear Camera Preview */}
      <View style={styles.cameraWrapper}>
        <CameraView style={styles.camera} facing="back" />
      </View>

      {/* Bottom Controls */}
      <View style={styles.controls}>
        <View style={styles.statusRow}>
          <Text style={styles.metaText}>
            Stream: {activeSession ? activeSession.stream_status : 'DISCONNECTED (PREVIEW ONLY)'}
          </Text>
          <TouchableOpacity onPress={() => setCalibrationConfirmed(!calibrationConfirmed)}>
            <Text style={{ color: calibrationConfirmed ? '#34d399' : '#fbbf24', fontSize: 12 }}>
              {calibrationConfirmed ? 'Position Confirmed' : 'Tap to Confirm Position'}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.btnRow}>
          <TouchableOpacity
            style={[styles.primaryBtn, { flex: 1, opacity: activeSession ? 0.5 : 1 }]}
            disabled={Boolean(activeSession)}
            onPress={async () => {
              const res = await startMonitoring();
              if (!res.ok) Alert.alert('Monitoring Blocked', res.error);
            }}
          >
            <Text style={styles.btnText}>Start Monitoring</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.dangerBtn, { flex: 1, opacity: activeSession ? 1 : 0.5 }]}
            disabled={!activeSession}
            onPress={async () => {
              const res = await stopMonitoring();
              if (!res.ok) Alert.alert('Stop Warning', res.error);
            }}
          >
            <Text style={styles.btnText}>Stop Monitoring</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0b111e' },
  center: { flex: 1, backgroundColor: '#0b111e', justifyContent: 'center', alignItems: 'center', padding: 24, gap: 12 },
  title: { fontSize: 17, fontWeight: '600', color: '#f8fafc', textAlign: 'center' },
  infoText: { fontSize: 13, color: '#94a3b8', textAlign: 'center' },
  hudTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: '#111827',
    borderBottomWidth: 1,
    borderBottomColor: '#233048',
  },
  hudText: { color: '#e2e8f0', fontSize: 12, fontWeight: '600' },
  cameraWrapper: { flex: 1, backgroundColor: '#000000' },
  camera: { flex: 1 },
  controls: {
    padding: 14,
    backgroundColor: '#111827',
    borderTopWidth: 1,
    borderTopColor: '#233048',
    gap: 10,
  },
  statusRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  metaText: { color: '#94a3b8', fontSize: 12 },
  btnRow: { flexDirection: 'row', gap: 10 },
  primaryBtn: { backgroundColor: '#0284c7', paddingVertical: 12, paddingHorizontal: 16, borderRadius: 8, alignItems: 'center' },
  dangerBtn: { backgroundColor: '#be123c', paddingVertical: 12, paddingHorizontal: 16, borderRadius: 8, alignItems: 'center' },
  btnText: { color: '#ffffff', fontWeight: '600', fontSize: 13 },
});
