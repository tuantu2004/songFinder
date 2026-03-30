import { useState, useRef, useCallback, useEffect } from "react";
import { Audio } from "expo-av";
import { Platform } from "react-native";

export const LOCALES = [
  { label: "🇻🇳 Tiếng Việt", value: "vi-VN", short: "VI" },
  { label: "🇺🇸 English",    value: "en-US", short: "EN" },
  { label: "🇰🇷 한국어",      value: "ko-KR", short: "KO" },
  { label: "🇯🇵 日本語",      value: "ja-JP", short: "JP" },
  { label: "🇨🇳 中文",        value: "zh-CN", short: "ZH" },
];

const MIN_RECORD_MS = 3000;
const IS_WEB        = Platform.OS === "web";
const BASE_URL      = IS_WEB ? "http://localhost:3000" : "http://192.168.1.6:3000";

// ── Error codes ──────────────────────────────────────────────
// "NO_SPEECH"      — text rỗng sau STT
// "UNCLEAR_SPEECH" — text quá ngắn (< 2 từ)
// "NOT_RECOGNIZED" — lỗi mạng hoặc server

export function useAudioRecorder() {
  const [isRecording,  setIsRecording]  = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [transcript,   setTranscript]   = useState("");
  const [voiceError,   setVoiceError]   = useState(null); // ✅ error code
  const [error,        setError]        = useState(null); // lỗi hệ thống
  const [recordingMs,  setRecordingMs]  = useState(0);
  const [locale,       setLocale]       = useState("vi-VN");

  const recordingRef = useRef(null);
  const progressRef  = useRef(null);

  const startRecording = useCallback(async () => {
    setError(null);
    setVoiceError(null);
    setTranscript("");
    setRecordingMs(0);

    try {
      const { granted } = await Audio.requestPermissionsAsync();
      if (!granted) {
        setError("Vui lòng cấp quyền Microphone.");
        return;
      }

      await Audio.setAudioModeAsync({
        allowsRecordingIOS:   true,
        playsInSilentModeIOS: true,
      });

      const { recording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );
      recordingRef.current = recording;
      setIsRecording(true);

      progressRef.current = setInterval(
        () => setRecordingMs(ms => ms + 100),
        100
      );
    } catch (e) {
      setError("Không thể bắt đầu ghi âm: " + e.message);
    }
  }, []);

  const stopRecording = useCallback(async () => {
    const rec = recordingRef.current;
    if (!rec) return;

    clearInterval(progressRef.current);
    recordingRef.current = null;

    setIsRecording(false);
    setIsProcessing(true);
    setVoiceError(null);

    try {
      await rec.stopAndUnloadAsync();
      const uri = rec.getURI();
      if (!uri) throw new Error("NOT_RECOGNIZED");

      // ── Build FormData ───────────────────────────────────
      const form = new FormData();
      if (IS_WEB) {
        const blob = await fetch(uri).then(r => r.blob());
        form.append("audio", new File([blob], "recording.webm", { type: "audio/webm" }));
      } else {
        form.append("audio", {
          uri:  Platform.OS === "android" ? uri : uri.replace("file://", ""),
          type: "audio/m4a",
          name: "recording.m4a",
        });
      }
      form.append("locale", locale);

      // ── Gọi STT ─────────────────────────────────────────
      const res  = await fetch(`${BASE_URL}/stt`, { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "NOT_RECOGNIZED");

      const text = (data.text || "").trim();

      // ── Phân tích kết quả → error code ──────────────────
      if (!text || text.length === 0) {
        setVoiceError("NO_SPEECH");
        setTranscript("");
        return;
      }

      if (text.split(/\s+/).length < 2) {
        setVoiceError("UNCLEAR_SPEECH");
        setTranscript(text);
        return;
      }

      // ✅ OK
      setTranscript(text);
      setVoiceError(null);

    } catch (e) {
      const code = ["NO_SPEECH", "UNCLEAR_SPEECH", "NOT_RECOGNIZED"].includes(e.message)
        ? e.message
        : "NOT_RECOGNIZED";
      setVoiceError(code);
      setTranscript("");
    } finally {
      setIsProcessing(false);
    }
  }, [locale]);

  const reset = useCallback(() => {
    clearInterval(progressRef.current);
    recordingRef.current = null;
    setIsRecording(false);
    setIsProcessing(false);
    setTranscript("");
    setVoiceError(null);
    setError(null);
    setRecordingMs(0);
  }, []);

  useEffect(() => () => {
    clearInterval(progressRef.current);
  }, []);

  return {
    isRecording, isProcessing,
    transcript, voiceError, error,
    recordingMs, minRecordMs: MIN_RECORD_MS,
    locale, setLocale,
    startRecording, stopRecording, reset,
  };
}