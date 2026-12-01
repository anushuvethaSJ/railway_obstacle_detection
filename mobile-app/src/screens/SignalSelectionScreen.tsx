import React, { useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, Alert } from 'react-native';
import { useMobile } from '../context/MobileContext';
import { SignalItem } from '../types';

export const SignalSelectionScreen: React.FC = () => {
  const { signals, assignedSignal, refreshSignals, selectSignal, releaseAssignedSignal } = useMobile();

  useEffect(() => {
    refreshSignals();
  }, [refreshSignals]);

  const handleSelect = async (sig: SignalItem) => {
    if (!sig.is_enabled) {
      Alert.alert('Disabled Signal', 'This signal is disabled by the administrator.');
      return;
    }
    if (sig.assignment_status !== 'AVAILABLE') {
      Alert.alert('Unavailable', 'This signal is already assigned to another device.');
      return;
    }
    const res = await selectSignal(sig);
    if (!res.ok) {
      Alert.alert('Assignment Failed', res.error || 'Could not assign signal');
    } else {
      Alert.alert('Signal Assigned', `${sig.signal_id} is now assigned to this phone.`);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Select Predefined Signal</Text>
        <TouchableOpacity style={styles.refreshBtn} onPress={refreshSignals}>
          <Text style={styles.refreshText}>Refresh</Text>
        </TouchableOpacity>
      </View>

      {assignedSignal && (
        <View style={styles.assignedBanner}>
          <Text style={styles.assignedText}>
            Active Assignment: {assignedSignal.signal_id} ({assignedSignal.monitoring_direction})
          </Text>
          <TouchableOpacity
            onPress={async () => {
              const res = await releaseAssignedSignal();
              if (!res.ok) Alert.alert('Release Error', res.error);
            }}
          >
            <Text style={styles.releaseText}>Release</Text>
          </TouchableOpacity>
        </View>
      )}

      <FlatList
        data={signals}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: 16, gap: 10 }}
        ListEmptyComponent={
          <Text style={styles.emptyText}>
            No signals retrieved from backend. Check backend connectivity or register a signal.
          </Text>
        }
        renderItem={({ item }) => {
          const selectable = item.is_enabled && item.assignment_status === 'AVAILABLE';
          return (
            <TouchableOpacity
              style={[styles.card, !selectable && styles.cardDisabled]}
              onPress={() => handleSelect(item)}
            >
              <View style={styles.cardTop}>
                <Text style={styles.signalId}>{item.signal_id}</Text>
                <Text
                  style={[
                    styles.statusTag,
                    { color: selectable ? '#34d399' : '#94a3b8' },
                  ]}
                >
                  {!item.is_enabled ? 'DISABLED' : item.assignment_status}
                </Text>
              </View>
              <Text style={styles.signalName}>{item.signal_name}</Text>
              <Text style={styles.meta}>
                {item.prototype_location} • {item.monitoring_direction}
              </Text>
            </TouchableOpacity>
          );
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0b111e' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#233048',
  },
  title: { fontSize: 17, fontWeight: '600', color: '#f8fafc' },
  refreshBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#151e30',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#233048',
  },
  refreshText: { color: '#38bdf8', fontSize: 12, fontWeight: '600' },
  assignedBanner: {
    margin: 16,
    marginBottom: 0,
    padding: 12,
    backgroundColor: '#112233',
    borderWidth: 1,
    borderColor: '#0284c7',
    borderRadius: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  assignedText: { color: '#7dd3fc', fontSize: 12, fontWeight: '600' },
  releaseText: { color: '#f87171', fontSize: 12, fontWeight: '700' },
  card: {
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#233048',
    borderRadius: 10,
    padding: 14,
    gap: 4,
  },
  cardDisabled: { opacity: 0.55 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between' },
  signalId: { color: '#38bdf8', fontWeight: '700', fontSize: 14 },
  statusTag: { fontSize: 11, fontWeight: '700' },
  signalName: { color: '#f1f5f9', fontSize: 14, fontWeight: '600' },
  meta: { color: '#94a3b8', fontSize: 12 },
  emptyText: { color: '#64748b', textAlign: 'center', marginTop: 40, fontSize: 13 },
});
