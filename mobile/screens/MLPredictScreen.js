// mobile/screens/MLPredictScreen.js
import React, { useState, useMemo } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity,
  Alert, ActivityIndicator, KeyboardAvoidingView, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { mlPredict, getRecommendations } from '../services/api';

// ── Helpers ───────────────────────────────────────────────────────────────────
function getAge(dob) {
  if (!dob) return null;
  const d = new Date(dob), t = new Date();
  let a = t.getFullYear() - d.getFullYear();
  if (t.getMonth() - d.getMonth() < 0 || (t.getMonth() === d.getMonth() && t.getDate() < d.getDate())) a--;
  return a;
}

function resolveSource(source, bloodValues, user) {
  if (source === 'profile:age') return getAge(user?.dateOfBirth)?.toString() || '';
  if (source.startsWith('ocr:')) {
    const key = source.slice(4);
    const v = bloodValues?.[key]?.normalized;
    return v != null ? String(v) : '';
  }
  return '';
}

// ── SelectField ──────────────────────────────────────────────────────────────
function SelectField({ feature, value, onChange }) {
  return (
    <View style={sf.wrap}>
      {feature.options.map(opt => (
        <TouchableOpacity
          key={opt.value}
          style={[sf.btn, value === String(opt.value) && sf.btnActive]}
          onPress={() => onChange(String(opt.value))}
          activeOpacity={0.8}
        >
          <Text style={[sf.btnText, value === String(opt.value) && sf.btnTextActive]}>
            {opt.label}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}
const sf = StyleSheet.create({
  wrap:        { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 },
  btn:         { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)', backgroundColor: 'rgba(255,255,255,0.04)' },
  btnActive:   { backgroundColor: '#C62828', borderColor: '#C62828' },
  btnText:     { color: '#9E9E9E', fontSize: 13, fontWeight: '600' },
  btnTextActive:{ color: '#fff' },
});

// ── Prediction result card ────────────────────────────────────────────────────
function PredictionCard({ disease, prediction }) {
  const isRisk = prediction === 1;
  return (
    <View style={[pc.card, { borderColor: isRisk ? '#F44336' : '#4CAF50', backgroundColor: isRisk ? 'rgba(244,67,54,0.08)' : 'rgba(76,175,80,0.08)' }]}>
      <Text style={pc.bigIcon}>{isRisk ? '⚠️' : '✅'}</Text>
      <Text style={[pc.label, { color: isRisk ? '#F44336' : '#4CAF50' }]}>
        {isRisk ? 'HIGH RISK DETECTED' : 'LOW RISK'}
      </Text>
      <Text style={pc.sublabel}>
        {isRisk
          ? `The model indicates elevated risk for ${disease}. Please consult a doctor.`
          : `The model does not indicate significant risk for ${disease} based on the provided values.`}
      </Text>
    </View>
  );
}
const pc = StyleSheet.create({
  card:     { borderWidth: 2, borderRadius: 18, padding: 20, alignItems: 'center', marginVertical: 20 },
  bigIcon:  { fontSize: 48, marginBottom: 10 },
  label:    { fontSize: 20, fontWeight: '800', marginBottom: 8, textAlign: 'center' },
  sublabel: { color: '#BDBDBD', fontSize: 13, textAlign: 'center', lineHeight: 20 },
});

// ── Main screen ───────────────────────────────────────────────────────────────
export default function MLPredictScreen({ navigation, route }) {
  const { model, bloodValues = {} } = route.params || {};
  const { user, token } = useAuth();

  // Initialise form values: pre-fill from OCR/profile, blank otherwise
  const initialValues = useMemo(() => {
    const v = {};
    (model?.features || []).forEach(f => {
      v[f.key] = resolveSource(f.source, bloodValues, user);
    });
    return v;
  }, [model, bloodValues, user]);

  const [values,     setValues]     = useState(initialValues);
  const [loading,    setLoading]    = useState(false);
  const [prediction, setPrediction] = useState(null); // null | 0 | 1
  const [recLoading, setRecLoading] = useState(false);
  const [recText,    setRecText]    = useState('');

  function set(key, val) { setValues(v => ({ ...v, [key]: val })); }

  async function handlePredict() {
    // Validate all fields are filled
    const missing = (model?.features || []).filter(f => values[f.key] === '' || values[f.key] == null);
    if (missing.length > 0) {
      Alert.alert('Missing Values', `Please fill: ${missing.map(f => f.label).join(', ')}`);
      return;
    }

    // Build ordered feature array
    const features = (model?.features || []).map(f => {
      const v = values[f.key];
      return f.type === 'number' ? parseFloat(v) : parseInt(v, 10);
    });

    setLoading(true);
    setPrediction(null);
    setRecText('');
    try {
      const data = await mlPredict(model.id, features, token);
      setPrediction(data.prediction);
    } catch (err) {
      const msg = err?.response?.data?.message || err.message;
      Alert.alert('Prediction Failed', msg);
    } finally { setLoading(false); }
  }

  async function handleRecommend() {
    setRecLoading(true);
    try {
      const enriched = { ...bloodValues };
      // Add user-entered values to context for better recommendations
      (model?.features || []).forEach(f => {
        if (!enriched[f.key] && values[f.key]) {
          enriched[f.key] = { normalized: parseFloat(values[f.key]) || values[f.key], unit: '' };
        }
      });
      const text = await getRecommendations(enriched, `${model?.name} (ML Risk: ${prediction === 1 ? 'HIGH' : 'LOW'})`, token);
      setRecText(text);
    } catch (err) {
      Alert.alert('Error', err?.response?.data?.message || err.message);
    } finally { setRecLoading(false); }
  }

  const prefilled = (model?.features || []).filter(f => f.source !== 'user');
  const manual    = (model?.features || []).filter(f => f.source === 'user');

  return (
    <SafeAreaView style={s.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>

          <TouchableOpacity style={s.back} onPress={() => navigation.goBack()}>
            <Text style={s.backText}>‹  Back</Text>
          </TouchableOpacity>

          <View style={s.header}>
            <Text style={s.headerIcon}>{model?.icon}</Text>
            <View>
              <Text style={s.title}>{model?.name}</Text>
              <Text style={s.subtitle}>ML Risk Prediction</Text>
            </View>
          </View>

          {/* Pre-filled values */}
          {prefilled.length > 0 && (
            <View style={s.section}>
              <Text style={s.sectionTitle}>📋  Pre-filled Values</Text>
              <Text style={s.sectionSub}>From your profile and blood report</Text>
              {prefilled.map(f => (
                <View key={f.key} style={s.preRow}>
                  <Text style={s.preLabel}>{f.label}</Text>
                  <View style={s.preBadge}>
                    <Text style={s.preValue}>{values[f.key] || '—'}</Text>
                    <Text style={s.preSource}>{f.source.startsWith('ocr') ? 'OCR' : 'Profile'}</Text>
                  </View>
                </View>
              ))}
            </View>
          )}

          {/* Manual inputs */}
          {manual.length > 0 && (
            <View style={s.section}>
              <Text style={s.sectionTitle}>✏️  Additional Information</Text>
              <Text style={s.sectionSub}>Please enter the following values</Text>
              {manual.map(f => (
                <View key={f.key} style={s.inputGroup}>
                  <Text style={s.label}>{f.label}</Text>
                  {f.type === 'select' ? (
                    <SelectField feature={f} value={values[f.key]} onChange={v => set(f.key, v)} />
                  ) : (
                    <TextInput
                      style={s.input}
                      placeholder={f.placeholder || 'Enter value'}
                      placeholderTextColor="#555"
                      value={values[f.key]}
                      onChangeText={v => set(f.key, v)}
                      keyboardType="numeric"
                    />
                  )}
                </View>
              ))}
            </View>
          )}

          {/* Predict button */}
          <TouchableOpacity
            style={[s.predictBtn, loading && s.btnDisabled]}
            onPress={handlePredict} disabled={loading} activeOpacity={0.85}
          >
            {loading
              ? <ActivityIndicator color="#fff" />
              : <Text style={s.predictBtnText}>🧬  Get ML Prediction</Text>}
          </TouchableOpacity>

          {/* Result */}
          {prediction !== null && (
            <>
              <PredictionCard disease={model?.name} prediction={prediction} />

              <TouchableOpacity
                style={[s.recBtn, recLoading && s.btnDisabled]}
                onPress={handleRecommend} disabled={recLoading} activeOpacity={0.85}
              >
                {recLoading
                  ? <ActivityIndicator color="#fff" />
                  : <Text style={s.recBtnText}>🤖  Get AI Recommendations</Text>}
              </TouchableOpacity>
            </>
          )}

          {/* Recommendation text */}
          {!!recText && (
            <View style={s.recCard}>
              <Text style={s.recTitle}>AI Health Recommendations</Text>
              <Text style={s.recText}>{recText}</Text>
            </View>
          )}

        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe:         { flex: 1, backgroundColor: '#0D0D14' },
  scroll:       { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 48 },
  back:         { marginBottom: 16 },
  backText:     { color: '#C62828', fontSize: 16, fontWeight: '600' },
  header:       { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 24 },
  headerIcon:   { fontSize: 40 },
  title:        { fontSize: 22, fontWeight: '800', color: '#fff' },
  subtitle:     { fontSize: 13, color: '#9E9E9E', marginTop: 2 },
  section:      { backgroundColor: 'rgba(255,255,255,0.04)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)', borderRadius: 16, padding: 16, marginBottom: 16 },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: '#EEEEEE', marginBottom: 4 },
  sectionSub:   { fontSize: 11, color: '#616161', marginBottom: 14 },
  preRow:       { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.05)' },
  preLabel:     { fontSize: 13, color: '#9E9E9E', flex: 1 },
  preBadge:     { alignItems: 'flex-end' },
  preValue:     { fontSize: 14, fontWeight: '700', color: '#EEEEEE' },
  preSource:    { fontSize: 9, color: '#424242', marginTop: 1 },
  inputGroup:   { marginBottom: 16 },
  label:        { fontSize: 13, color: '#BDBDBD', marginBottom: 6, fontWeight: '600' },
  input:        { backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', borderRadius: 12, paddingHorizontal: 16, paddingVertical: 13, color: '#fff', fontSize: 15 },
  predictBtn:   { backgroundColor: '#C62828', borderRadius: 14, paddingVertical: 16, alignItems: 'center', marginBottom: 4, shadowColor: '#E53935', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.4, shadowRadius: 12, elevation: 8 },
  predictBtnText:{ color: '#fff', fontSize: 16, fontWeight: '700' },
  recBtn:       { backgroundColor: '#1A3A1A', borderWidth: 1.5, borderColor: '#4CAF50', borderRadius: 14, paddingVertical: 16, alignItems: 'center', marginBottom: 16 },
  recBtnText:   { color: '#4CAF50', fontSize: 16, fontWeight: '700' },
  btnDisabled:  { opacity: 0.5 },
  recCard:      { backgroundColor: 'rgba(255,255,255,0.04)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)', borderRadius: 16, padding: 16 },
  recTitle:     { fontSize: 14, fontWeight: '700', color: '#EEEEEE', marginBottom: 10 },
  recText:      { color: '#BDBDBD', fontSize: 13, lineHeight: 22 },
});
