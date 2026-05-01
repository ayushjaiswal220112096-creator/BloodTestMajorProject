// mobile/screens/HomeScreen.js
import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Dimensions, RefreshControl, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { LineChart } from 'react-native-chart-kit';
import { useAuth } from '../context/AuthContext';
import { getHistory } from '../services/api';

const { width: W } = Dimensions.get('window');
const CHART_W = W - 48;

const CHART_PARAMS = [
  { key: 'Haemoglobin',    label: 'Haemoglobin', unit: 'g/dL',         color: 'rgba(239,83,80,1)' },
  { key: 'TLC',            label: 'WBC (TLC)',   unit: 'cells/cu.mm',  color: 'rgba(66,165,245,1)' },
  { key: 'Platelet Count', label: 'Platelets',   unit: 'cells/cu.mm',  color: 'rgba(102,187,106,1)' },
  { key: 'RBC',            label: 'RBC',         unit: 'M/cu.mm',      color: 'rgba(255,167,38,1)' },
];

function formatDate(iso) {
  const d = new Date(iso);
  return `${d.getDate()}/${d.getMonth()+1}`;
}

function ParameterChart({ param, scans }) {
  const dataPoints = scans
    .filter(s => s.parsed?.[param.key]?.normalized != null)
    .slice(0, 10)
    .reverse();

  if (dataPoints.length < 2) return (
    <View style={cs.noData}>
      <Text style={cs.noDataText}>Need 2+ scans for {param.label} chart</Text>
    </View>
  );

  const values = dataPoints.map(s => s.parsed[param.key].normalized);
  const labels = dataPoints.map(s => formatDate(s.createdAt));

  return (
    <View style={cs.chartCard}>
      <View style={cs.chartHeader}>
        <Text style={cs.chartTitle}>{param.label}</Text>
        <Text style={cs.chartUnit}>{param.unit}</Text>
      </View>
      <LineChart
        data={{ labels, datasets: [{ data: values, color: () => param.color, strokeWidth: 2 }] }}
        width={CHART_W - 32}
        height={160}
        chartConfig={{
          backgroundColor: 'transparent',
          backgroundGradientFrom: '#1A1A24',
          backgroundGradientTo:   '#1A1A24',
          decimalPlaces: 1,
          color: () => param.color,
          labelColor: () => '#757575',
          propsForDots: { r: '4', strokeWidth: '2', stroke: param.color },
          propsForBackgroundLines: { stroke: 'rgba(255,255,255,0.05)' },
        }}
        bezier
        style={{ borderRadius: 10, marginTop: 8 }}
        withInnerLines
        withOuterLines={false}
      />
    </View>
  );
}

export default function HomeScreen({ navigation }) {
  const { user, token } = useAuth();
  const [scans,     setScans]     = useState([]);
  const [loading,   setLoading]   = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchHistory = useCallback(async () => {
    if (!token) return;
    try {
      const data = await getHistory(token);
      setScans(data.scans || []);
    } catch {} finally { setLoading(false); setRefreshing(false); }
  }, [token]);

  useFocusEffect(useCallback(() => { setLoading(true); fetchHistory(); }, [fetchHistory]));

  function getAge(dob) {
    if (!dob) return '—';
    const d = new Date(dob), t = new Date();
    let a = t.getFullYear() - d.getFullYear();
    if (t.getMonth() - d.getMonth() < 0 || (t.getMonth() === d.getMonth() && t.getDate() < d.getDate())) a--;
    return a;
  }

  const latestScan = scans[0];

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchHistory(); }} tintColor="#C62828" />}
      >
        {/* ── Topbar ── */}
        <View style={s.topbar}>
          <View>
            <Text style={s.greeting}>👋  Hello,</Text>
            <Text style={s.userName}>{user?.fullName?.split(' ')[0] || 'User'}</Text>
          </View>
          <TouchableOpacity style={s.avatarBtn} onPress={() => navigation.navigate('Profile')}>
            <Text style={s.avatarLetter}>{(user?.fullName || 'U')[0].toUpperCase()}</Text>
          </TouchableOpacity>
        </View>

        {/* ── Profile summary ── */}
        <View style={s.profileCard}>
          <View style={s.profileRow}>
            <View style={s.profileItem}><Text style={s.profileVal}>{getAge(user?.dateOfBirth)}</Text><Text style={s.profileLabel}>Age</Text></View>
            <View style={s.profileDivider} />
            <View style={s.profileItem}><Text style={s.profileVal}>{scans.length}</Text><Text style={s.profileLabel}>Scans</Text></View>
            <View style={s.profileDivider} />
            <View style={s.profileItem}><Text style={s.profileVal} numberOfLines={1}>{user?.city || '—'}</Text><Text style={s.profileLabel}>City</Text></View>
          </View>
        </View>

        {/* ── Scan CTA ── */}
        <TouchableOpacity style={s.ctaBtn} onPress={() => navigation.navigate('Scan')} activeOpacity={0.85}>
          <Text style={s.ctaIcon}>📷</Text>
          <View>
            <Text style={s.ctaTitle}>Scan Blood Report</Text>
            <Text style={s.ctaSub}>Camera or gallery</Text>
          </View>
          <Text style={s.ctaArrow}>›</Text>
        </TouchableOpacity>

        {/* ML Predict CTA */}
        <TouchableOpacity style={s.mlBtn} onPress={() => navigation.navigate('MLDiseaseSelect', { bloodValues: null })} activeOpacity={0.85}>
          <Text style={s.ctaIcon}>🧬</Text>
          <View>
            <Text style={[s.ctaTitle, { color: '#42A5F5' }]}>Predict Disease Risk</Text>
            <Text style={s.ctaSub}>ML model — Heart, Anemia, Diabetes</Text>
          </View>
          <Text style={[s.ctaArrow, { color: '#42A5F5' }]}>›</Text>
        </TouchableOpacity>

        {/* ── History Charts ── */}
        <Text style={s.sectionTitle}>📊  Parameter Trends</Text>
        {loading ? (
          <View style={s.loadingBox}><ActivityIndicator color="#C62828" /></View>
        ) : scans.length < 2 ? (
          <View style={s.emptyBox}>
            <Text style={s.emptyIcon}>📈</Text>
            <Text style={s.emptyTitle}>No trends yet</Text>
            <Text style={s.emptyText}>Scan at least 2 reports to see your health trends over time.</Text>
          </View>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, gap: 12, paddingRight: 20 }}>
            {CHART_PARAMS.map(p => <ParameterChart key={p.key} param={p} scans={scans} />)}
          </ScrollView>
        )}

        {/* ── Recent Scans ── */}
        <Text style={[s.sectionTitle, { marginTop: 20 }]}>🗂️  Scan History</Text>
        {loading ? (
          <View style={s.loadingBox}><ActivityIndicator color="#C62828" /></View>
        ) : scans.length === 0 ? (
          <View style={s.emptyBox}>
            <Text style={s.emptyIcon}>🩸</Text>
            <Text style={s.emptyTitle}>No scans yet</Text>
            <Text style={s.emptyText}>Your blood report scan history will appear here.</Text>
          </View>
        ) : (
          <View style={{ paddingHorizontal: 20, paddingBottom: 32 }}>
            {scans.map((scan, i) => {
              const det = Object.values(scan.parsed || {}).filter(v => v?.normalized != null).length;
              const hb  = scan.parsed?.Haemoglobin?.normalized;
              return (
                <TouchableOpacity key={scan._id || i} style={s.scanCard}
                  onPress={() => navigation.navigate('Results', { parsed: scan.parsed, raw_text: '' })}
                  activeOpacity={0.8}>
                  <View style={s.scanLeft}>
                    <Text style={s.scanDate}>{new Date(scan.createdAt).toLocaleDateString('en-IN', { day:'numeric', month:'short', year:'numeric' })}</Text>
                    <Text style={s.scanMeta}>{det}/13 fields · {scan.disease || 'No diagnosis'}</Text>
                  </View>
                  {hb != null && (
                    <View style={s.scanHb}>
                      <Text style={s.scanHbVal}>{hb}</Text>
                      <Text style={s.scanHbLabel}>Hb g/dL</Text>
                    </View>
                  )}
                  <Text style={s.scanChevron}>›</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe:           { flex: 1, backgroundColor: '#0D0D14' },
  topbar:         { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 12, paddingBottom: 16 },
  greeting:       { fontSize: 14, color: '#757575' },
  userName:       { fontSize: 24, fontWeight: '800', color: '#fff' },
  avatarBtn:      { width: 46, height: 46, borderRadius: 23, backgroundColor: '#C62828', alignItems: 'center', justifyContent: 'center', shadowColor: '#E53935', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.5, shadowRadius: 8, elevation: 6 },
  avatarLetter:   { fontSize: 20, fontWeight: '800', color: '#fff' },
  profileCard:    { marginHorizontal: 20, backgroundColor: 'rgba(255,255,255,0.04)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)', borderRadius: 16, padding: 16, marginBottom: 16 },
  profileRow:     { flexDirection: 'row', alignItems: 'center' },
  profileItem:    { flex: 1, alignItems: 'center' },
  profileVal:     { fontSize: 20, fontWeight: '800', color: '#EEEEEE', marginBottom: 2 },
  profileLabel:   { fontSize: 11, color: '#757575' },
  profileDivider: { width: 1, height: 36, backgroundColor: 'rgba(255,255,255,0.08)' },
  ctaBtn:         { marginHorizontal: 20, flexDirection: 'row', alignItems: 'center', backgroundColor: '#C62828', borderRadius: 16, padding: 18, marginBottom: 10, shadowColor: '#E53935', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.45, shadowRadius: 12, elevation: 8 },
  mlBtn:          { marginHorizontal: 20, flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(66,165,245,0.1)', borderWidth: 1.5, borderColor: '#42A5F5', borderRadius: 16, padding: 18, marginBottom: 24 },
  ctaIcon:        { fontSize: 26, marginRight: 14 },
  ctaTitle:       { fontSize: 16, fontWeight: '700', color: '#fff' },
  ctaSub:         { fontSize: 12, color: 'rgba(255,255,255,0.7)', marginTop: 2 },
  ctaArrow:       { fontSize: 24, color: 'rgba(255,255,255,0.6)', marginLeft: 'auto' },
  sectionTitle:   { fontSize: 16, fontWeight: '700', color: '#EEEEEE', paddingHorizontal: 20, marginBottom: 12 },
  loadingBox:     { alignItems: 'center', padding: 32 },
  emptyBox:       { alignItems: 'center', paddingHorizontal: 32, paddingVertical: 24, marginHorizontal: 20, backgroundColor: 'rgba(255,255,255,0.03)', borderRadius: 16, marginBottom: 16 },
  emptyIcon:      { fontSize: 36, marginBottom: 10 },
  emptyTitle:     { fontSize: 16, fontWeight: '700', color: '#EEEEEE', marginBottom: 6 },
  emptyText:      { fontSize: 12, color: '#757575', textAlign: 'center', lineHeight: 18 },
  scanCard:       { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.04)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)', borderRadius: 14, padding: 14, marginBottom: 10 },
  scanLeft:       { flex: 1 },
  scanDate:       { fontSize: 14, fontWeight: '700', color: '#EEEEEE', marginBottom: 3 },
  scanMeta:       { fontSize: 12, color: '#757575' },
  scanHb:         { alignItems: 'center', marginRight: 12 },
  scanHbVal:      { fontSize: 18, fontWeight: '800', color: '#EF5350' },
  scanHbLabel:    { fontSize: 10, color: '#757575' },
  scanChevron:    { fontSize: 20, color: '#424242' },
});

const cs = StyleSheet.create({
  chartCard:   { width: CHART_W, backgroundColor: '#1A1A24', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)' },
  chartHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  chartTitle:  { fontSize: 15, fontWeight: '700', color: '#EEEEEE' },
  chartUnit:   { fontSize: 11, color: '#757575' },
  noData:      { width: CHART_W, height: 120, backgroundColor: '#1A1A24', borderRadius: 16, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)' },
  noDataText:  { color: '#424242', fontSize: 12 },
});
