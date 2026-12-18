import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme';
import type { SyncStatus } from '../types';

const MAP: Record<SyncStatus, { label: string; fg: string; bg: string }> = {
  synced: { label: '✓ Synced', fg: colors.green, bg: colors.greenBg },
  syncing: { label: '↻ Syncing…', fg: colors.blue, bg: colors.blueBg },
  pending: { label: '● Not synced', fg: colors.amber, bg: colors.amberBg },
};

export function SyncBadge({ status }: { status: SyncStatus }) {
  const m = MAP[status];
  return (
    <View style={[styles.badge, { backgroundColor: m.bg }]} accessibilityLabel={`Sync status: ${m.label}`}>
      <Text style={[styles.text, { color: m.fg }]}>{m.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  text: { fontSize: 12, fontWeight: '600' },
});
