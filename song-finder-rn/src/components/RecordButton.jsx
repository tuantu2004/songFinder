import React, { useEffect, useRef } from 'react';
import { View, TouchableOpacity, Text, Animated, StyleSheet, Platform } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { C } from './Colors';

export function RecordButton({ isRecording, onPress, disabled }) {
  const ring1 = useRef(new Animated.Value(0)).current;
  const ring2 = useRef(new Animated.Value(0)).current;
  const ring3 = useRef(new Animated.Value(0)).current;
  const pulse  = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (isRecording) {
      const makeRipple = (anim, delay) =>
        Animated.loop(
          Animated.sequence([
            Animated.delay(delay),
            Animated.timing(anim, { toValue: 1, duration: 2000, useNativeDriver: true }),
            Animated.timing(anim, { toValue: 0, duration: 0,    useNativeDriver: true }),
          ])
        );

      const pulseAnim = Animated.loop(
        Animated.sequence([
          Animated.timing(pulse, { toValue: 1.06, duration: 600, useNativeDriver: true }),
          Animated.timing(pulse, { toValue: 1.00, duration: 600, useNativeDriver: true }),
        ])
      );

      const r1 = makeRipple(ring1, 0);
      const r2 = makeRipple(ring2, 600);
      const r3 = makeRipple(ring3, 1200);

      r1.start(); r2.start(); r3.start(); pulseAnim.start();

      return () => { r1.stop(); r2.stop(); r3.stop(); pulseAnim.stop(); };
    } else {
      [ring1, ring2, ring3].forEach(r => r.setValue(0));
      pulse.setValue(1);
    }
  }, [isRecording]);

  const ringStyle = (anim) => ({
    position: 'absolute',
    width:    OUTER,
    height:   OUTER,
    borderRadius: OUTER / 2,
    borderWidth: 1.5,
    borderColor: isRecording ? C.red2 : C.acc2,
    opacity: anim.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 0.7, 0] }),
    transform: [{ scale: anim.interpolate({ inputRange: [0, 1], outputRange: [0.75, 1.9] }) }],
  });

  return (
    <View style={s.container}>
      <Animated.View style={ringStyle(ring1)} />
      <Animated.View style={ringStyle(ring2)} />
      <Animated.View style={ringStyle(ring3)} />

      <Animated.View style={{ transform: [{ scale: pulse }] }}>
        <TouchableOpacity onPress={onPress} disabled={disabled} activeOpacity={0.85}>
          <LinearGradient
            colors={isRecording ? [C.red2, C.red] : [C.acc2, C.acc]}
            start={{ x: 0.2, y: 0 }} end={{ x: 0.8, y: 1 }}
            style={s.btn}
          >
            <Text style={s.icon}>{isRecording ? '⏹' : '🎤'}</Text>
            <Text style={s.label}>{isRecording ? 'DỪNG' : 'GHI ÂM'}</Text>
          </LinearGradient>
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}

const OUTER = 180;
const BTN   = 140;

const s = StyleSheet.create({
  container: { width: OUTER, height: OUTER, alignItems: 'center', justifyContent: 'center' },
  btn: {
    width: BTN, height: BTN, borderRadius: BTN / 2,
    alignItems: 'center', justifyContent: 'center', gap: 4,
    ...Platform.select({
      ios:     { shadowColor: '#7c3aed', shadowOffset: { width:0, height:0 }, shadowOpacity:.6, shadowRadius:20 },
      android: { elevation: 12 },
      web:     { boxShadow: '0 0 35px rgba(124,58,237,0.55)' },
    }),
  },
  icon:  { fontSize: 36, lineHeight: 44 },
  label: { fontFamily: 'SpaceMono_700Bold', fontSize: 9, color: '#fff', letterSpacing: 1.5 },
});
