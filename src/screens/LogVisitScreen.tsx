import * as ImagePicker from 'expo-image-picker';
import React, { useState } from 'react';
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useVisitStore } from '../store/visitStore';
import { colors } from '../theme';
import { OUTCOMES, type Outcome } from '../types';
import { persistPhoto } from '../utils/photo';

export function LogVisitScreen({ onSaved }: { onSaved: () => void }) {
  const addVisit = useVisitStore((s) => s.addVisit);

  const [shopName, setShopName] = useState('');
  const [outcome, setOutcome] = useState<Outcome>('follow_up');
  const [note, setNote] = useState('');
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [showError, setShowError] = useState(false);

  const nameMissing = shopName.trim().length === 0;

  async function takePhoto() {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Camera permission needed', 'Allow camera access, or choose a photo from the library.');
      return;
    }
    const res = await ImagePicker.launchCameraAsync({ quality: 0.5 });
    if (!res.canceled) setPhotoUri(res.assets[0].uri);
  }

  async function pickPhoto() {
    const res = await ImagePicker.launchImageLibraryAsync({ quality: 0.5 });
    if (!res.canceled) setPhotoUri(res.assets[0].uri);
  }

  async function save() {
    if (nameMissing) {
      setShowError(true);
      return;
    }
    setSaving(true);
    try {
      // A failed photo copy must not lose the visit itself.
      let storedPhoto: string | null = null;
      if (photoUri) {
        try {
          storedPhoto = await persistPhoto(photoUri);
        } catch {
          Alert.alert('Photo not saved', 'The visit will be saved without the photo.');
        }
      }
      addVisit({ shopName, outcome, note, photoUri: storedPhoto });
      setShopName('');
      setNote('');
      setOutcome('follow_up');
      setPhotoUri(null);
      setShowError(false);
      onSaved();
    } finally {
      setSaving(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={styles.container} contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <Text style={styles.label}>Shop name</Text>
        <TextInput
          style={[styles.input, showError && nameMissing && styles.inputError]}
          value={shopName}
          onChangeText={setShopName}
          placeholder="e.g. Sharma General Store"
          autoCapitalize="words"
          testID="shop-name-input"
        />
        {showError && nameMissing ? <Text style={styles.errorText}>Shop name is required</Text> : null}

        <Text style={styles.label}>Outcome</Text>
        <View style={styles.chips}>
          {OUTCOMES.map((o) => {
            const active = o.value === outcome;
            return (
              <Pressable
                key={o.value}
                onPress={() => setOutcome(o.value)}
                style={[styles.chip, active && styles.chipActive]}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{o.label}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.label}>Note</Text>
        <TextInput
          style={[styles.input, { height: 100, textAlignVertical: 'top' }]}
          value={note}
          onChangeText={setNote}
          placeholder="What happened? Anything to follow up on?"
          multiline
        />

        <Text style={styles.label}>Shop front photo (optional)</Text>
        {photoUri ? <Image source={{ uri: photoUri }} style={styles.photo} /> : null}
        <View style={styles.photoRow}>
          <Pressable style={styles.secondaryBtn} onPress={takePhoto} accessibilityRole="button">
            <Text style={styles.secondaryText}>{photoUri ? 'Retake' : 'Take photo'}</Text>
          </Pressable>
          <Pressable style={styles.secondaryBtn} onPress={pickPhoto} accessibilityRole="button">
            <Text style={styles.secondaryText}>From library</Text>
          </Pressable>
          {photoUri ? (
            <Pressable style={styles.secondaryBtn} onPress={() => setPhotoUri(null)} accessibilityRole="button">
              <Text style={[styles.secondaryText, { color: colors.red }]}>Remove</Text>
            </Pressable>
          ) : null}
        </View>

        <Pressable style={[styles.saveBtn, saving && { opacity: 0.6 }]} onPress={save} disabled={saving} accessibilityRole="button">
          <Text style={styles.saveText}>Save visit</Text>
        </Pressable>
        <Text style={styles.hint}>Saved on this phone immediately. It syncs whenever there is a connection.</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  label: { fontSize: 14, fontWeight: '700', color: colors.text, marginTop: 16, marginBottom: 6 },
  input: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: 12,
    fontSize: 16,
  },
  inputError: { borderColor: colors.red },
  errorText: { color: colors.red, fontSize: 12, marginTop: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { color: colors.text, fontWeight: '600' },
  chipTextActive: { color: '#fff' },
  photo: { width: '100%', height: 180, borderRadius: 12, marginBottom: 8, backgroundColor: colors.border },
  photoRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  secondaryBtn: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  secondaryText: { fontWeight: '600', color: colors.text },
  saveBtn: { backgroundColor: colors.primary, borderRadius: 12, padding: 16, alignItems: 'center', marginTop: 28 },
  saveText: { color: '#fff', fontSize: 17, fontWeight: '800' },
  hint: { textAlign: 'center', color: colors.muted, fontSize: 12, marginTop: 10 },
});
