import React, { useMemo } from 'react';
import { FlatList, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { VisitCard } from '../components/VisitCard';
import { useVisitStore } from '../store/visitStore';
import { colors } from '../theme';
import { formatToday, isSameDay } from '../utils/date';

export function TodayScreen({ onLogVisit }: { onLogVisit: () => void }) {
  const visits = useVisitStore((s) => s.visits);
  const isSyncing = useVisitStore((s) => s.isSyncing);
  const isOnline = useVisitStore((s) => s.isOnline);
  const simulateOffline = useVisitStore((s) => s.simulateOffline);
  const setSimulateOffline = useVisitStore((s) => s.setSimulateOffline);
  const syncNow = useVisitStore((s) => s.syncNow);

  // Select the raw array and derive here: returning a new filtered array from the
  // selector would re-render on every store change.
  const today = useMemo(
    () =>
      visits
        .filter((v) => isSameDay(v.createdAt))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [visits],
  );
  const waiting = visits.filter((v) => v.status !== 'synced').length;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.date}>{formatToday()}</Text>
        <Text style={styles.summary}>
          {today.length} visit{today.length === 1 ? '' : 's'} today
          {waiting > 0 ? ` · ${waiting} waiting to sync` : ' · all synced'}
        </Text>

        <View style={styles.toolbar}>
          <View style={styles.offlineRow}>
            <Switch value={simulateOffline} onValueChange={setSimulateOffline} />
            <Text style={styles.offlineText}>
              {simulateOffline || !isOnline ? 'Offline' : 'Online'}
              {simulateOffline ? ' (simulated)' : ''}
            </Text>
          </View>
          <Pressable
            onPress={() => void syncNow({ force: true })}
            disabled={isSyncing}
            style={[styles.syncBtn, isSyncing && { opacity: 0.5 }]}
            accessibilityRole="button"
          >
            <Text style={styles.syncBtnText}>{isSyncing ? 'Syncing…' : 'Sync now'}</Text>
          </Pressable>
        </View>
      </View>

      <FlatList
        data={today}
        keyExtractor={(v) => v.id}
        renderItem={({ item }) => <VisitCard visit={item} />}
        contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>No visits logged today</Text>
            <Pressable onPress={onLogVisit} accessibilityRole="button">
              <Text style={styles.emptyLink}>Log your first visit</Text>
            </Pressable>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  header: { backgroundColor: colors.card, padding: 16, borderBottomWidth: 1, borderBottomColor: colors.border },
  date: { fontSize: 22, fontWeight: '800', color: colors.text },
  summary: { fontSize: 14, color: colors.muted, marginTop: 4 },
  toolbar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 },
  offlineRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  offlineText: { fontSize: 14, color: colors.text },
  syncBtn: { backgroundColor: colors.primary, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 10 },
  syncBtnText: { color: '#fff', fontWeight: '700' },
  empty: { alignItems: 'center', marginTop: 60, gap: 8 },
  emptyTitle: { fontSize: 16, color: colors.muted },
  emptyLink: { fontSize: 16, color: colors.primary, fontWeight: '700' },
});
