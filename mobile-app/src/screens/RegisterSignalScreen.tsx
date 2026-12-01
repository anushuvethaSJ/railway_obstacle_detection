import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, TouchableOpacity, Alert, ScrollView } from 'react-native';
import { useMobile } from '../context/MobileContext';
import { MonitoringDirection } from '../types';

export const RegisterSignalScreen: React.FC = () => {
  const { registerManualSignal } = useMobile();
  const [signalId, setSignalId] = useState('');
  const [signalName, setSignalName] = useState('');
  const [location, setLocation] = useState('');
  const [direction, setDirection] = useState<MonitoringDirection>('DIRECTION_A');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!signalId.trim() || !signalName.trim() || !location.trim()) {
      Alert.alert('Validation Error', 'All fields are required.');
      return;
    }
    setSubmitting(true);
    const res = await registerManualSignal({
      signal_id: signalId.trim().toUpperCase(),
      signal_name: signalName.trim(),
      prototype_location: location.trim(),
      monitoring_direction: direction,
    });
    setSubmitting(false);

    if (!res.ok) {
      Alert.alert('Registration Rejected', res.error || 'Server rejected manual registration.');
      return;
    }

    Alert.alert('Signal Registered', `${signalId.trim().toUpperCase()} has been registered.`);
    setSignalId('');
    setSignalName('');
    setLocation('');
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Manual Signal Registration</Text>
      <Text style={styles.subtitle}>
        Requires authorized operator JWT in Settings. Duplicate Signal IDs are rejected by the backend.
      </Text>

      <View style={styles.field}>
        <Text style={styles.label}>Signal ID (Prototype ID, e.g. SIG-004)</Text>
        <TextInput
          style={styles.input}
          placeholder="SIG-004"
          placeholderTextColor="#64748b"
          autoCapitalize="characters"
          value={signalId}
          onChangeText={setSignalId}
        />
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Signal Name</Text>
        <TextInput
          style={styles.input}
          placeholder="South Junction Approach"
          placeholderTextColor="#64748b"
          value={signalName}
          onChangeText={setSignalName}
        />
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Prototype Location</Text>
        <TextInput
          style={styles.input}
          placeholder="Test Corridor Sector B"
          placeholderTextColor="#64748b"
          value={location}
          onChangeText={setLocation}
        />
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Monitoring Direction</Text>
        <View style={styles.dirRow}>
          {(['DIRECTION_A', 'DIRECTION_B', 'BIDIRECTIONAL'] as MonitoringDirection[]).map((dir) => (
            <TouchableOpacity
              key={dir}
              style={[styles.dirBtn, direction === dir && styles.dirBtnActive]}
              onPress={() => setDirection(dir)}
            >
              <Text style={[styles.dirText, direction === dir && styles.dirTextActive]}>
                {dir}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <TouchableOpacity
        style={[styles.submitBtn, submitting && { opacity: 0.5 }]}
        disabled={submitting}
        onPress={handleSubmit}
      >
        <Text style={styles.submitText}>
          {submitting ? 'Submitting...' : 'Submit Signal Registration'}
        </Text>
      </TouchableOpacity>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0b111e' },
  content: { padding: 16, gap: 14 },
  title: { fontSize: 18, fontWeight: '600', color: '#f8fafc' },
  subtitle: { fontSize: 12, color: '#94a3b8' },
  field: { gap: 6 },
  label: { fontSize: 12, color: '#cbd5e1', fontWeight: '500' },
  input: {
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#233048',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#f1f5f9',
    fontSize: 14,
  },
  dirRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  dirBtn: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 6,
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#233048',
  },
  dirBtnActive: { borderColor: '#38bdf8', backgroundColor: '#152438' },
  dirText: { color: '#94a3b8', fontSize: 11, fontWeight: '600' },
  dirTextActive: { color: '#38bdf8' },
  submitBtn: {
    backgroundColor: '#0284c7',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 8,
  },
  submitText: { color: '#ffffff', fontWeight: '600', fontSize: 14 },
});
