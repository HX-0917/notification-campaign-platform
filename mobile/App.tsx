import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { BiometricGate } from './src/components/BiometricGate';
import { CampaignHealthScreen } from './src/screens/CampaignHealthScreen';
import { PushPreviewScreen } from './src/screens/PushPreviewScreen';
import { useMobileStore } from './src/store/useMobileStore';

const queryClient = new QueryClient();

function MainShell() {
  const { isUnlocked, setUnlocked, activeTab, setActiveTab } = useMobileStore();

  if (!isUnlocked) {
    return <BiometricGate onUnlock={() => setUnlocked(true)} />;
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'right', 'bottom', 'left']}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <Text style={styles.headerTitle}>NotifyOps Monitor</Text>
        <TouchableOpacity onPress={() => setUnlocked(false)}>
          <Text style={styles.lockLink}>Lock</Text>
        </TouchableOpacity>
      </View>

      <View style={{ flex: 1 }}>
        {activeTab === 'health' ? <CampaignHealthScreen /> : <PushPreviewScreen />}
      </View>

      <View style={styles.tabBar}>
        <TouchableOpacity
          style={[styles.tabItem, activeTab === 'health' && styles.tabItemActive]}
          onPress={() => setActiveTab('health')}
        >
          <Text style={[styles.tabText, activeTab === 'health' && styles.tabTextActive]}>
            Campaign Health
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabItem, activeTab === 'preview' && styles.tabItemActive]}
          onPress={() => setActiveTab('preview')}
        >
          <Text style={[styles.tabText, activeTab === 'preview' && styles.tabTextActive]}>
            Push Previewer
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <MainShell />
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#ffffff' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#e1e2ef',
    backgroundColor: '#ffffff'
  },
  headerTitle: { fontSize: 17, fontWeight: '700', color: '#18213d' },
  lockLink: { fontSize: 13, fontWeight: '600', color: '#6c4cf6' },
  tabBar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: '#e1e2ef',
    backgroundColor: '#ffffff',
    padding: 8,
    gap: 8
  },
  tabItem: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center'
  },
  tabItemActive: { backgroundColor: '#f0eff9' },
  tabText: { fontSize: 13, fontWeight: '600', color: '#667085' },
  tabTextActive: { color: '#6c4cf6' }
});
