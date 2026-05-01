// mobile/screens/LoginScreen.js
import React, { useState, useRef, useEffect } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, Alert, ActivityIndicator, Animated, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { login } from '../services/api';

export default function LoginScreen({ navigation }) {
  const { login: authLogin } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading,  setLoading]  = useState(false);
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(fadeAnim, { toValue: 1, duration: 700, useNativeDriver: true }).start();
  }, []);

  async function handleLogin() {
    if (!username.trim() || !password) return Alert.alert('Missing Fields', 'Enter username and password.');
    setLoading(true);
    try {
      const data = await login(username.trim(), password);
      await authLogin(data.token, data.user);
    } catch (err) {
      Alert.alert('Login Failed', err?.response?.data?.error || err.message);
    } finally { setLoading(false); }
  }

  return (
    <SafeAreaView style={s.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
          <Animated.View style={[s.container, { opacity: fadeAnim }]}>
            <View style={s.logoWrap}>
              <View style={s.logoRing}><Text style={s.logoIcon}>🩸</Text></View>
              <Text style={s.appName}>HemaScope</Text>
              <Text style={s.tagline}>AI Blood Report Analyser</Text>
            </View>

            <Text style={s.sectionTitle}>Sign In</Text>

            <View style={s.inputGroup}>
              <Text style={s.label}>Username</Text>
              <TextInput style={s.input} placeholder="Enter username" placeholderTextColor="#555"
                value={username} onChangeText={setUsername} autoCapitalize="none" autoCorrect={false} />
            </View>
            <View style={s.inputGroup}>
              <Text style={s.label}>Password</Text>
              <TextInput style={s.input} placeholder="Enter password" placeholderTextColor="#555"
                value={password} onChangeText={setPassword} secureTextEntry />
            </View>

            <TouchableOpacity onPress={() => navigation.navigate('ForgotPassword')} style={s.forgotWrap}>
              <Text style={s.forgotText}>Forgot Password?</Text>
            </TouchableOpacity>

            <TouchableOpacity style={[s.btn, loading && s.btnDisabled]} onPress={handleLogin} disabled={loading} activeOpacity={0.85}>
              {loading ? <ActivityIndicator color="#fff" /> : <Text style={s.btnText}>Sign In</Text>}
            </TouchableOpacity>

            <View style={s.switchRow}>
              <Text style={s.switchText}>Don't have an account? </Text>
              <TouchableOpacity onPress={() => navigation.navigate('Signup')}>
                <Text style={s.switchLink}>Sign Up</Text>
              </TouchableOpacity>
            </View>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe:        { flex: 1, backgroundColor: '#0D0D14' },
  scroll:      { flexGrow: 1, justifyContent: 'center' },
  container:   { paddingHorizontal: 24, paddingBottom: 40 },
  logoWrap:    { alignItems: 'center', marginBottom: 36, marginTop: 20 },
  logoRing:    { width: 88, height: 88, borderRadius: 44, backgroundColor: 'rgba(198,40,40,0.15)', borderWidth: 2, borderColor: '#C62828', alignItems: 'center', justifyContent: 'center', marginBottom: 12, shadowColor: '#E53935', shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.7, shadowRadius: 18, elevation: 10 },
  logoIcon:    { fontSize: 40 },
  appName:     { fontSize: 30, fontWeight: '800', color: '#fff', letterSpacing: 1 },
  tagline:     { fontSize: 13, color: '#9E9E9E', marginTop: 4 },
  sectionTitle:{ fontSize: 22, fontWeight: '700', color: '#fff', marginBottom: 20 },
  inputGroup:  { marginBottom: 14 },
  label:       { fontSize: 13, color: '#BDBDBD', marginBottom: 6, fontWeight: '600' },
  input:       { backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', borderRadius: 12, paddingHorizontal: 16, paddingVertical: 13, color: '#fff', fontSize: 15 },
  forgotWrap:  { alignItems: 'flex-end', marginBottom: 20 },
  forgotText:  { color: '#C62828', fontSize: 13, fontWeight: '600' },
  btn:         { backgroundColor: '#C62828', borderRadius: 14, paddingVertical: 16, alignItems: 'center', marginBottom: 20, shadowColor: '#E53935', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.4, shadowRadius: 12, elevation: 8 },
  btnDisabled: { backgroundColor: '#7B1A1A' },
  btnText:     { color: '#fff', fontSize: 16, fontWeight: '700' },
  switchRow:   { flexDirection: 'row', justifyContent: 'center', marginTop: 4 },
  switchText:  { color: '#757575', fontSize: 14 },
  switchLink:  { color: '#EF5350', fontSize: 14, fontWeight: '700' },
});
