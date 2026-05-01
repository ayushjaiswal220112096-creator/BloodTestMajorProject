// mobile/screens/ForgotPasswordScreen.js
import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TextInput, TouchableOpacity,
  Alert, ActivityIndicator, ScrollView, KeyboardAvoidingView,
  Platform, Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import DateTimePicker from '@react-native-community/datetimepicker';
import { verifyIdentity } from '../services/api';

function formatDOB(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function friendlyDate(date) {
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
}

export default function ForgotPasswordScreen({ navigation }) {
  const [username,   setUsername]   = useState('');
  const [dob,        setDob]        = useState(new Date(1990, 0, 1));
  const [tempDate,   setTempDate]   = useState(new Date(1990, 0, 1));
  const [showPicker, setShowPicker] = useState(false);
  const [city,       setCity]       = useState('');
  const [loading,    setLoading]    = useState(false);

  async function handleVerify() {
    if (!username.trim() || !city.trim())
      return Alert.alert('Missing Fields', 'Please enter your username and city.');

    setLoading(true);
    try {
      const data = await verifyIdentity(username.trim(), formatDOB(dob), city.trim());
      navigation.navigate('ResetPassword', { resetToken: data.resetToken, mode: 'forgot' });
    } catch (err) {
      const msg = err?.response?.data?.error || err.message;
      if (msg === 'Network Error') {
        Alert.alert('Cannot Reach Server', 'Check that the backend is running and your WiFi is correct.');
      } else {
        Alert.alert('Verification Failed', msg);
      }
    } finally { setLoading(false); }
  }

  function renderIOSPicker() {
    return (
      <Modal transparent animationType="slide" visible={showPicker}>
        <View style={s.modalOverlay}>
          <View style={s.modalSheet}>
            <View style={s.modalHeader}>
              <TouchableOpacity onPress={() => setShowPicker(false)}>
                <Text style={s.modalCancel}>Cancel</Text>
              </TouchableOpacity>
              <Text style={s.modalTitle}>Date of Birth</Text>
              <TouchableOpacity onPress={() => { setDob(tempDate); setShowPicker(false); }}>
                <Text style={s.modalDone}>Done</Text>
              </TouchableOpacity>
            </View>
            <DateTimePicker
              value={tempDate} mode="date" display="spinner"
              maximumDate={new Date()} minimumDate={new Date(1920, 0, 1)}
              onChange={(_, d) => d && setTempDate(d)}
              textColor="#FFFFFF" style={{ backgroundColor: '#1A1A24' }}
            />
          </View>
        </View>
      </Modal>
    );
  }

  return (
    <SafeAreaView style={s.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">

          <TouchableOpacity style={s.back} onPress={() => navigation.goBack()}>
            <Text style={s.backText}>‹  Back</Text>
          </TouchableOpacity>

          <Text style={s.title}>Forgot Password</Text>
          <Text style={s.subtitle}>Verify your identity to reset your password.</Text>

          <View style={s.infoCard}>
            <Text style={s.infoText}>🔐  Your Date of Birth and City must exactly match what you entered at registration.</Text>
          </View>

          {/* Username */}
          <View style={s.inputGroup}>
            <Text style={s.label}>Username</Text>
            <TextInput style={s.input} placeholder="Your username" placeholderTextColor="#555"
              value={username} onChangeText={setUsername} autoCapitalize="none" autoCorrect={false} />
          </View>

          {/* Date of Birth */}
          <View style={s.inputGroup}>
            <Text style={s.label}>Date of Birth</Text>
            <TouchableOpacity style={s.dateBtn} onPress={() => { setTempDate(dob); setShowPicker(true); }} activeOpacity={0.8}>
              <Text style={s.dateIcon}>📅</Text>
              <Text style={s.dateText}>{friendlyDate(dob)}</Text>
              <Text style={s.dateChevron}>›</Text>
            </TouchableOpacity>
          </View>

          {showPicker && Platform.OS === 'android' && (
            <DateTimePicker value={dob} mode="date" display="calendar"
              maximumDate={new Date()} minimumDate={new Date(1920, 0, 1)}
              onChange={(_, d) => { setShowPicker(false); if (d) setDob(d); }} />
          )}
          {Platform.OS === 'ios' && renderIOSPicker()}

          {/* City */}
          <View style={s.inputGroup}>
            <Text style={s.label}>Registered City</Text>
            <TextInput style={s.input} placeholder="City you registered with" placeholderTextColor="#555"
              value={city} onChangeText={setCity} autoCapitalize="words" />
          </View>

          <TouchableOpacity style={[s.btn, loading && s.btnDisabled]} onPress={handleVerify} disabled={loading} activeOpacity={0.85}>
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={s.btnText}>Verify Identity</Text>}
          </TouchableOpacity>

        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe:        { flex: 1, backgroundColor: '#0D0D14' },
  scroll:      { flexGrow: 1, paddingHorizontal: 24, paddingTop: 12, paddingBottom: 40 },
  back:        { marginBottom: 16 },
  backText:    { color: '#C62828', fontSize: 16, fontWeight: '600' },
  title:       { fontSize: 26, fontWeight: '800', color: '#fff', marginBottom: 8 },
  subtitle:    { color: '#9E9E9E', fontSize: 13, lineHeight: 20, marginBottom: 20 },
  infoCard:    { backgroundColor: 'rgba(198,40,40,0.08)', borderLeftWidth: 3, borderLeftColor: '#C62828', borderRadius: 10, padding: 14, marginBottom: 24 },
  infoText:    { color: '#BDBDBD', fontSize: 12, lineHeight: 18 },
  inputGroup:  { marginBottom: 14 },
  label:       { fontSize: 13, color: '#BDBDBD', marginBottom: 6, fontWeight: '600' },
  input:       { backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', borderRadius: 12, paddingHorizontal: 16, paddingVertical: 13, color: '#fff', fontSize: 15 },
  dateBtn:     { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', borderRadius: 12, paddingHorizontal: 16, paddingVertical: 14 },
  dateIcon:    { fontSize: 18, marginRight: 10 },
  dateText:    { flex: 1, color: '#EEEEEE', fontSize: 15, fontWeight: '500' },
  dateChevron: { color: '#C62828', fontSize: 20, fontWeight: '700' },
  btn:         { backgroundColor: '#C62828', borderRadius: 14, paddingVertical: 16, alignItems: 'center', marginTop: 8, shadowColor: '#E53935', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.4, shadowRadius: 12, elevation: 8 },
  btnDisabled: { backgroundColor: '#7B1A1A' },
  btnText:     { color: '#fff', fontSize: 16, fontWeight: '700' },
  modalOverlay:{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.6)' },
  modalSheet:  { backgroundColor: '#1A1A24', borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingBottom: 30 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.08)' },
  modalTitle:  { color: '#EEEEEE', fontWeight: '700', fontSize: 16 },
  modalCancel: { color: '#9E9E9E', fontSize: 15 },
  modalDone:   { color: '#C62828', fontSize: 15, fontWeight: '700' },
});
