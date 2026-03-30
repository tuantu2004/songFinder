import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, Platform, KeyboardAvoidingView, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { useAudioRecorder, LOCALES } from '../../src/hooks/UseAudioRecorder';
import { saveHistory } from '../../src/services/historyService';
import { RecordButton } from '../../src/components/RecordButton';
import { ResultCard } from '../../src/components/ResultCard';
import { C } from '../../src/components/Colors';

const IS_WEB   = Platform.OS === "web";
const BASE_URL = IS_WEB ? "http://localhost:3000" : "http://192.168.1.6:3000";

export default function HomeScreen() {
  const {
    isRecording, isProcessing,
    transcript, voiceError, error,
    recordingMs, minRecordMs,
    locale, setLocale,
    startRecording, stopRecording, reset,
  } = useAudioRecorder();

  const [loading,      setLoading]      = useState(false);
  const [results,      setResults]      = useState(null);
  const [searched,     setSearched]     = useState(false);
  const [playingIndex, setPlayingIndex] = useState(null);
  const [toastMsg,     setToastMsg]     = useState('');
  const [toastVis,     setToastVis]     = useState(false);
  const [searchError,  setSearchError]  = useState(null); // lỗi từ /identify

  const showToast = useCallback((msg) => {
    setToastMsg(msg);
    setToastVis(true);
    setTimeout(() => setToastVis(false), 2800);
  }, []);

  // ── Tự động gọi /identify khi có transcript ──────────────
  useEffect(() => {
    if (isProcessing) return;
    if (transcript === undefined || transcript === null) return;
    if (!transcript && !voiceError) return; // chưa ghi âm lần nào

    // Nếu voiceError thì không cần search
    if (voiceError) {
      setSearched(true);
      return;
    }

    if (!transcript.trim()) return;

    (async () => {
      setLoading(true);
      setResults(null);
      setSearched(false);
      setSearchError(null);
      setPlayingIndex(null);

      try {
        const res  = await fetch(`${BASE_URL}/identify`, {
          method:  "POST",
          headers: { "Content-Type": "application/json" },
          body:    JSON.stringify({ text: transcript }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Lỗi tìm kiếm");

        const found = data.results || [];
        if (found.length === 0) {
          setSearchError("NOT_RECOGNIZED");
        } else {
          setResults(found);
          await saveHistory({ transcript, result: found[0] }).catch(() => {});
        }
      } catch (e) {
        showToast("Lỗi: " + e.message);
        setSearchError("NOT_RECOGNIZED");
      }

      setSearched(true);
      setLoading(false);
    })();
  }, [transcript, voiceError, isProcessing]);

  const handleReset = useCallback(() => {
    reset();
    setResults(null);
    setSearched(false);
    setPlayingIndex(null);
    setSearchError(null);
  }, [reset]);

  const handleRetry = useCallback(() => {
    if (!transcript) return;
    // trigger lại bằng cách set searched = false và gọi lại effect
    setResults(null);
    setSearched(false);
    setSearchError(null);
  }, [transcript]);

  const recordingSeconds = Math.floor(recordingMs / 1000);
  const canStop          = isRecording && recordingMs >= minRecordMs;

  const recordHint = isRecording
    ? (canStop
        ? 'Nhấn để dừng và xem kết quả'
        : `Hãy hát thêm ${Math.ceil((minRecordMs - recordingMs) / 1000)}s nữa...`)
    : isProcessing ? 'Đang nhận diện lời...'
    : 'Nhấn mic để bắt đầu tìm kiếm';

  // Lỗi hiển thị: ưu tiên voiceError, sau đó searchError
  const displayError = voiceError || searchError;

  return (
    <SafeAreaView style={s.safe} edges={['bottom']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={s.scroll}
          contentContainerStyle={s.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Status */}
          <View style={s.statusBar}>
            <View style={[s.statusDot, { backgroundColor: isProcessing ? C.acc2 : C.green2 }]} />
            <Text style={s.statusTxt}>
              {isProcessing ? 'Đang phân tích...' : 'Hệ thống sẵn sàng'}
            </Text>
          </View>

          {/* Locale */}
          <View style={s.localeSection}>
            <Text style={s.sectionLabel}>Ngôn ngữ ưu tiên:</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={s.localeRow}>
                {LOCALES.map(l => (
                  <TouchableOpacity
                    key={l.value}
                    style={[s.localePill, locale === l.value && s.localePillActive]}
                    onPress={() => setLocale(l.value)}
                    disabled={isRecording || isProcessing}
                  >
                    <Text style={[s.localeTxt, locale === l.value && s.localeTxtActive]}>
                      {l.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>
          </View>

          {/* Record Button */}
          <View style={s.recordWrap}>
            <RecordButton
              isRecording={isRecording}
              disabled={isProcessing || loading}
              onPress={isRecording ? stopRecording : startRecording}
            />
            <Text style={s.recordHint}>{recordHint}</Text>

            {isRecording && (
              <Text style={s.timerTxt}>
                {String(Math.floor(recordingSeconds / 60)).padStart(2, '0')}:
                {String(recordingSeconds % 60).padStart(2, '0')}
              </Text>
            )}
          </View>

          {/* Lỗi hệ thống (mic, mạng...) */}
          {!!error && !isProcessing && (
            <View style={s.errorBar}>
              <Ionicons name="alert-circle" size={18} color="#fca5a5" />
              <Text style={s.errorTxt}>{error}</Text>
              <TouchableOpacity onPress={handleReset} style={s.retryBtn}>
                <Text style={s.retryTxt}>Thử lại</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Transcript */}
          {(isProcessing || !!transcript) && (
            <View style={[s.transcriptCard, isProcessing && s.transcriptCardLoading]}>
              <View style={s.transcriptHeader}>
                <Ionicons
                  name={isProcessing ? "ellipsis-horizontal" : "checkmark-circle"}
                  size={14}
                  color={isProcessing ? C.muted : C.neon}
                />
                <Text style={s.transcriptLabel}>AI NHẬN DIỆN:</Text>
              </View>
              {isProcessing
                ? <ActivityIndicator size="small" color={C.neon} style={{ alignSelf: 'flex-start' }} />
                : <Text style={s.transcriptText}>"{transcript}"</Text>
              }
            </View>
          )}

          {/* Loading search */}
          {loading && (
            <View style={s.loadingWrap}>
              <ActivityIndicator color={C.acc3} size="large" />
              <Text style={s.loadingTxt}>Đang tìm bài hát...</Text>
            </View>
          )}

          {/* Results */}
          {!loading && searched && (
            <View style={s.resultsSection}>

              {/* Action bar — chỉ hiện khi không có lỗi */}
              {!displayError && (
                <View style={s.actionBar}>
                  <TouchableOpacity style={s.actionBtn} onPress={handleRetry} disabled={loading}>
                    <Ionicons name="refresh" size={15} color={C.neon} />
                    <Text style={s.actionTxt}>Tìm lại</Text>
                  </TouchableOpacity>
                  <View style={s.actionDivider} />
                  <TouchableOpacity style={s.actionBtn} onPress={handleReset}>
                    <Ionicons name="mic-outline" size={15} color={C.muted} />
                    <Text style={[s.actionTxt, { color: C.muted }]}>Ghi âm mới</Text>
                  </TouchableOpacity>
                </View>
              )}

              {/* Error states */}
              {displayError ? (
                <View style={s.notFound}>
                  <Text style={s.nfEmoji}>⚠️</Text>
                  {displayError === "NO_SPEECH" && (
                    <>
                      <Text style={s.nfTitle}>Không phát hiện giọng nói</Text>
                      <Text style={s.nfSub}>Hãy hát to và rõ hơn nhé</Text>
                    </>
                  )}
                  {displayError === "UNCLEAR_SPEECH" && (
                    <>
                      <Text style={s.nfTitle}>Giọng nói không rõ</Text>
                      <Text style={s.nfSub}>Thử hát ít nhất 1 câu hoàn chỉnh</Text>
                    </>
                  )}
                  {displayError === "NOT_RECOGNIZED" && (
                    <>
                      <Text style={s.nfTitle}>Không nhận diện được</Text>
                      <Text style={s.nfSub}>Thử hát đoạn điệp khúc rõ hơn</Text>
                    </>
                  )}
                  <TouchableOpacity style={s.btnPrimary} onPress={handleReset}>
                    <Text style={s.btnPrimaryTxt}>🎤 Ghi âm lại</Text>
                  </TouchableOpacity>
                </View>

              ) : results && results.length > 0 ? (
                <>
                  <View style={s.resultsHeader}>
                    <Text style={s.resultsTitle}>Bài hát trùng khớp</Text>
                    <Text style={s.resultsCount}>{results.length} kết quả</Text>
                  </View>
                  {results.map((r, i) => (
                    <ResultCard
                      key={i}
                      result={r}
                      rank={i}
                      isPlaying={playingIndex === i}
                      onPlay={() => setPlayingIndex(i)}
                      onStop={() => setPlayingIndex(null)}
                    />
                  ))}
                  <TouchableOpacity style={s.resetBtn} onPress={handleReset}>
                    <Text style={s.resetTxt}>Làm mới tìm kiếm</Text>
                  </TouchableOpacity>
                </>

              ) : (
                <View style={s.notFound}>
                  <Text style={s.nfEmoji}>😅</Text>
                  <Text style={s.nfTitle}>Không tìm thấy bài này</Text>
                  <Text style={s.nfSub}>Thử hát đoạn khác hoặc bài khác</Text>
                  <TouchableOpacity style={s.btnPrimary} onPress={handleReset}>
                    <Text style={s.btnPrimaryTxt}>🎤 Thử lại</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          )}

        </ScrollView>
      </KeyboardAvoidingView>

      {toastVis && (
        <View style={s.toast}>
          <Text style={s.toastTxt}>{toastMsg}</Text>
        </View>
      )}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe:                  { flex: 1, backgroundColor: C.bg },
  scroll:                { flex: 1 },
  content:               { padding: 20, paddingBottom: 60 },
  statusBar:             { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 15 },
  statusDot:             { width: 7, height: 7, borderRadius: 4 },
  statusTxt:             { fontSize: 10, color: C.muted, textTransform: 'uppercase' },
  localeSection:         { marginBottom: 20 },
  sectionLabel:          { color: C.muted, fontSize: 11, marginBottom: 8, marginLeft: 4 },
  localeRow:             { flexDirection: 'row', gap: 8 },
  localePill:            { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 15, backgroundColor: C.s1, borderWidth: 1, borderColor: C.border },
  localePillActive:      { backgroundColor: C.acc2, borderColor: C.neon },
  localeTxt:             { fontSize: 11, color: C.muted },
  localeTxtActive:       { color: '#fff', fontWeight: 'bold' },
  recordWrap:            { alignItems: 'center', marginVertical: 20, gap: 15 },
  recordHint:            { fontSize: 13, color: C.muted2, textAlign: 'center', fontWeight: '500' },
  timerTxt:              { fontSize: 28, color: C.neon, fontWeight: '600', letterSpacing: 2 },
  errorBar:              { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#450a0a', padding: 15, borderRadius: 12, marginBottom: 20 },
  errorTxt:              { color: '#fca5a5', flex: 1, fontSize: 12 },
  retryBtn:              { padding: 5 },
  retryTxt:              { color: '#fff', fontWeight: 'bold', textDecorationLine: 'underline' },
  transcriptCard:        { backgroundColor: C.s2, borderRadius: 16, padding: 18, marginBottom: 20, borderLeftWidth: 4, borderLeftColor: C.neon },
  transcriptCardLoading: { opacity: 0.6, borderLeftColor: C.muted },
  transcriptHeader:      { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  transcriptLabel:       { fontSize: 10, color: C.neon, fontWeight: 'bold', letterSpacing: 1 },
  transcriptText:        { fontSize: 18, color: C.white, fontWeight: '600', lineHeight: 26, fontStyle: 'italic' },
  loadingWrap:           { padding: 30, alignItems: 'center', gap: 15 },
  loadingTxt:            { color: C.muted2, fontSize: 13 },
  resultsSection:        { marginTop: 10 },
  resultsHeader:         { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 },
  resultsTitle:          { fontSize: 16, color: C.white, fontWeight: 'bold' },
  resultsCount:          { fontSize: 11, color: C.muted },
  resetBtn:              { alignItems: 'center', padding: 20 },
  resetTxt:              { color: C.muted, fontSize: 12, textDecorationLine: 'underline' },
  notFound:              { backgroundColor: C.s1, padding: 30, borderRadius: 20, alignItems: 'center', gap: 12 },
  nfEmoji:               { fontSize: 40 },
  nfTitle:               { color: C.white, fontSize: 18, fontWeight: 'bold', textAlign: 'center' },
  nfSub:                 { color: C.muted, fontSize: 12, textAlign: 'center' },
  btnPrimary:            { backgroundColor: C.acc2, paddingHorizontal: 25, paddingVertical: 12, borderRadius: 25, marginTop: 4 },
  btnPrimaryTxt:         { color: '#fff', fontWeight: 'bold' },
  actionBar:             { flexDirection: 'row', alignItems: 'center', backgroundColor: C.s1, borderRadius: 12, borderWidth: 1, borderColor: C.border, marginBottom: 16, overflow: 'hidden' },
  actionBtn:             { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingVertical: 11 },
  actionTxt:             { fontSize: 12, color: C.neon, fontWeight: '600' },
  actionDivider:         { width: 1, height: 20, backgroundColor: C.border },
  toast:                 { position: 'absolute', bottom: 50, alignSelf: 'center', backgroundColor: '#333', padding: 12, borderRadius: 20, borderWidth: 1, borderColor: C.neon },
  toastTxt:              { color: C.neon, fontSize: 12 },
});