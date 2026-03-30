import React, { useState, useRef, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import { Audio } from 'expo-av';
import { C } from './Colors';

export function AudioPlayer({ url }) {
  const soundRef = useRef(null);
  const [playing,  setPlaying]  = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(30);
  const [position, setPosition] = useState(0);

  const fmt = s => `${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`;

  useEffect(() => () => { soundRef.current?.unloadAsync(); }, []);

  const toggle = async () => {
    try {
      if (playing) {
        await soundRef.current?.pauseAsync();
        setPlaying(false);
        return;
      }

      if (!soundRef.current) {
        await Audio.setAudioModeAsync({ playsInSilentModeIOS: true });
        const { sound } = await Audio.Sound.createAsync(
          { uri: url },
          { shouldPlay: true },
          (status) => {
            if (status.isLoaded) {
              const pos = status.positionMillis / 1000;
              const dur = (status.durationMillis || 30000) / 1000;
              setPosition(pos);
              setDuration(dur);
              setProgress(pos / dur);
              if (status.didJustFinish) {
                setPlaying(false);
                setProgress(0);
                setPosition(0);
              }
            }
          }
        );
        soundRef.current = sound;
      } else {
        await soundRef.current.playAsync();
      }
      setPlaying(true);
    } catch (e) {
      console.warn('Audio error:', e);
    }
  };

  return (
    <View style={s.row}>
      <TouchableOpacity style={s.playBtn} onPress={toggle}>
        <Text style={s.playIcon}>{playing ? '⏸' : '▶️'}</Text>
      </TouchableOpacity>

      <View style={s.info}>
        <Text style={s.lbl}>Nghe thử · 30 giây</Text>
        <View style={s.track}>
          <View style={[s.fill, { width: `${progress * 100}%` }]} />
        </View>
      </View>

      <Text style={s.time}>{fmt(position)} / {fmt(duration)}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  row:     { flexDirection:'row', alignItems:'center', gap:12, paddingHorizontal:20, paddingVertical:14 },
  playBtn: {
    width:42, height:42, borderRadius:21,
    backgroundColor: C.green,
    alignItems:'center', justifyContent:'center',
    ...Platform.select({
      ios:     { shadowColor: C.green2, shadowOffset:{width:0,height:0}, shadowOpacity:.5, shadowRadius:10 },
      android: { elevation:6 },
      web:     { boxShadow:`0 0 14px ${C.green2}80` },
    }),
  },
  playIcon: { fontSize:16 },
  info: { flex:1 },
  lbl:  { fontFamily:'SpaceMono_400Regular', fontSize:9, color:C.muted, textTransform:'uppercase', letterSpacing:1, marginBottom:6 },
  track: { height:4, backgroundColor:C.s4, borderRadius:2, overflow:'hidden' },
  fill:  { height:'100%', backgroundColor:C.green2, borderRadius:2 },
  time:  { fontFamily:'SpaceMono_400Regular', fontSize:10, color:C.muted, minWidth:70, textAlign:'right' },
});
