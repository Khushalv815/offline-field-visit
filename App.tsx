import NetInfo from '@react-native-community/netinfo';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, AppState, Platform, Pressable, SafeAreaView, StyleSheet, Text, View, StatusBar as RNStatusBar } from 'react-native';
import { LogVisitScreen } from './src/screens/LogVisitScreen';
import { TodayScreen } from './src/screens/TodayScreen';
import { useVisitStore } from './src/store/visitStore';
import { colors } from './src/theme';

type Tab = 'today' | 'log';

/** Wait for AsyncStorage to be read before rendering, so we never flash an empty list. */
function useHydrated() {
  const [hydrated, setHydrated] = useState(useVisitStore.persist.hasHydrated());
  useEffect(() => {
    const unsub = useVisitStore.persist.onFinishHydration(() => setHydrated(true));
    setHydrated(useVisitStore.persist.hasHydrated());
    return unsub;
  }, []);
  return hydrated;
}

/** When do we try to sync? On launch, on reconnect, on foreground, and every few seconds (backoff decides what is actually due). */
function useAutoSync() {
  useEffect(() => {
    const { getState } = useVisitStore;

    const unsubNet = NetInfo.addEventListener((s) => {
      const online = s.isConnected !== false;
      getState().setIsOnline(online);
      if (online) void getState().syncNow({ force: true }); // reconnect: skip the backoff wait
    });
    const appSub = AppState.addEventListener('change', (st) => {
      if (st === 'active') void getState().syncNow();
    });
    const timer = setInterval(() => void getState().syncNow(), 5_000);
    void getState().syncNow();

    return () => {
      unsubNet();
      appSub.remove();
      clearInterval(timer);
    };
  }, []);
}

function Main() {
  const [tab, setTab] = useState<Tab>('today');
  useAutoSync();

  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1 }}>
        {tab === 'today' ? <TodayScreen onLogVisit={() => setTab('log')} /> : <LogVisitScreen onSaved={() => setTab('today')} />}
      </View>
      <View style={styles.tabBar}>
        <TabButton label="Today" active={tab === 'today'} onPress={() => setTab('today')} />
        <TabButton label="Log visit" active={tab === 'log'} onPress={() => setTab('log')} />
      </View>
    </View>
  );
}

function TabButton({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable style={styles.tab} onPress={onPress} accessibilityRole="tab" accessibilityState={{ selected: active }}>
      <Text style={[styles.tabText, active && styles.tabTextActive]}>{label}</Text>
    </Pressable>
  );
}

export default function App() {
  const hydrated = useHydrated();
  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="dark" />
      {hydrated ? (
        <Main />
      ) : (
        <View style={styles.loading}>
          <ActivityIndicator />
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.card, paddingTop: Platform.OS === 'android' ? RNStatusBar.currentHeight ?? 0 : 0 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  tabBar: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.card },
  tab: { flex: 1, paddingVertical: 14, alignItems: 'center' },
  tabText: { fontSize: 15, fontWeight: '600', color: colors.muted },
  tabTextActive: { color: colors.primary },
});
