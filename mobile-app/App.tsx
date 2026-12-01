import React from 'react';
import { NavigationContainer, DarkTheme } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { StatusBar } from 'expo-status-bar';
import { MobileProvider } from './src/context/MobileContext';
import { HomeScreen } from './src/screens/HomeScreen';
import { SignalSelectionScreen } from './src/screens/SignalSelectionScreen';
import { RegisterSignalScreen } from './src/screens/RegisterSignalScreen';
import { CameraMonitoringScreen } from './src/screens/CameraMonitoringScreen';
import { DeviceStatusScreen } from './src/screens/DeviceStatusScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';

const Tab = createBottomTabNavigator();

const ControlDarkTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: '#0b111e',
    card: '#111827',
    text: '#f1f5f9',
    border: '#233048',
    primary: '#38bdf8',
  },
};

export default function App() {
  return (
    <MobileProvider>
      <NavigationContainer theme={ControlDarkTheme}>
        <StatusBar style="light" />
        <Tab.Navigator
          screenOptions={{
            headerStyle: { backgroundColor: '#111827' },
            headerTintColor: '#f8fafc',
            tabBarStyle: { backgroundColor: '#111827', borderTopColor: '#233048' },
            tabBarActiveTintColor: '#38bdf8',
            tabBarInactiveTintColor: '#64748b',
          }}
        >
          <Tab.Screen name="Home" component={HomeScreen} />
          <Tab.Screen name="Signals" component={SignalSelectionScreen} options={{ title: 'Select Signal' }} />
          <Tab.Screen name="Register" component={RegisterSignalScreen} options={{ title: 'New Signal' }} />
          <Tab.Screen name="Camera" component={CameraMonitoringScreen} options={{ title: 'Monitor' }} />
          <Tab.Screen name="Device" component={DeviceStatusScreen} options={{ title: 'Status' }} />
          <Tab.Screen name="Settings" component={SettingsScreen} />
        </Tab.Navigator>
      </NavigationContainer>
    </MobileProvider>
  );
}
