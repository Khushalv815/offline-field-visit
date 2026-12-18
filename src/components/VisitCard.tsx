import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme';
import { outcomeLabel, type Visit } from '../types';
import { formatTime } from '../utils/date';
import { SyncBadge } from './SyncBadge';

export function VisitCard({ visit }: { visit: Visit }) {
  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <Text style={styles.shop}>{visit.shopName}</Text>
          <Text style={styles.meta}>
            {formatTime(visit.createdAt)} · {outcomeLabel(visit.outcome)}
          </Text>
        </View>
        <SyncBadge status={visit.status} />
      </View>

      {visit.note ? <Text style={styles.note}>{visit.note}</Text> : null}

      {visit.photoUri ? <Image source={{ uri: visit.photoUri }} style={styles.photo} /> : null}

      {visit.status === 'pending' && visit.attempts > 0 ? (
        <Text style={styles.error}>
          Attempt {visit.attempts} failed: {visit.lastError}. Will retry automatically.
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  shop: { fontSize: 17, fontWeight: '700', color: colors.text },
  meta: { fontSize: 13, color: colors.muted, marginTop: 2 },
  note: { fontSize: 14, color: colors.text, marginTop: 10 },
  photo: { width: '100%', height: 140, borderRadius: 10, marginTop: 10, backgroundColor: colors.border },
  error: { fontSize: 12, color: colors.red, marginTop: 8 },
});
