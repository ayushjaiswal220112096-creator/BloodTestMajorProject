// mobile/screens/SignupScreen.js
import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, TextInput, TouchableOpacity,
  Alert, ActivityIndicator, ScrollView, KeyboardAvoidingView,
  Platform, Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useAuth } from '../context/AuthContext';
import { signup, checkUsername } from '../services/api';

function formatDOB(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function friendlyDate(date) {
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
}

export default function SignupScreen({ navigation }) {
  const { login: authLogin } = useAuth();
  const [form, setForm] = useState({
    fullName: '', city: '', username: '', password: '', confirm: '',
  });
  const [dob,            setDob]            = useState(new Date(2000, 0, 1));
  const [showPicker,     setShowPicker]     = useState(false);
  const [tempDate,       setTempDate]       = useState(new Date(2000, 0, 1));
  const [usernameStatus, setUsernameStatus] = useState(null);
  const [loading,        setLoading]        = useState(false);
  const debounceRef = useRef(null);

  function update(key, val) { setForm(f => ({ ...f, [key]: val })); }

  useEffect(() => {
    const u = form.username.trim();
    if (!u || u.length < 3) { setUsernameStatus(null); return; }
    setUsernameStatus('checking');
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      try {
        const data = await checkUsername(u);
        setUsernameStatus(data.available ? 'available' : 'taken');
      } catch { setUsernameStatus(null); }
    }, 600);
  }, [form.username]);

  async function handleSignup() {
    const { fullName, city, username, password, confirm } = form;
    if (!fullName || !city || !username || !password || !confirm)
      return Alert.alert('Missing Fields', 'Please fill all fields.');
    if (password.length < 6)
      return Alert.alert('Weak Password', 'Password must be at least 6 characters.');
    if (password !== confirm)
      return Alert.alert('Password Mismatch', 'Passwords do not match.');
    if (usernameStatus === 'taken')
      return Alert.alert('Username Taken', 'Please choose a different username.');
    if (usernameStatus === 'checking')
      return Alert.alert('Please Wait', 'Username availability is being checked.');

    setLoading(true);
    try {
      const data = await signup({
        fullName: fullName.trim(),
        dateOfBirth: formatDOB(dob),
        city: city.trim(),
        username: username.trim(),
        password,
      });
      await authLogin(data.token, data.user);
    } catch (err) {
      const msg = err?.response?.data?.error || err.message;
      if (msg === 'Network Error') {
        Alert.alert(
          'Cannot Reach Server',
          'Make sure:\n• Backend is running (npm start in /backend)\n• Phone and PC are on the same WiFi\n• IP in config.js matches your PC\'s LAN IP',
        );
      } else {
        Alert.alert('Signup Failed', msg);
      }
    } finally { setLoading(false); }
  }

  const statusColor = { available: '#4CAF50', taken: '#F44336', checking: '#FFC107' }[usernameStatus] || 'transparent';
  const statusMsg   = { available: '✓ Available', taken: '✗ Taken', checking: '…' }[usernameStatus] || '';

  // ── iOS: modal wrapper around the inline picker ────────────────────────────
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
              value={tempDate}
              mode="date"
              display="spinner"
              maximumDate={new Date()}
              minimumDate={new Date(1920, 0, 1)}
              onChange={(_, d) => d && setTempDate(d)}
              textColor="#FFFFFF"
              style={{ backgroundColor: '#1A1A24' }}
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
            <Text style={s.backText}>‹  Back to Login</Text>
          </TouchableOpacity>
          <Text style={s.title}>Create Account</Text>
          <Text style={s.subtitle}>Join HemaScope to track your blood health over time.</Text>

          {/* Full Name */}
          <View style={s.inputGroup}>
            <Text style={s.label}>Full Name</Text>
            <TextInput style={s.input} placeholder="Your full name" placeholderTextColor="#555"
              value={form.fullName} onChangeText={v => update('fullName', v)} autoCapitalize="words" />
          </View>

          {/* Date of Birth — calendar picker */}
          <View style={s.inputGroup}>
            <Text style={s.label}>Date of Birth</Text>
            <TouchableOpacity style={s.dateBtn} onPress={() => { setTempDate(dob); setShowPicker(true); }} activeOpacity={0.8}>
              <Text style={s.dateIcon}>📅</Text>
              <Text style={s.dateText}>{friendlyDate(dob)}</Text>
              <Text style={s.dateChevron}>›</Text>
            </TouchableOpacity>
            <Text style={s.dateHint}>Used for account recovery — store your actual date of birth.</Text>
          </View>

          {/* Android: inline picker shown in place */}
          {showPicker && Platform.OS === 'android' && (
            <DateTimePicker
              value={dob}
              mode="date"
              display="calendar"
              maximumDate={new Date()}
              minimumDate={new Date(1920, 0, 1)}
              onChange={(_, d) => { setShowPicker(false); if (d) setDob(d); }}
            />
          )}
          {/* iOS: modal sheet */}
          {Platform.OS === 'ios' && renderIOSPicker()}

          {/* City */}
          <View style={s.inputGroup}>
            <Text style={s.label}>City</Text>
            <TextInput style={s.input} placeholder="Your city" placeholderTextColor="#555"
              value={form.city} onChangeText={v => update('city', v)} autoCapitalize="words" />
          </View>

          {/* Username with live check */}
          <View style={s.inputGroup}>
            <Text style={s.label}>Username</Text>
            <View style={[s.input, { flexDirection: 'row', alignItems: 'center', paddingVertical: 0 }]}>
              <TextInput
                style={{ flex: 1, color: '#fff', fontSize: 15, paddingVertical: 13 }}
                placeholder="Choose a username" placeholderTextColor="#555"
                value={form.username} onChangeText={v => update('username', v)}
                autoCapitalize="none" autoCorrect={false} />
              {!!statusMsg && <Text style={[s.avail, { color: statusColor }]}>{statusMsg}</Text>}
            </View>
          </View>

          {/* Password */}
          <View style={s.inputGroup}>
            <Text style={s.label}>Password</Text>
            <TextInput style={s.input} placeholder="Min. 6 characters" placeholderTextColor="#555"
              value={form.password} onChangeText={v => update('password', v)} secureTextEntry />
          </View>

          {/* Confirm Password */}
          <View style={s.inputGroup}>
            <Text style={s.label}>Confirm Password</Text>
            <TextInput style={s.input} placeholder="Re-enter password" placeholderTextColor="#555"
              value={form.confirm} onChangeText={v => update('confirm', v)} secureTextEntry />
          </View>

          <TouchableOpacity
            style={[s.btn, loading && s.btnDisabled]}
            onPress={handleSignup} disabled={loading} activeOpacity={0.85}>
            {loading
              ? <ActivityIndicator color="#fff" />
              : <Text style={s.btnText}>Create Account</Text>}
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
  inputGroup:  { marginBottom: 14 },
  label:       { fontSize: 13, color: '#BDBDBD', marginBottom: 6, fontWeight: '600' },
  input:       { backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', borderRadius: 12, paddingHorizontal: 16, paddingVertical: 13, color: '#fff', fontSize: 15 },
  avail:       { fontSize: 11, fontWeight: '700', marginRight: 10 },
  dateBtn: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)', borderRadius: 12,
    paddingHorizontal: 16, paddingVertical: 14,
  },
  dateIcon:    { fontSize: 18, marginRight: 10 },
  dateText:    { flex: 1, color: '#EEEEEE', fontSize: 15, fontWeight: '500' },
  dateChevron: { color: '#C62828', fontSize: 20, fontWeight: '700' },
  dateHint:    { fontSize: 11, color: '#616161', marginTop: 5, paddingHorizontal: 4 },
  btn:         { backgroundColor: '#C62828', borderRadius: 14, paddingVertical: 16, alignItems: 'center', marginTop: 8, shadowColor: '#E53935', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.4, shadowRadius: 12, elevation: 8 },
  btnDisabled: { backgroundColor: '#7B1A1A' },
  btnText:     { color: '#fff', fontSize: 16, fontWeight: '700' },
  // iOS modal
  modalOverlay:{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.6)' },
  modalSheet:  { backgroundColor: '#1A1A24', borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingBottom: 30 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.08)' },
  modalTitle:  { color: '#EEEEEE', fontWeight: '700', fontSize: 16 },
  modalCancel: { color: '#9E9E9E', fontSize: 15 },
  modalDone:   { color: '#C62828', fontSize: 15, fontWeight: '700' },
});
