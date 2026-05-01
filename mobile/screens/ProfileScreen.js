// mobile/screens/ProfileScreen.js
import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, Alert, ActivityIndicator, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { getProfile, updateCity, clearHistory } from '../services/api';

function InfoRow({ label, value, muted }) {
  return (
    <View style={s.infoRow}>
      <Text style={s.infoLabel}>{label}</Text>
      <Text style={[s.infoValue, muted && { color: '#757575', fontStyle: 'italic' }]}>{value}</Text>
    </View>
  );
}

export default function ProfileScreen({ navigation }) {
  const { user, token, logout, updateUser } = useAuth();
  const [profile,  setProfile]  = useState(null);
  const [cityEdit, setCityEdit] = useState('');
  const [editing,  setEditing]  = useState(false);
  const [saving,   setSaving]   = useState(false);
  const [loading,  setLoading]  = useState(true);

  useEffect(() => { fetchProfile(); }, []);

  async function fetchProfile() {
    setLoading(true);
    try {
      const data = await getProfile(token);
      setProfile(data.user);
      setCityEdit(data.user.city);
    } catch { Alert.alert('Error', 'Could not load profile.'); }
    finally { setLoading(false); }
  }

  async function handleSaveCity() {
    if (!cityEdit.trim()) return Alert.alert('Invalid', 'City cannot be empty.');
    setSaving(true);
    try {
      const data = await updateCity(cityEdit.trim(), token);
      setProfile(data.user);
      updateUser({ city: data.user.city });
      setEditing(false);
      Alert.alert('Saved', 'City updated successfully.');
    } catch (err) { Alert.alert('Error', err?.response?.data?.error || err.message); }
    finally { setSaving(false); }
  }

  function confirmClearHistory() {
    Alert.alert(
      'Clear Report History',
      'Are you sure you want to permanently delete all your blood report scan records? This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete All', style: 'destructive',
          onPress: async () => {
            try {
              await clearHistory(token);
              Alert.alert('Cleared', 'All scan history has been deleted.');
            } catch { Alert.alert('Error', 'Could not clear history.'); }
          },
        },
      ]
    );
  }

  function confirmLogout() {
    Alert.alert('Log Out', 'Are you sure you want to log out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log Out', style: 'destructive', onPress: logout },
    ]);
  }

  // Calculate age from DOB
  function getAge(dob) {
    if (!dob) return '—';
    const d = new Date(dob), today = new Date();
    let age = today.getFullYear() - d.getFullYear();
    if (today.getMonth() - d.getMonth() < 0 || (today.getMonth() === d.getMonth() && today.getDate() < d.getDate())) age--;
    return age;
  }

  if (loading) return (
    <SafeAreaView style={s.safe}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color="#C62828" size="large" />
      </View>
    </SafeAreaView>
  );

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
        <TouchableOpacity style={s.back} onPress={() => navigation.goBack()}>
          <Text style={s.backText}>‹  Back</Text>
        </TouchableOpacity>

        {/* Avatar */}
        <View style={s.avatarWrap}>
          <View style={s.avatar}><Text style={s.avatarText}>{(profile?.fullName || 'U')[0].toUpperCase()}</Text></View>
          <Text style={s.name}>{profile?.fullName}</Text>
          <Text style={s.uname}>@{profile?.username}</Text>
        </View>

        {/* Fixed Info */}
        <View style={s.card}>
          <Text style={s.cardTitle}>Account Information</Text>
          <InfoRow label="Full Name" value={profile?.fullName} />
          <InfoRow label="Age" value={`${getAge(profile?.dateOfBirth)} years`} />
          <InfoRow label="Date of Birth" value={profile?.dateOfBirth} />
          <InfoRow label="Username" value={`@${profile?.username}`} />
          <View style={s.divider} />
          <Text style={s.lockedNote}>🔒  Age and Username cannot be changed</Text>
        </View>

        {/* Editable City */}
        <View style={s.card}>
          <Text style={s.cardTitle}>Location</Text>
          {editing ? (
            <View>
              <TextInput style={s.input} value={cityEdit} onChangeText={setCityEdit}
                placeholder="Enter city" placeholderTextColor="#555" autoCapitalize="words" />
              <View style={s.editRow}>
                <TouchableOpacity style={s.saveBtn} onPress={handleSaveCity} disabled={saving} activeOpacity={0.85}>
                  {saving ? <ActivityIndicator color="#fff" size="small" /> : <Text style={s.saveBtnText}>Save</Text>}
                </TouchableOpacity>
                <TouchableOpacity style={s.cancelBtn} onPress={() => { setEditing(false); setCityEdit(profile?.city || ''); }}>
                  <Text style={s.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <View style={s.cityRow}>
              <Text style={s.cityValue}>📍  {profile?.city}</Text>
              <TouchableOpacity onPress={() => setEditing(true)} style={s.editBtn}>
                <Text style={s.editBtnText}>Edit</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Actions */}
        <View style={s.card}>
          <Text style={s.cardTitle}>Security</Text>
          <TouchableOpacity style={s.actionBtn} onPress={() => navigation.navigate('ResetPassword', { mode: 'profile' })} activeOpacity={0.8}>
            <Text style={s.actionIcon}>🔑</Text>
            <Text style={s.actionText}>Change Password</Text>
            <Text style={s.actionChevron}>›</Text>
          </TouchableOpacity>
        </View>

        <View style={s.card}>
          <Text style={s.cardTitle}>Data</Text>
          <TouchableOpacity style={[s.actionBtn, s.dangerAction]} onPress={confirmClearHistory} activeOpacity={0.8}>
            <Text style={s.actionIcon}>🗑️</Text>
            <Text style={[s.actionText, { color: '#F44336' }]}>Clear Scan History</Text>
            <Text style={[s.actionChevron, { color: '#F44336' }]}>›</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={s.logoutBtn} onPress={confirmLogout} activeOpacity={0.85}>
          <Text style={s.logoutText}>Log Out</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe:        { flex: 1, backgroundColor: '#0D0D14' },
  scroll:      { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 40 },
  back:        { marginBottom: 8 },
  backText:    { color: '#C62828', fontSize: 16, fontWeight: '600' },
  avatarWrap:  { alignItems: 'center', marginBottom: 24, marginTop: 8 },
  avatar:      { width: 88, height: 88, borderRadius: 44, backgroundColor: '#C62828', alignItems: 'center', justifyContent: 'center', marginBottom: 12, shadowColor: '#E53935', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.5, shadowRadius: 12, elevation: 8 },
  avatarText:  { fontSize: 36, color: '#fff', fontWeight: '800' },
  name:        { fontSize: 22, fontWeight: '800', color: '#fff', marginBottom: 4 },
  uname:       { fontSize: 14, color: '#9E9E9E' },
  card:        { backgroundColor: 'rgba(255,255,255,0.04)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)', borderRadius: 16, padding: 16, marginBottom: 14 },
  cardTitle:   { fontSize: 12, color: '#757575', fontWeight: '700', letterSpacing: 1, textTransform: 'uppercase', marginBottom: 12 },
  infoRow:     { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.05)' },
  infoLabel:   { fontSize: 13, color: '#9E9E9E' },
  infoValue:   { fontSize: 14, color: '#EEEEEE', fontWeight: '600' },
  divider:     { height: 1, backgroundColor: 'rgba(255,255,255,0.05)', marginVertical: 10 },
  lockedNote:  { fontSize: 11, color: '#616161', textAlign: 'center' },
  input:       { backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, color: '#fff', fontSize: 15, marginBottom: 10 },
  editRow:     { flexDirection: 'row', gap: 10 },
  saveBtn:     { flex: 1, backgroundColor: '#C62828', borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
  saveBtnText: { color: '#fff', fontWeight: '700' },
  cancelBtn:   { flex: 1, borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)', borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
  cancelBtnText:{ color: '#9E9E9E', fontWeight: '600' },
  cityRow:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cityValue:   { fontSize: 15, color: '#EEEEEE', fontWeight: '600' },
  editBtn:     { backgroundColor: 'rgba(198,40,40,0.15)', borderRadius: 8, paddingHorizontal: 14, paddingVertical: 7 },
  editBtnText: { color: '#EF5350', fontWeight: '700', fontSize: 13 },
  actionBtn:   { flexDirection: 'row', alignItems: 'center', paddingVertical: 12 },
  dangerAction:{ },
  actionIcon:  { fontSize: 20, marginRight: 12 },
  actionText:  { flex: 1, fontSize: 15, color: '#EEEEEE', fontWeight: '600' },
  actionChevron:{ fontSize: 20, color: '#757575' },
  logoutBtn:   { backgroundColor: 'rgba(244,67,54,0.1)', borderWidth: 1.5, borderColor: 'rgba(244,67,54,0.4)', borderRadius: 14, paddingVertical: 16, alignItems: 'center', marginTop: 8 },
  logoutText:  { color: '#F44336', fontSize: 16, fontWeight: '700' },
});
