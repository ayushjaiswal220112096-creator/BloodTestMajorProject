// mobile/screens/ResetPasswordScreen.js
// mode: 'forgot' → uses resetToken  |  mode: 'profile' → uses current password
import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, Alert, ActivityIndicator, ScrollView, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { resetPassword, changePassword } from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function ResetPasswordScreen({ navigation, route }) {
  const { mode = 'forgot', resetToken } = route.params || {};
  const { token } = useAuth();
  const [current,  setCurrent]  = useState('');
  const [newPw,    setNewPw]    = useState('');
  const [confirm,  setConfirm]  = useState('');
  const [loading,  setLoading]  = useState(false);

  async function handleSubmit() {
    if (!newPw || !confirm) return Alert.alert('Missing Fields', 'Enter new password and confirm it.');
    if (newPw.length < 6) return Alert.alert('Too Short', 'Password must be at least 6 characters.');
    if (newPw !== confirm) return Alert.alert('Mismatch', 'Passwords do not match.');
    if (mode === 'profile' && !current) return Alert.alert('Missing Field', 'Enter your current password.');

    setLoading(true);
    try {
      if (mode === 'forgot') {
        await resetPassword(resetToken, newPw);
        Alert.alert('Success', 'Password reset successfully! Please log in.', [
          { text: 'OK', onPress: () => navigation.navigate('Login') },
        ]);
      } else {
        await changePassword(current, newPw, token);
        Alert.alert('Success', 'Password changed successfully.', [
          { text: 'OK', onPress: () => navigation.goBack() },
        ]);
      }
    } catch (err) {
      Alert.alert('Failed', err?.response?.data?.error || err.message);
    } finally { setLoading(false); }
  }

  return (
    <SafeAreaView style={s.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
          <TouchableOpacity style={s.back} onPress={() => navigation.goBack()}>
            <Text style={s.backText}>‹  Back</Text>
          </TouchableOpacity>

          <Text style={s.title}>{mode === 'forgot' ? 'Set New Password' : 'Change Password'}</Text>
          <Text style={s.subtitle}>
            {mode === 'forgot' ? 'Create a new strong password for your account.' : 'Enter your current password and choose a new one.'}
          </Text>

          {mode === 'profile' && (
            <View style={s.inputGroup}>
              <Text style={s.label}>Current Password</Text>
              <TextInput style={s.input} placeholder="Current password" placeholderTextColor="#555"
                value={current} onChangeText={setCurrent} secureTextEntry />
            </View>
          )}
          <View style={s.inputGroup}>
            <Text style={s.label}>New Password</Text>
            <TextInput style={s.input} placeholder="Min. 6 characters" placeholderTextColor="#555"
              value={newPw} onChangeText={setNewPw} secureTextEntry />
          </View>
          <View style={s.inputGroup}>
            <Text style={s.label}>Confirm New Password</Text>
            <TextInput style={s.input} placeholder="Re-enter new password" placeholderTextColor="#555"
              value={confirm} onChangeText={setConfirm} secureTextEntry />
          </View>

          <TouchableOpacity style={[s.btn, loading && s.btnDisabled]} onPress={handleSubmit} disabled={loading} activeOpacity={0.85}>
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={s.btnText}>
              {mode === 'forgot' ? 'Reset Password' : 'Change Password'}
            </Text>}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe:       { flex: 1, backgroundColor: '#0D0D14' },
  scroll:     { flexGrow: 1, paddingHorizontal: 24, paddingTop: 12, paddingBottom: 40 },
  back:       { marginBottom: 16 },
  backText:   { color: '#C62828', fontSize: 16, fontWeight: '600' },
  title:      { fontSize: 26, fontWeight: '800', color: '#fff', marginBottom: 8 },
  subtitle:   { color: '#9E9E9E', fontSize: 13, lineHeight: 20, marginBottom: 24 },
  inputGroup: { marginBottom: 14 },
  label:      { fontSize: 13, color: '#BDBDBD', marginBottom: 6, fontWeight: '600' },
  input:      { backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', borderRadius: 12, paddingHorizontal: 16, paddingVertical: 13, color: '#fff', fontSize: 15 },
  btn:        { backgroundColor: '#C62828', borderRadius: 14, paddingVertical: 16, alignItems: 'center', marginTop: 8, shadowColor: '#E53935', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.4, shadowRadius: 12, elevation: 8 },
  btnDisabled:{ backgroundColor: '#7B1A1A' },
  btnText:    { color: '#fff', fontSize: 16, fontWeight: '700' },
});
