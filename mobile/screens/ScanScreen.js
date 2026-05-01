// mobile/screens/ScanScreen.js
import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  Alert, ActivityIndicator, Animated, ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker     from 'expo-image-picker';
import * as DocumentPicker  from 'expo-document-picker';
import { extractBloodReport } from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function ScanScreen({ navigation }) {
  const { token } = useAuth();
  const [loading, setLoading] = useState(false);
  const [status,  setStatus]  = useState('');
  const fadeAnim  = useRef(new Animated.Value(0)).current;
  const rotateAnim= useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(fadeAnim, { toValue: 1, duration: 600, useNativeDriver: true }).start();
  }, []);

  useEffect(() => {
    if (loading) {
      Animated.loop(Animated.timing(rotateAnim, { toValue: 1, duration: 1200, useNativeDriver: true })).start();
    } else { rotateAnim.stopAnimation(); rotateAnim.setValue(0); }
  }, [loading]);

  const spin = rotateAnim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  async function processFile(uri, isPdf = false) {
    setLoading(true);
    setStatus(isPdf ? 'Reading PDF…' : 'Uploading image…');
    try {
      setStatus(isPdf ? 'Extracting values from PDF…' : 'Running OCR — this may take a moment…');
      const result = await extractBloodReport(uri, token);
      navigation.navigate('Results', { parsed: result.parsed, raw_text: result.raw_text });
    } catch (err) {
      Alert.alert(
        'Extraction Failed',
        err?.response?.data?.message || err.message ||
          'Could not connect to backend. Check config.js IP and server status.',
        [{ text: 'OK' }]
      );
    } finally { setLoading(false); setStatus(''); }
  }

  async function openCamera() {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') { Alert.alert('Permission Denied', 'Camera access required.'); return; }
    const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], allowsEditing: false, quality: 0.92 });
    if (!result.canceled && result.assets?.[0]?.uri) await processFile(result.assets[0].uri, false);
  }

  async function openGallery() {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') { Alert.alert('Permission Denied', 'Gallery access required.'); return; }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: false, quality: 0.92 });
    if (!result.canceled && result.assets?.[0]?.uri) await processFile(result.assets[0].uri, false);
  }

  async function openPdf() {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        copyToCacheDirectory: true,
      });
      if (result.canceled) return;
      const asset = result.assets?.[0];
      if (!asset?.uri) return;
      await processFile(asset.uri, true);
    } catch (err) {
      Alert.alert('Error', err.message);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        <Animated.View style={{ opacity: fadeAnim, flex: 1 }}>
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Text style={styles.backText}>‹  Back</Text>
          </TouchableOpacity>

          <Text style={styles.title}>Scan Report</Text>
          <Text style={styles.subtitle}>
            Take a photo, choose an image, or upload a PDF blood report.
          </Text>

          {loading ? (
            <View style={styles.loadingWrap}>
              <Animated.Text style={[styles.bigIcon, { transform: [{ rotate: spin }] }]}>🔬</Animated.Text>
              <Text style={styles.statusText}>{status}</Text>
              <ActivityIndicator color="#C62828" style={{ marginTop: 12 }} />
            </View>
          ) : (
            <View style={styles.illustrationWrap}>
              <View style={styles.scanFrame}>
                <Text style={styles.bigIcon}>📄</Text>
              </View>
              <Text style={styles.hintText}>Supports photos and digital PDFs</Text>
            </View>
          )}

          {!loading && (
            <>
              <View style={styles.btnGroup}>
                {/* Camera */}
                <TouchableOpacity style={styles.primaryBtn} onPress={openCamera} activeOpacity={0.85}>
                  <Text style={styles.btnIcon}>📷</Text>
                  <View>
                    <Text style={styles.primaryBtnText}>Open Camera</Text>
                    <Text style={styles.primaryBtnSub}>Take a photo of your report</Text>
                  </View>
                </TouchableOpacity>

                {/* Gallery */}
                <TouchableOpacity style={styles.secondaryBtn} onPress={openGallery} activeOpacity={0.85}>
                  <Text style={styles.btnIcon}>🖼️</Text>
                  <View>
                    <Text style={styles.secondaryBtnText}>Choose Image from Gallery</Text>
                    <Text style={styles.secondaryBtnSub}>JPG / PNG photo of report</Text>
                  </View>
                </TouchableOpacity>

                {/* PDF */}
                <TouchableOpacity style={styles.pdfBtn} onPress={openPdf} activeOpacity={0.85}>
                  <Text style={styles.btnIcon}>📑</Text>
                  <View>
                    <Text style={styles.pdfBtnText}>Upload PDF Report</Text>
                    <Text style={styles.pdfBtnSub}>Digital PDF (faster & more accurate)</Text>
                  </View>
                </TouchableOpacity>
              </View>

              <View style={styles.tipsBox}>
                <Text style={styles.tipsTitle}>📌 Tips for best results</Text>
                {[
                  'For photos: ensure good lighting, no shadows',
                  'Keep the camera steady and capture the full page',
                  'PDFs from lab portals give the highest accuracy',
                  'Ensure all test values and units are visible',
                ].map(t => <Text key={t} style={styles.tip}>• {t}</Text>)}
              </View>
            </>
          )}
        </Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe:             { flex: 1, backgroundColor: '#0D0D14' },
  container:        { flexGrow: 1, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 32 },
  backBtn:          { marginBottom: 8 },
  backText:         { color: '#C62828', fontSize: 16, fontWeight: '600' },
  title:            { fontSize: 28, fontWeight: '800', color: '#FFFFFF', marginBottom: 8 },
  subtitle:         { color: '#9E9E9E', fontSize: 14, lineHeight: 21, marginBottom: 28 },
  illustrationWrap: { alignItems: 'center', marginBottom: 32 },
  scanFrame:        { width: 180, height: 220, borderWidth: 2, borderColor: 'rgba(198,40,40,0.6)', borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(198,40,40,0.05)', marginBottom: 12 },
  bigIcon:          { fontSize: 60 },
  hintText:         { color: '#616161', fontSize: 12 },
  loadingWrap:      { alignItems: 'center', marginTop: 20, marginBottom: 40 },
  statusText:       { color: '#BDBDBD', fontSize: 14, marginTop: 16, textAlign: 'center' },
  btnGroup:         { gap: 12, marginBottom: 28 },
  primaryBtn:       { backgroundColor: '#C62828', borderRadius: 14, paddingVertical: 14, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', gap: 14, shadowColor: '#E53935', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.45, shadowRadius: 12, elevation: 8 },
  primaryBtnText:   { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  primaryBtnSub:    { color: 'rgba(255,255,255,0.65)', fontSize: 11, marginTop: 2 },
  secondaryBtn:     { borderWidth: 1.5, borderColor: 'rgba(198,40,40,0.5)', borderRadius: 14, paddingVertical: 14, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: 'rgba(198,40,40,0.06)' },
  secondaryBtnText: { color: '#EF9A9A', fontSize: 15, fontWeight: '600' },
  secondaryBtnSub:  { color: '#616161', fontSize: 11, marginTop: 2 },
  pdfBtn:           { borderWidth: 1.5, borderColor: '#42A5F5', borderRadius: 14, paddingVertical: 14, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: 'rgba(66,165,245,0.08)' },
  pdfBtnText:       { color: '#90CAF9', fontSize: 15, fontWeight: '600' },
  pdfBtnSub:        { color: '#616161', fontSize: 11, marginTop: 2 },
  btnIcon:          { fontSize: 28 },
  tipsBox:          { backgroundColor: 'rgba(255,255,255,0.04)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)', borderRadius: 14, padding: 16 },
  tipsTitle:        { color: '#EEEEEE', fontWeight: '700', fontSize: 13, marginBottom: 10 },
  tip:              { color: '#9E9E9E', fontSize: 12, lineHeight: 20 },
});
