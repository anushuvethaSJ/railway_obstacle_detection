import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Alert } from 'react-native';
import { useMobile } from '../context/MobileContext';

export const HomeScreen: React.FC = () => {
  const {
    backendConnected,
    backendError,
    checkBackend,
    isRegistered,
    registerDevice,
    assignedSignal,
    activeSession,
    startMonitoring,
    stopMonitoring,
    cameraSlot,
  } = useMobile();

  const handleStart = async () => {
    const res = await startMonitoring();
    if (!res.ok) Alert.alert('Cannot Start Monitoring', res.error || 'Unknown error');
  };

  const handleStop = async () => {
    const res = await stopMonitoring();
    if (!res.ok) Alert.alert('Stop Warning', res.error || 'Error stopping session');
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.brand}>RAILWAY MONITOR</Text>
      <Text style={styles.subtitle}>Mobile Track Camera Node ({cameraSlot})</Text>

      <View style={styles.card}>
        <Text style={styles.label}>Backend Connectivity</Text>
        <Text style={[styles.value, { color: backendConnected ? '#34d399' : '#f87171' }]}>
          {backendConnected ? 'CONNECTED' : 'OFFLINE'}
        </Text>
        {backendError ? <Text style={styles.errorText}>{backendError}</Text> : null}
        <TouchableOpacity style={styles.secondaryBtn} onPress={checkBackend}>
          <Text style={styles.secondaryBtnText}>Check Connection</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.card}>
        <Text style={styles.label}>Device Registration Status</Text>
        <Text style={[styles.value, { color: isRegistered ? '#34d399' : '#fbbf24' }]}>
          {isRegistered ? 'REGISTERED' : 'NOT REGISTERED'}
        </Text>
        {!isRegistered && (
          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={async () => {
              const res = await registerDevice();
              if (!res.ok) Alert.alert('Registration Failed', res.error);
            }}
          >
            <Text style={styles.primaryBtnText}>Register This Phone</Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.label}>Assigned Signal</Text>
        <Text style={styles.value}>
          {assignedSignal
            ? `${assignedSignal.signal_id} — ${assignedSignal.signal_name}`
            : 'NO SIGNAL ASSIGNED'}
        </Text>
        {assignedSignal && (
          <Text style={styles.meta}>
            {assignedSignal.prototype_location} • {assignedSignal.monitoring_direction}
          </Text>
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.label}>Current Monitoring Session</Text>
        <Text style={styles.value}>
          {activeSession ? `${activeSession.stream_status} (${activeSession.id.slice(0, 8)})` : 'IDLE'}
        </Text>

        <View style={styles.row}>
          <TouchableOpacity
            style={[styles.primaryBtn, { flex: 1, opacity: activeSession ? 0.5 : 1 }]}
            disabled={Boolean(activeSession)}
            onPress={handleStart}
          >
            <Text style={styles.primaryBtnText}>Start Monitoring</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.dangerBtn, { flex: 1, opacity: activeSession ? 1 : 0.5 }]}
            disabled={!activeSession}
            onPress={handleStop}
          >
            <Text style={styles.primaryBtnText}>Stop Monitoring</Text>
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0b111e' },
  content: { padding: 16, gap: 12 },
  brand: { fontSize: 20, fontWeight: '700', color: '#f8fafc', letterSpacing: 0.5 },
  subtitle: { fontSize: 12, color: '#94a3b8', marginBottom: 4 },
  card: {
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#233048',
    borderRadius: 10,
    padding: 14,
    gap: 6,
  },
  label: { fontSize: 11, color: '#94a3b8', textTransform: 'uppercase' },
  value: { fontSize: 15, fontWeight: '600', color: '#e2e8f0' },
  meta: { fontSize: 12, color: '#38bdf8' },
  errorText: { fontSize: 12, color: '#f87171' },
  row: { flexDirection: 'row', gap: 10, marginTop: 8 },
  primaryBtn: {
    backgroundColor: '#0284c7',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 6,
  },
  dangerBtn: {
    backgroundColor: '#be123c',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 6,
  },
  primaryBtnText: { color: '#ffffff', fontWeight: '600', fontSize: 13 },
  secondaryBtn: {
    backgroundColor: '#151e30',
    borderWidth: 1,
    borderColor: '#233048',
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 6,
  },
  secondaryBtnText: { color: '#38bdf8', fontSize: 12, fontWeight: '600' },
});
