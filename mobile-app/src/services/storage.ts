import * as SecureStore from 'expo-secure-store';

const KEYS = {
  DEVICE_UID: 'rm_device_uid',
  DEVICE_TOKEN: 'rm_device_token',
  OPERATOR_JWT: 'rm_operator_jwt',
  BACKEND_URL: 'rm_backend_url',
  CAMERA_SLOT: 'rm_camera_slot',
  GATE_MODULE_ID: 'rm_gate_module_id',
};

export const secureStorage = {
  getItem: (key: string) => SecureStore.getItemAsync(key),
  setItem: (key: string, value: string) => SecureStore.setItemAsync(key, value),
  deleteItem: (key: string) => SecureStore.deleteItemAsync(key),
  KEYS,
};
