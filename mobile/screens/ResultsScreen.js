// mobile/screens/ResultsScreen.js
import React, { useRef, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView,
  TouchableOpacity, Animated,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

// Normal reference ranges for colour coding
const RANGES = {
  Haemoglobin:   { min: 12.0, max: 17.5 },
  RBC:           { min: 3.8,  max: 6.1  },
  MCV:           { min: 80,   max: 100  },
  MCH:           { min: 27,   max: 33   },
  MCHC:          { min: 31.5, max: 36   },
  RDW:           { min: 11.5, max: 14.5 },
  TLC:           { min: 4000, max: 11000},
  Neutrophils:   { min: 40,   max: 75   },
  Lymphocytes:   { min: 20,   max: 45   },
  Eosinophils:   { min: 1,    max: 6    },
  Monocytes:     { min: 2,    max: 10   },
  Basophils:     { min: 0,    max: 2    },
  'Platelet Count': { min: 150000, max: 400000 },
};

const FIELD_ICONS = {
  Haemoglobin: '💉', RBC: '🔴', MCV: '🔵', MCH: '🟡', MCHC: '🟠',
  RDW: '📊', TLC: '⚪', Neutrophils: '🛡️', Lymphocytes: '🦠',
  Eosinophils: '🌀', Monocytes: '🔷', Basophils: '🟣', 'Platelet Count': '🩸',
};

function statusFor(field, value) {
  if (value === null || value === undefined) return 'missing';
  const r = RANGES[field];
  if (!r) return 'unknown';
  if (value < r.min) return 'low';
  if (value > r.max) return 'high';
  return 'normal';
}

const STATUS_COLORS = {
  normal:  { bg: 'rgba(76,175,80,0.12)',  border: '#4CAF50', badge: '#4CAF50', text: '✓ Normal' },
  low:     { bg: 'rgba(33,150,243,0.12)', border: '#2196F3', badge: '#2196F3', text: '↓ Low'    },
  high:    { bg: 'rgba(244,67,54,0.12)',  border: '#F44336', badge: '#F44336', text: '↑ High'   },
  missing: { bg: 'rgba(97,97,97,0.12)',   border: '#616161', badge: '#757575', text: '— N/D'    },
  unknown: { bg: 'rgba(97,97,97,0.12)',   border: '#616161', badge: '#757575', text: '?'         },
};

function FieldCard({ field, data, index }) {
  const val    = data?.normalized;
  const unit   = data?.unit || '';
  const status = statusFor(field, val);
  const colors = STATUS_COLORS[status];
  const slideAnim = useRef(new Animated.Value(30)).current;
  const fadeAnim  = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim,  { toValue: 1, duration: 400, delay: index * 60, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 0, duration: 400, delay: index * 60, useNativeDriver: true }),
    ]).start();
  }, []);

  return (
    <Animated.View style={[
      styles.card,
      { backgroundColor: colors.bg, borderColor: colors.border },
      { opacity: fadeAnim, transform: [{ translateY: slideAnim }] },
    ]}>
      <View style={styles.cardLeft}>
        <Text style={styles.fieldIcon}>{FIELD_ICONS[field] || '🧪'}</Text>
        <View>
          <Text style={styles.fieldName}>{field}</Text>
          <Text style={styles.fieldUnit}>{unit}</Text>
        </View>
      </View>
      <View style={styles.cardRight}>
        <Text style={styles.fieldValue}>
          {val !== null && val !== undefined ? val : '—'}
        </Text>
        <View style={[styles.badge, { backgroundColor: colors.badge }]}>
          <Text style={styles.badgeText}>{colors.text}</Text>
        </View>
      </View>
    </Animated.View>
  );
}

export default function ResultsScreen({ navigation, route }) {
  const { parsed = {}, raw_text = '' } = route.params || {};
  const detected = Object.entries(parsed).filter(([, d]) => d?.normalized !== null && d?.normalized !== undefined);
  const missing  = Object.entries(parsed).filter(([, d]) => d?.normalized === null || d?.normalized === undefined);

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

        {/* Header */}
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Text style={styles.backText}>‹  Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Extracted Values</Text>

        {/* Summary chips */}
        <View style={styles.summaryRow}>
          <View style={styles.chip}>
            <Text style={styles.chipNum}>{detected.length}</Text>
            <Text style={styles.chipLabel}>Detected</Text>
          </View>
          <View style={[styles.chip, { borderColor: '#616161' }]}>
            <Text style={[styles.chipNum, { color: '#9E9E9E' }]}>{missing.length}</Text>
            <Text style={styles.chipLabel}>Not Detected</Text>
          </View>
          <View style={[styles.chip, { borderColor: '#F44336' }]}>
            <Text style={[styles.chipNum, { color: '#F44336' }]}>
              {detected.filter(([f, d]) => statusFor(f, d?.normalized) !== 'normal').length}
            </Text>
            <Text style={styles.chipLabel}>Abnormal</Text>
          </View>
        </View>

        {/* Field cards */}
        {Object.entries(parsed).map(([field, data], i) => (
          <FieldCard key={field} field={field} data={data} index={i} />
        ))}

        {/* CTA buttons */}
        <TouchableOpacity
          style={styles.ctaBtn}
          onPress={() => navigation.navigate('Recommend', { bloodValues: parsed })}
          activeOpacity={0.85}
        >
          <Text style={styles.ctaText}>🤖  Get AI Recommendations</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.mlBtn}
          onPress={() => navigation.navigate('MLDiseaseSelect', { bloodValues: parsed })}
          activeOpacity={0.85}
        >
          <Text style={styles.mlBtnText}>🧬  Predict Disease Risk (ML)</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.scanAgainBtn} onPress={() => navigation.navigate('Scan')}>
          <Text style={styles.scanAgainText}>📷  Scan Another Report</Text>
        </TouchableOpacity>

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe:       { flex: 1, backgroundColor: '#0D0D14' },
  scroll:     { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 40 },
  backBtn:    { marginBottom: 8 },
  backText:   { color: '#C62828', fontSize: 16, fontWeight: '600' },
  title:      { fontSize: 28, fontWeight: '800', color: '#FFFFFF', marginBottom: 16 },
  summaryRow: { flexDirection: 'row', gap: 10, marginBottom: 20 },
  chip: {
    flex: 1, alignItems: 'center', borderWidth: 1.5, borderColor: '#4CAF50',
    borderRadius: 12, paddingVertical: 10, backgroundColor: 'rgba(76,175,80,0.07)',
  },
  chipNum:    { fontSize: 22, fontWeight: '800', color: '#4CAF50' },
  chipLabel:  { fontSize: 10, color: '#9E9E9E', marginTop: 2 },
  card: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    borderWidth: 1, borderRadius: 14, padding: 14, marginBottom: 10,
  },
  cardLeft:   { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  fieldIcon:  { fontSize: 22 },
  fieldName:  { fontSize: 14, fontWeight: '700', color: '#EEEEEE' },
  fieldUnit:  { fontSize: 11, color: '#757575', marginTop: 1 },
  cardRight:  { alignItems: 'flex-end' },
  fieldValue: { fontSize: 18, fontWeight: '800', color: '#FFFFFF', marginBottom: 4 },
  badge: {
    borderRadius: 6, paddingHorizontal: 8, paddingVertical: 2,
  },
  badgeText:  { fontSize: 10, color: '#FFFFFF', fontWeight: '700' },
  ctaBtn: {
    backgroundColor: '#C62828', borderRadius: 14, paddingVertical: 16,
    alignItems: 'center', marginTop: 24, marginBottom: 10,
    shadowColor: '#E53935', shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.45, shadowRadius: 12, elevation: 8,
  },
  ctaText:       { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  mlBtn: {
    backgroundColor: 'rgba(66,165,245,0.12)', borderWidth: 1.5, borderColor: '#42A5F5',
    borderRadius: 14, paddingVertical: 14, alignItems: 'center', marginBottom: 10,
  },
  mlBtnText:     { color: '#42A5F5', fontSize: 15, fontWeight: '700' },
  scanAgainBtn:  { borderWidth: 1.5, borderColor: 'rgba(198,40,40,0.4)', borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
  scanAgainText: { color: '#EF9A9A', fontSize: 15, fontWeight: '600' },
});
