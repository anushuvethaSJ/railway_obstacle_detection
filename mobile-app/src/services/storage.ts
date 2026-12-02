import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const KEYS = {
  DEVICE_UID: 'rm_device_uid',
  DEVICE_TOKEN: 'rm_device_token',
  OPERATOR_JWT: 'rm_operator_jwt',
  BACKEND_URL: 'rm_backend_url',
  CAMERA_SLOT: 'rm_camera_slot',
  GATE_MODULE_ID: 'rm_gate_module_id',
};

function getWebStorage(): Storage | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    return window.localStorage ?? null;
  } catch {
    return null;
  }
}

export const secureStorage = {
  getItem: async (key: string): Promise<string | null> => {
    if (Platform.OS === 'web') {
      const storage = getWebStorage();
      if (!storage) return null;
      try {
        return storage.getItem(key);
      } catch {
        return null;
      }
    }
    return SecureStore.getItemAsync(key);
  },

  setItem: async (key: string, value: string): Promise<void> => {
    if (Platform.OS === 'web') {
      const storage = getWebStorage();
      if (!storage) return;
      try {
        storage.setItem(key, value);
      } catch {
        // Ignore storage quota / privacy mode errors on web
      }
      return;
    }
    await SecureStore.setItemAsync(key, value);
  },

  deleteItem: async (key: string): Promise<void> => {
    if (Platform.OS === 'web') {
      const storage = getWebStorage();
      if (!storage) return;
      try {
        storage.removeItem(key);
      } catch {
        // Ignore storage errors on web
      }
      return;
    }
    await SecureStore.deleteItemAsync(key);
  },

  KEYS,
};
