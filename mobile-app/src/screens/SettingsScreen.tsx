import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, TouchableOpacity, ScrollView, Alert } from 'react-native';
import { useMobile } from '../context/MobileContext';

export const SettingsScreen: React.FC = () => {
  const {
    backendUrl,
    setBackendUrl,
    operatorJwt,
    setOperatorJwt,
    cameraSlot,
    setCameraSlot,
    calibrationConfirmed,
    setCalibrationConfirmed,
    checkBackend,
    gateModuleId,
    setGateModuleId,
    firebaseUserEmail,
    firebaseStatus,
    signInFirebase,
    signOutFirebase,
  } = useMobile();

  const [urlInput, setUrlInput] = useState(backendUrl);
  const [jwtInput, setJwtInput] = useState(operatorJwt);
  const [gateIdInput, setGateIdInput] = useState(gateModuleId);
  const [fbEmail, setFbEmail] = useState(firebaseUserEmail || '');
  const [fbPassword, setFbPassword] = useState('');

  const handleSave = async () => {
    await setBackendUrl(urlInput);
    await setOperatorJwt(jwtInput);
    await setGateModuleId(gateIdInput);
    await checkBackend();
    Alert.alert('Saved', 'Backend URL, Gate Module ID, and operator token saved securely.');
  };

  const handleFirebaseAuth = async () => {
    if (firebaseUserEmail) {
      await signOutFirebase();
      setFbPassword('');
      Alert.alert('Signed Out', 'Signed out of Firebase Realtime Database.');
      return;
    }
    if (!fbEmail.trim() || !fbPassword) {
      Alert.alert('Missing Credentials', 'Enter Firebase Email and Password.');
      return;
    }
    const res = await signInFirebase(fbEmail, fbPassword);
    if (res.ok) {
      setFbPassword('');
      Alert.alert('Connected', 'Signed in to Firebase Realtime Database.');
    } else {
      Alert.alert('Firebase Sign-In Failed', res.error || 'Authentication error');
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Settings &amp; Camera Configuration</Text>

      <View style={styles.field}>
        <Text style={styles.label}>FastAPI Backend URL (LAN IP or HTTPS URL)</Text>
        <TextInput
          style={styles.input}
          value={urlInput}
          onChangeText={setUrlInput}
          autoCapitalize="none"
          placeholder="http://192.168.1.100:8000"
          placeholderTextColor="#64748b"
        />
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Operator JWT (Required for Manual Signal Registration)</Text>
        <TextInput
          style={styles.input}
          value={jwtInput}
          onChangeText={setJwtInput}
          autoCapitalize="none"
          secureTextEntry
          placeholder="Paste Supabase user access token"
          placeholderTextColor="#64748b"
        />
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Camera Slot Role</Text>
        <View style={styles.row}>
          {(['CAMERA_A', 'CAMERA_B'] as const).map((slot) => (
            <TouchableOpacity
              key={slot}
              style={[styles.slotBtn, cameraSlot === slot && styles.slotBtnActive]}
              onPress={() => setCameraSlot(slot)}
            >
              <Text style={[styles.slotText, cameraSlot === slot && styles.slotTextActive]}>
                {slot}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.label}>Movable Camera Calibration Confirmation</Text>
        <Text style={styles.meta}>
          If this phone was moved to a new location, confirm its mounting angle and ROI alignment before starting a session.
        </Text>
        <TouchableOpacity
          style={[styles.slotBtn, calibrationConfirmed && styles.slotBtnActive]}
          onPress={() => setCalibrationConfirmed(!calibrationConfirmed)}
        >
          <Text style={[styles.slotText, calibrationConfirmed && styles.slotTextActive]}>
            {calibrationConfirmed ? 'CONFIRMED FOR CURRENT LOCATION' : 'CONFIRM CAMERA POSITION'}
          </Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
        <Text style={styles.saveText}>Save Settings</Text>
      </TouchableOpacity>

      <View style={styles.card}>
        <Text style={styles.label}>
          Firebase RTDB Telemetry Auth ({firebaseStatus})
        </Text>
        <Text style={styles.meta}>
          {firebaseUserEmail
            ? `Signed in as ${firebaseUserEmail}`
            : 'Sign in with your Firebase operator account to stream live ESP32 gate telemetry.'}
        </Text>

        <View style={styles.field}>
          <Text style={styles.label}>Gate Module ID</Text>
          <TextInput
            style={styles.input}
            value={gateIdInput}
            onChangeText={setGateIdInput}
            autoCapitalize="none"
            placeholder="ESP32-GATE-01"
            placeholderTextColor="#64748b"
          />
        </View>

        {!firebaseUserEmail && (
          <>
            <TextInput
              style={styles.input}
              value={fbEmail}
              onChangeText={setFbEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              placeholder="Firebase Email"
              placeholderTextColor="#64748b"
            />
            <TextInput
              style={styles.input}
              value={fbPassword}
              onChangeText={setFbPassword}
              autoCapitalize="none"
              secureTextEntry
              placeholder="Firebase Password"
              placeholderTextColor="#64748b"
            />
          </>
        )}

        <TouchableOpacity style={styles.saveBtn} onPress={handleFirebaseAuth}>
          <Text style={styles.saveText}>
            {firebaseUserEmail ? 'Sign Out of Firebase' : 'Sign In to Firebase RTDB'}
          </Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0b111e' },
  content: { padding: 16, gap: 14 },
  title: { fontSize: 18, fontWeight: '600', color: '#f8fafc' },
  field: { gap: 6 },
  label: { fontSize: 12, color: '#cbd5e1', fontWeight: '500' },
  meta: { fontSize: 12, color: '#94a3b8' },
  input: {
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#233048',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#f1f5f9',
    fontSize: 13,
  },
  row: { flexDirection: 'row', gap: 10 },
  slotBtn: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#233048',
    alignItems: 'center',
  },
  slotBtnActive: { borderColor: '#38bdf8', backgroundColor: '#152438' },
  slotText: { color: '#94a3b8', fontSize: 12, fontWeight: '600' },
  slotTextActive: { color: '#38bdf8' },
  card: {
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#233048',
    borderRadius: 10,
    padding: 14,
    gap: 8,
  },
  saveBtn: {
    backgroundColor: '#0284c7',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  saveText: { color: '#ffffff', fontWeight: '600', fontSize: 14 },
});
