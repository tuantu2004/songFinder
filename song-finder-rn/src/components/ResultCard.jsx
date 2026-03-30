import React, { useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Image, ActivityIndicator } from 'react-native';
import { Audio } from 'expo-av';
import { Ionicons } from '@expo/vector-icons';
import { C } from './Colors';

export function ResultCard({ result, rank, isPlaying, onPlay, onStop }) {
  const soundRef  = useRef(null);
  const loadedRef = useRef(false);

  // Parent báo dừng → pause
  useEffect(() => {
    if (!isPlaying) {
      soundRef.current?.pauseAsync();
    }
  }, [isPlaying]);

  // Unmount → unload
  useEffect(() => {
    return () => { soundRef.current?.unloadAsync(); };
  }, []);

  const togglePlay = async () => {
    if (!result.previewUrl) return;

    if (isPlaying) {
      await soundRef.current?.pauseAsync();
      onStop();
      return;
    }

    onPlay(); // báo parent → dừng các card khác

    try {
      await Audio.setAudioModeAsync({ playsInSilentModeIOS: true });

      if (!loadedRef.current) {
        const { sound } = await Audio.Sound.createAsync(
          { uri: result.previewUrl },
          { shouldPlay: true }
        );
        soundRef.current  = sound;
        loadedRef.current = true;
        sound.setOnPlaybackStatusUpdate(status => {
          if (status.didJustFinish) onStop();
        });
      } else {
        await soundRef.current.replayAsync();
      }
    } catch (e) {
      console.error("Preview error:", e.message);
      onStop();
    }
  };

  const hasPreview = !!result.previewUrl;

  return (
    <View style={[s.card, rank === 0 && s.cardTop]}>
      <View style={s.row}>
        {result.albumArt
          ? <Image source={{ uri: result.albumArt }} style={s.cover} />
          : <View style={[s.cover, s.coverPlaceholder]}>
              <Ionicons name="musical-notes" size={20} color={C.muted} />
            </View>
        }
        <View style={s.info}>
          {rank === 0 && <Text style={s.badge}>KẾT QUẢ TỐT NHẤT</Text>}
          <Text style={s.title} numberOfLines={1}>{result.title}</Text>
          <Text style={s.artist} numberOfLines={1}>{result.artist}</Text>
        </View>
        <TouchableOpacity
          style={[s.playBtn, !hasPreview && s.playBtnDisabled]}
          onPress={togglePlay}
          disabled={!hasPreview}
        >
          <Ionicons
            name={isPlaying ? "pause" : "play"}
            size={20}
            color={hasPreview ? C.neon : C.muted}
          />
        </TouchableOpacity>
      </View>

      {isPlaying && (
        <View style={s.previewBar}>
          <View style={s.previewDot} />
          <Text style={s.previewTxt}>Đang phát preview 30s</Text>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: C.s1, borderRadius: 16, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: C.border },
  cardTop: { borderColor: C.neon, borderWidth: 1.5 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cover: { width: 52, height: 52, borderRadius: 8 },
  coverPlaceholder: { backgroundColor: C.s2, alignItems: 'center', justifyContent: 'center' },
  info: { flex: 1, gap: 3 },
  badge: { fontSize: 9, color: C.neon, fontWeight: 'bold', letterSpacing: 1, marginBottom: 2 },
  title: { fontSize: 15, color: C.white, fontWeight: '600' },
  artist: { fontSize: 12, color: C.muted },
  playBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.s2, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: C.neon },
  playBtnDisabled: { borderColor: C.border },
  previewBar: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10, paddingTop: 10, borderTopWidth: 0.5, borderTopColor: C.border },
  previewDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.neon },
  previewTxt: { fontSize: 11, color: C.muted },
});