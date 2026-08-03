import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Platform, StyleSheet, Text, View } from 'react-native';
import { useStatus } from '@powersync/react';

import { powersync } from '../lib/powersync/client';

// Reads PowerSync's live sync status and the local upload queue, and shows it
// in plain language for a non-technical audience:
//   • a connection light (green connected / amber working / grey offline)
//   • a spinner while data is actively moving
//   • "last synced X ago"
//   • "N changes waiting to sync" (climbs while offline, drains on reconnect)
export function SyncStatusCard() {
  const status = useStatus();

  // Poll the local CRUD upload queue (ps_crud) so the "waiting" count updates
  // live even while offline. Also re-stamps `now` each tick so the relative
  // "last synced" time stays fresh.
  const [pending, setPending] = useState(0);
  const [, setNow] = useState(Date.now());
  useEffect(() => {
    let active = true;
    const check = async () => {
      setNow(Date.now());
      try {
        const rows = await powersync.getAll<{ count: number }>('SELECT count(*) AS count FROM ps_crud');
        if (active) setPending(rows?.[0]?.count ?? 0);
      } catch {
        /* queue table not ready yet — ignore */
      }
    };
    check();
    const id = setInterval(check, 1500);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, []);

  const connected = !!status.connected;
  const syncing = status.dataFlowStatus.uploading || status.dataFlowStatus.downloading;
  const connecting = status.connecting || (connected && !status.hasSynced);
  const state: keyof typeof STATES = !connected ? 'offline' : syncing ? 'syncing' : connecting ? 'connecting' : 'connected';
  const s = STATES[state];

  // Gentle pulse on the light while connecting/syncing.
  const pulse = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (connecting || syncing) {
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(pulse, { toValue: 0.35, duration: 600, useNativeDriver: Platform.OS !== 'web' }),
          Animated.timing(pulse, { toValue: 1, duration: 600, useNativeDriver: Platform.OS !== 'web' }),
        ])
      );
      loop.start();
      return () => {
        loop.stop();
        pulse.setValue(1);
      };
    }
    pulse.setValue(1);
  }, [connecting, syncing, pulse]);

  return (
    <View style={[styles.card, { backgroundColor: s.tint, borderColor: s.accent }]}>
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <Animated.View style={[styles.dot, { backgroundColor: s.accent, opacity: pulse }]} />
          <Text style={[styles.label, { color: s.accent }]}>{s.label}</Text>
        </View>
        {syncing ? <ActivityIndicator size="small" color={s.accent} /> : null}
      </View>

      <Text style={styles.meta}>Last synced: {timeAgo(status.lastSyncedAt, status.hasSynced)}</Text>

      <View style={[styles.pending, { backgroundColor: pending > 0 ? '#fdf1dd' : '#e7f5ec' }]}>
        <Text style={[styles.pendingText, { color: pending > 0 ? '#9a6300' : '#1e5b34' }]}>
          {pending > 0
            ? `${pending} change${pending === 1 ? '' : 's'} waiting to sync`
            : '✓ All changes synced'}
        </Text>
      </View>

      {pending > 0 ? (
        <View style={styles.backendRow}>
          <Text style={styles.backendText}>✓ Saved on your device</Text>
        </View>
      ) : status.hasSynced ? (
        <View style={styles.backendRow}>
          <Text style={styles.backendText}>✓ Changes saved in backend</Text>
        </View>
      ) : null}
    </View>
  );
}

function timeAgo(date: Date | undefined, hasSynced: boolean | undefined): string {
  if (!date || !hasSynced) return 'not yet';
  const secs = Math.max(0, Math.round((Date.now() - date.getTime()) / 1000));
  if (secs < 5) return 'just now';
  if (secs < 60) return `${secs}s ago`;
  const mins = Math.round(secs / 60);
  if (mins < 60) return `${mins}m ago`;
  return `${Math.round(mins / 60)}h ago`;
}

const STATES = {
  connected:  { label: 'Connected',   accent: '#2e7d4c', tint: '#eaf6ee' },
  syncing:    { label: 'Syncing…',    accent: '#d98a1e', tint: '#fdf3e2' },
  connecting: { label: 'Connecting…', accent: '#d98a1e', tint: '#fdf3e2' },
  offline:    { label: 'Offline',     accent: '#7b8794', tint: '#eef0f2' },
} as const;

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 16,
    marginBottom: 12,
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dot: { width: 12, height: 12, borderRadius: 6 },
  label: { fontSize: 17, fontWeight: '600' },
  meta: { marginTop: 6, fontSize: 13, color: '#5a6472' },
  pending: { marginTop: 12, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 9, alignSelf: 'flex-start' },
  pendingText: { fontSize: 14, fontWeight: '600' },
  backendRow: { marginTop: 8 },
  backendText: { fontSize: 13, fontWeight: '600', color: '#2e7d4c' },
});
