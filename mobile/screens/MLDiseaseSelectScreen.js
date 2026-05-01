// mobile/screens/MLDiseaseSelectScreen.js
import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ML_MODELS } from '../config/mlModels';

const MODELS = Object.values(ML_MODELS);

export default function MLDiseaseSelectScreen({ navigation, route }) {
  const { bloodValues = null } = route.params || {};

  function select(model) {
    navigation.navigate('MLPredict', { model, bloodValues });
  }

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
        <TouchableOpacity style={s.back} onPress={() => navigation.goBack()}>
          <Text style={s.backText}>‹  Back</Text>
        </TouchableOpacity>

        <Text style={s.title}>Predict Disease Risk</Text>
        <Text style={s.subtitle}>
          Select a disease to run our ML model prediction based on your health parameters.
        </Text>

        {bloodValues && (
          <View style={s.infoBanner}>
            <Text style={s.infoBannerText}>📋  Blood report values are pre-filled where available.</Text>
          </View>
        )}

        {MODELS.map(model => (
          <TouchableOpacity
            key={model.id}
            style={[s.card, { borderColor: model.color }]}
            onPress={() => select(model)}
            activeOpacity={0.82}
          >
            <View style={[s.iconWrap, { backgroundColor: `${model.color}20` }]}>
              <Text style={s.icon}>{model.icon}</Text>
            </View>
            <View style={s.cardBody}>
              <Text style={[s.cardTitle, { color: model.color }]}>{model.name}</Text>
              <Text style={s.cardDesc}>{model.description}</Text>
              <Text style={s.cardMeta}>{model.features.length} parameters · ML Prediction</Text>
            </View>
            <Text style={[s.chevron, { color: model.color }]}>›</Text>
          </TouchableOpacity>
        ))}

        <View style={s.disclaimer}>
          <Text style={s.disclaimerText}>
            ⚠️  ML predictions are for educational purposes only and should not replace professional medical advice.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe:            { flex: 1, backgroundColor: '#0D0D14' },
  scroll:          { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 40 },
  back:            { marginBottom: 16 },
  backText:        { color: '#C62828', fontSize: 16, fontWeight: '600' },
  title:           { fontSize: 26, fontWeight: '800', color: '#fff', marginBottom: 8 },
  subtitle:        { color: '#9E9E9E', fontSize: 13, lineHeight: 20, marginBottom: 16 },
  infoBanner:      { backgroundColor: 'rgba(66,165,245,0.1)', borderLeftWidth: 3, borderLeftColor: '#42A5F5', borderRadius: 10, padding: 12, marginBottom: 20 },
  infoBannerText:  { color: '#90CAF9', fontSize: 12 },
  card:            { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.04)', borderWidth: 1.5, borderRadius: 18, padding: 18, marginBottom: 14, gap: 14 },
  iconWrap:        { width: 56, height: 56, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  icon:            { fontSize: 28 },
  cardBody:        { flex: 1 },
  cardTitle:       { fontSize: 18, fontWeight: '800', marginBottom: 4 },
  cardDesc:        { fontSize: 12, color: '#9E9E9E', lineHeight: 17, marginBottom: 6 },
  cardMeta:        { fontSize: 11, color: '#616161' },
  chevron:         { fontSize: 26, fontWeight: '700' },
  disclaimer:      { backgroundColor: 'rgba(255,143,0,0.08)', borderRadius: 12, padding: 14, marginTop: 8 },
  disclaimerText:  { color: '#FFB74D', fontSize: 11, lineHeight: 17 },
});
