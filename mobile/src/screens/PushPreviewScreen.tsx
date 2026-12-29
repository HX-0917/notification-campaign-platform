import React, { useState } from 'react';
import {
  Image,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View
} from 'react-native';

const DEVICE_WIDTHS = [
  { label: 'Compact (320dp)', width: 320 },
  { label: 'Standard (375dp)', width: 375 },
  { label: 'Wide (430dp)', width: 430 }
] as const;

export function PushPreviewScreen() {
  const { width: screenWidth } = useWindowDimensions();
  const [title, setTitle] = useState('Security Alert: New Login Detected');
  const [body, setBody] = useState(
    'Hi {{recipientId}}, we noticed a sign-in from Kuala Lumpur on iOS. Tap to review activity or freeze card.'
  );
  const [richMediaEnabled, setRichMediaEnabled] = useState(true);
  const [collapsed, setCollapsed] = useState(false);
  const [deviceIndex, setDeviceIndex] = useState(1);

  const previewWidth = Math.min(DEVICE_WIDTHS[deviceIndex].width, Math.max(0, screenWidth - 32));

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.sectionTitle}>Push Template Editor</Text>

      <View style={styles.formCard}>
        <Text style={styles.label}>Notification Title</Text>
        <TextInput
          value={title}
          onChangeText={setTitle}
          style={styles.input}
          placeholder="Push title"
        />

        <Text style={styles.label}>Message Body</Text>
        <TextInput
          value={body}
          onChangeText={setBody}
          style={[styles.input, { height: 76, textAlignVertical: 'top' }]}
          multiline
          placeholder="Push body"
        />

        <View style={styles.switchRow}>
          <Text style={styles.label}>Include Rich Media Banner</Text>
          <Switch value={richMediaEnabled} onValueChange={setRichMediaEnabled} />
        </View>

        <View style={styles.switchRow}>
          <Text style={styles.label}>Collapsed Notification State</Text>
          <Switch value={collapsed} onValueChange={setCollapsed} />
        </View>
      </View>

      <Text style={styles.sectionTitle}>Device Fragmentation Preview</Text>
      <View style={styles.chipRow}>
        {DEVICE_WIDTHS.map((dev, idx) => (
          <TouchableOpacity
            key={dev.label}
            onPress={() => setDeviceIndex(idx)}
            style={[styles.chip, deviceIndex === idx && styles.chipActive]}
          >
            <Text style={[styles.chipText, deviceIndex === idx && styles.chipTextActive]}>
              {dev.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.stage}>
        <View style={[styles.deviceFrame, { width: previewWidth }]}>
          <Text style={styles.lockTime}>09:41</Text>

          <View style={styles.notificationCard}>
            <View style={styles.notifHeader}>
              <View style={styles.appIcon}>
                <Text style={styles.appIconText}>AF</Text>
              </View>
              <Text style={styles.appName}>APPFUXION BANK</Text>
              <Text style={styles.timestamp}>now</Text>
            </View>

            <Text style={styles.notifTitle} numberOfLines={collapsed ? 1 : 2}>
              {title || 'Untitled Notification'}
            </Text>

            <Text style={styles.notifBody} numberOfLines={collapsed ? 1 : 4}>
              {body.replace('{{recipientId}}', 'Aisyah')}
            </Text>

            {!collapsed && richMediaEnabled && (
              <Image
                source={{
                  uri: 'https://images.unsplash.com/photo-1563013544-824ae1b704d3?w=600&q=80'
                }}
                style={styles.richImage}
              />
            )}
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 16, gap: 12 },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: '#0f172a', marginTop: 4 },
  formCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 10
  },
  label: { fontSize: 12, fontWeight: '600', color: '#475569' },
  input: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    padding: 10,
    fontSize: 13,
    color: '#0f172a',
    backgroundColor: '#f8fafc'
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#e2e8f0'
  },
  chipActive: { backgroundColor: '#4f46e5' },
  chipText: { fontSize: 12, fontWeight: '600', color: '#334155' },
  chipTextActive: { color: '#ffffff' },
  stage: { alignItems: 'center', paddingVertical: 12 },
  deviceFrame: {
    backgroundColor: '#0f172a',
    borderRadius: 28,
    padding: 16,
    minHeight: 260,
    borderWidth: 3,
    borderColor: '#334155'
  },
  lockTime: {
    color: '#f8fafc',
    fontSize: 32,
    fontWeight: '300',
    textAlign: 'center',
    marginBottom: 16
  },
  notificationCard: {
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderRadius: 16,
    padding: 12
  },
  notifHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 6, gap: 6 },
  appIcon: {
    width: 18,
    height: 18,
    borderRadius: 5,
    backgroundColor: '#4f46e5',
    alignItems: 'center',
    justifyContent: 'center'
  },
  appIconText: { color: '#fff', fontSize: 9, fontWeight: '800' },
  appName: { fontSize: 10, fontWeight: '700', color: '#475569', flex: 1 },
  timestamp: { fontSize: 10, color: '#64748b' },
  notifTitle: { fontSize: 13, fontWeight: '700', color: '#0f172a', marginBottom: 2 },
  notifBody: { fontSize: 12, color: '#334155', lineHeight: 17 },
  richImage: { width: '100%', height: 105, borderRadius: 10, marginTop: 10 }
});
