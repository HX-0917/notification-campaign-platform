import React, { useEffect, useState } from 'react';
import * as LocalAuthentication from 'expo-local-authentication';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

interface BiometricGateProps {
  onUnlock: () => void;
}

export function BiometricGate({ onUnlock }: BiometricGateProps) {
  const [statusMessage, setStatusMessage] = useState('Authenticate with FaceID / TouchID to view tenant data');
  const [hardwareSupported, setHardwareSupported] = useState(true);

  const triggerBiometric = async () => {
    if (Platform.OS === 'web') {
      setStatusMessage('Web preview mode: tap Unlock to enter operations monitor.');
      setHardwareSupported(false);
      return;
    }
    try {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const enrolled = await LocalAuthentication.isEnrolledAsync();
      if (!hasHardware || !enrolled) {
        setHardwareSupported(false);
        setStatusMessage('Biometrics not enrolled on this device/emulator. Use fallback unlock.');
        return;
      }
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Unlock NotifyOps Monitor',
        fallbackLabel: 'Use Device Passcode',
        cancelLabel: 'Cancel'
      });
      if (result.success) {
        onUnlock();
      } else {
        setStatusMessage('Authentication cancelled or failed. Please try again.');
      }
    } catch {
      setHardwareSupported(false);
      setStatusMessage('Biometric check unavailable. Use fallback unlock.');
    }
  };

  useEffect(() => {
    triggerBiometric();
  }, []);

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.badge}>SECURITY LOCK</Text>
        <Text style={styles.title}>NotifyOps Mobile</Text>
        <Text style={styles.subtitle}>{statusMessage}</Text>

        <TouchableOpacity
          style={styles.primaryButton}
          onPress={hardwareSupported ? triggerBiometric : onUnlock}
        >
          <Text style={styles.primaryButtonText}>
            {hardwareSupported ? 'Unlock with FaceID / TouchID' : 'Continue to Dashboard'}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24
  },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#1e293b',
    borderRadius: 20,
    padding: 24,
    borderWidth: 1,
    borderColor: '#334155',
    alignItems: 'center'
  },
  badge: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: '#818cf8',
    marginBottom: 8
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: '#f8fafc',
    marginBottom: 8
  },
  subtitle: {
    fontSize: 13,
    color: '#94a3b8',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24
  },
  primaryButton: {
    width: '100%',
    backgroundColor: '#4f46e5',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center'
  },
  primaryButtonText: {
    color: '#ffffff',
    fontWeight: '600',
    fontSize: 15
  }
});
