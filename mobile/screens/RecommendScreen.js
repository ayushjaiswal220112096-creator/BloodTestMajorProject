// mobile/screens/RecommendScreen.js
import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, Animated, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getRecommendations } from '../services/api';
import { useAuth } from '../context/AuthContext';

const DISEASES = [
  'Anemia',
  'Diabetes',
  'Hypertension',
  'Heart Disease',
  'Leukemia',
  'Polycythemia',
  'Thrombocytopenia',
  'Thyroid Disorder',
  'General Health Check',
];

// ── Multi-select chip ────────────────────────────────────────────────────────
function DiseaseChip({ label, selected, onPress }) {
  return (
    <TouchableOpacity
      style={[styles.chip, selected && styles.chipSelected]}
      onPress={onPress}
      activeOpacity={0.75}
    >
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{label}</Text>
    </TouchableOpacity>
  );
}

// ── Recommendation renderer — structured sections ─────────────────────────────
function renderRecommendation(text) {
  const lines = text.split('\n');
  const elements = [];
  let key = 0;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) { elements.push(<View key={key++} style={{ height: 8 }} />); continue; }

    if (trimmed.startsWith('## ')) {
      // Section header
      elements.push(
        <View key={key++} style={styles.sectionHeader}>
          <Text style={styles.sectionHeaderText}>{trimmed.replace('## ', '')}</Text>
        </View>
      );
    } else if (trimmed.startsWith('• ') || trimmed.startsWith('- ')) {
      // Bullet point
      const content = trimmed.slice(2);
      elements.push(
        <View key={key++} style={styles.bulletRow}>
          <Text style={styles.bulletDot}>•</Text>
          <Text style={styles.bulletText}>{content}</Text>
        </View>
      );
    } else {
      // Regular paragraph line
      elements.push(<Text key={key++} style={styles.paraText}>{trimmed}</Text>);
    }
  }
  return elements;
}

export default function RecommendScreen({ navigation, route }) {
  const { bloodValues = {} } = route.params || {};
  const { token, user } = useAuth();
  const [selectedDiseases, setSelectedDiseases] = useState([]);
  const [recommendation,   setRecommendation]   = useState('');
  const [loading,          setLoading]           = useState(false);
  const fadeAnim   = useRef(new Animated.Value(0)).current;
  const resultFade = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(fadeAnim, { toValue: 1, duration: 600, useNativeDriver: true }).start();
  }, []);
  useEffect(() => {
    if (recommendation) {
      resultFade.setValue(0);
      Animated.timing(resultFade, { toValue: 1, duration: 700, useNativeDriver: true }).start();
    }
  }, [recommendation]);

  function toggleDisease(d) {
    setSelectedDiseases(prev =>
      prev.includes(d) ? prev.filter(x => x !== d) : [...prev, d]
    );
  }

  async function handleGetRecommendations() {
    setLoading(true);
    setRecommendation('');
    try {
      const text = await getRecommendations(bloodValues, selectedDiseases, token);
      setRecommendation(text);
    } catch (err) {
      const msg = err?.response?.data?.message || err.message || 'Unknown error';
      if (msg.includes('GROQ_API_KEY')) {
        Alert.alert('API Key Missing', 'Add GROQ_API_KEY to backend/.env and restart the server.');
      } else {
        Alert.alert('Recommendation Failed', msg);
      }
    } finally { setLoading(false); }
  }

  const detectedCount = Object.values(bloodValues).filter(d => d?.normalized != null).length;
  const headerLabel = selectedDiseases.length
    ? selectedDiseases.join(' · ')
    : 'General Health Analysis';

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Animated.View style={{ opacity: fadeAnim }}>

          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Text style={styles.backText}>‹  Back</Text>
          </TouchableOpacity>
          <Text style={styles.title}>AI Health Analysis</Text>
          <Text style={styles.subtitle}>
            Powered by Qwen3-32B · includes your test history
          </Text>

          {/* Values summary */}
          <View style={styles.summaryBadge}>
            <Text style={styles.summaryBadgeText}>
              🩸  {detectedCount} blood values · history included in analysis
            </Text>
          </View>

          {/* Disease multi-select — optional */}
          <Text style={styles.sectionLabel}>Select concerns (optional — choose one or more)</Text>
          <View style={styles.chipWrap}>
            {DISEASES.map(d => (
              <DiseaseChip
                key={d} label={d}
                selected={selectedDiseases.includes(d)}
                onPress={() => toggleDisease(d)}
              />
            ))}
          </View>
          {selectedDiseases.length > 0 && (
            <TouchableOpacity onPress={() => setSelectedDiseases([])} style={styles.clearBtn}>
              <Text style={styles.clearBtnText}>✕  Clear selection</Text>
            </TouchableOpacity>
          )}

          {/* CTA */}
          <TouchableOpacity
            style={[styles.ctaBtn, loading && styles.ctaBtnDisabled]}
            onPress={handleGetRecommendations}
            disabled={loading}
            activeOpacity={0.85}
          >
            {loading ? (
              <View style={styles.loadingRow}>
                <ActivityIndicator color="#FFFFFF" size="small" />
                <Text style={styles.ctaText}>  Analysing with AI…</Text>
              </View>
            ) : (
              <Text style={styles.ctaText}>🤖  Get AI Health Analysis</Text>
            )}
          </TouchableOpacity>

          {/* Recommendation output */}
          {!!recommendation && (
            <Animated.View style={[styles.recCard, { opacity: resultFade }]}>
              <View style={styles.recHeader}>
                <Text style={styles.recHeaderIcon}>📋</Text>
                <Text style={styles.recHeaderText}>{headerLabel}</Text>
              </View>
              <View style={styles.recBody}>
                {renderRecommendation(recommendation)}
              </View>
            </Animated.View>
          )}

          {/* Disclaimer */}
          <View style={styles.disclaimer}>
            <Text style={styles.disclaimerText}>
              ⚕️  For educational purposes only. Always consult a qualified physician.
            </Text>
          </View>

        </Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe:              { flex: 1, backgroundColor: '#0D0D14' },
  scroll:            { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 40 },
  backBtn:           { marginBottom: 8 },
  backText:          { color: '#C62828', fontSize: 16, fontWeight: '600' },
  title:             { fontSize: 28, fontWeight: '800', color: '#FFFFFF', marginBottom: 8 },
  subtitle:          { color: '#9E9E9E', fontSize: 13, lineHeight: 20, marginBottom: 20 },
  summaryBadge:      { backgroundColor: 'rgba(198,40,40,0.1)', borderWidth: 1, borderColor: 'rgba(198,40,40,0.3)', borderRadius: 10, paddingVertical: 10, paddingHorizontal: 14, marginBottom: 20 },
  summaryBadgeText:  { color: '#EF9A9A', fontSize: 13, fontWeight: '600' },
  sectionLabel:      { color: '#BDBDBD', fontSize: 13, marginBottom: 10, fontWeight: '600' },
  chipWrap:          { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  chip:              { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)', backgroundColor: 'rgba(255,255,255,0.04)' },
  chipSelected:      { backgroundColor: '#C62828', borderColor: '#C62828' },
  chipText:          { color: '#9E9E9E', fontSize: 13, fontWeight: '600' },
  chipTextSelected:  { color: '#fff' },
  clearBtn:          { alignSelf: 'flex-start', marginBottom: 4 },
  clearBtnText:      { color: '#EF5350', fontSize: 12, fontWeight: '600' },
  ctaBtn:            { backgroundColor: '#C62828', borderRadius: 14, paddingVertical: 16, alignItems: 'center', marginTop: 16, marginBottom: 24, shadowColor: '#E53935', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.45, shadowRadius: 12, elevation: 8 },
  ctaBtnDisabled:    { backgroundColor: '#7B1A1A' },
  loadingRow:        { flexDirection: 'row', alignItems: 'center' },
  ctaText:           { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  recCard:           { backgroundColor: 'rgba(255,255,255,0.04)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', borderRadius: 16, overflow: 'hidden', marginBottom: 20 },
  recHeader:         { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'rgba(198,40,40,0.15)', padding: 14, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.07)' },
  recHeaderIcon:     { fontSize: 18 },
  recHeaderText:     { color: '#FFFFFF', fontWeight: '700', fontSize: 14, flex: 1 },
  recBody:           { padding: 16 },
  // Structured output styles
  sectionHeader:     { backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 8, paddingVertical: 8, paddingHorizontal: 10, marginTop: 12, marginBottom: 6 },
  sectionHeaderText: { color: '#EEEEEE', fontSize: 14, fontWeight: '700' },
  bulletRow:         { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 6, paddingLeft: 4 },
  bulletDot:         { color: '#C62828', fontSize: 16, marginRight: 8, lineHeight: 22 },
  bulletText:        { color: '#BDBDBD', fontSize: 13, lineHeight: 22, flex: 1 },
  paraText:          { color: '#BDBDBD', fontSize: 13, lineHeight: 22, marginBottom: 4 },
  disclaimer:        { backgroundColor: 'rgba(255,193,7,0.07)', borderLeftWidth: 3, borderLeftColor: '#FFC107', borderRadius: 10, padding: 14 },
  disclaimerText:    { color: '#BDBDBD', fontSize: 11, lineHeight: 18 },
});
