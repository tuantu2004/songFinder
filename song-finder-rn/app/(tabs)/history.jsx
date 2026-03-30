import React, { useState, useCallback } from 'react';
import {
  View, Text, FlatList, Image, TouchableOpacity,
  StyleSheet, Alert, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { getHistory, deleteHistoryItem, clearHistory } from '../../src/services/historyService';
import { C } from '../../src/components/Colors';

export default function HistoryScreen() {
  const [history, setHistory] = useState([]);

  useFocusEffect(
    useCallback(() => {
      getHistory().then(setHistory);
    }, [])
  );

  const handleDelete = async (idx) => {
    await deleteHistoryItem(idx);
    setHistory(await getHistory());
  };

  const handleClearAll = () => {
    const doIt = async () => {
      await clearHistory();
      setHistory([]);
    };

    if (Platform.OS === 'web') {
      if (window.confirm('Xóa toàn bộ lịch sử tìm kiếm?')) doIt();
    } else {
      Alert.alert('Xóa lịch sử', 'Xóa toàn bộ lịch sử tìm kiếm?', [
        { text: 'Hủy', style: 'cancel' },
        { text: 'Xóa tất cả', style: 'destructive', onPress: doIt },
      ]);
    }
  };

  const fmt = (d) => {
    const dt = new Date(d);
    return `${dt.getDate()}/${dt.getMonth()+1} ${String(dt.getHours()).padStart(2,'0')}:${String(dt.getMinutes()).padStart(2,'0')}`;
  };

  const renderItem = ({ item, index }) => (
    <View style={s.item}>
      {item.result?.albumArt
        ? <Image source={{ uri: item.result.albumArt }} style={s.thumb} />
        : <View style={s.thumbPh}><Text style={{ fontSize:22 }}>🎵</Text></View>
      }
      <View style={s.itemInfo}>
        {item.result ? (
          <>
            <Text style={s.songName} numberOfLines={1}>{item.result.title}</Text>
            <Text style={s.artistName} numberOfLines={1}>{item.result.artist}</Text>
          </>
        ) : (
          <Text style={s.notFound}>— Không tìm thấy bài hát —</Text>
        )}
        <Text style={s.transcript} numberOfLines={1}>"{item.transcript}"</Text>
      </View>
      <View style={s.itemRight}>
        <Text style={s.date}>{fmt(item.date)}</Text>
        <TouchableOpacity onPress={() => handleDelete(index)} style={s.delBtn}>
          <Ionicons name="close" size={14} color={C.muted} />
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={s.safe} edges={['bottom']}>
      {/* Toolbar */}
      {history.length > 0 && (
        <View style={s.toolbar}>
          <Text style={s.count}>{history.length} lần tìm kiếm</Text>
          <TouchableOpacity style={s.clearBtn} onPress={handleClearAll}>
            <Ionicons name="trash-outline" size={14} color="#fca5a5" />
            <Text style={s.clearTxt}>Xóa tất cả</Text>
          </TouchableOpacity>
        </View>
      )}

      {history.length === 0 ? (
        <View style={s.empty}>
          <Text style={s.emptyIcon}>📭</Text>
          <Text style={s.emptyTitle}>Chưa có lịch sử</Text>
          <Text style={s.emptySub}>Kết quả tìm kiếm sẽ được lưu ở đây tự động.</Text>
        </View>
      ) : (
        <FlatList
          data={history}
          keyExtractor={(_, i) => String(i)}
          renderItem={renderItem}
          contentContainerStyle={s.list}
          showsVerticalScrollIndicator={false}
          ItemSeparatorComponent={() => <View style={s.sep} />}
        />
      )}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex:1, backgroundColor:C.bg },

  toolbar: {
    flexDirection:'row', alignItems:'center', justifyContent:'space-between',
    paddingHorizontal:20, paddingVertical:14,
    borderBottomWidth:1, borderBottomColor:C.border,
  },
  count:    { fontFamily:'SpaceMono_400Regular', fontSize:12, color:C.muted },
  clearBtn: { flexDirection:'row', alignItems:'center', gap:6, backgroundColor:'rgba(220,38,38,.1)', borderWidth:1, borderColor:'rgba(220,38,38,.2)', borderRadius:8, paddingHorizontal:12, paddingVertical:6 },
  clearTxt: { fontFamily:'SpaceMono_400Regular', fontSize:11, color:'#fca5a5' },

  list: { padding:16, paddingBottom:40 },
  sep:  { height:10 },

  item: {
    flexDirection:'row', alignItems:'center', gap:14,
    backgroundColor:C.s1, borderRadius:12, borderWidth:1, borderColor:C.border,
    padding:14,
  },
  thumb:   { width:52, height:52, borderRadius:8 },
  thumbPh: { width:52, height:52, borderRadius:8, backgroundColor:C.s3, alignItems:'center', justifyContent:'center' },
  itemInfo:{ flex:1, minWidth:0 },
  songName: { fontFamily:'Outfit_700Bold', fontSize:14, color:C.white, marginBottom:2 },
  artistName:{ fontFamily:'SpaceMono_400Regular', fontSize:11, color:C.neon, marginBottom:3 },
  notFound: { fontFamily:'SpaceMono_400Regular', fontSize:12, color:C.muted, fontStyle:'italic', marginBottom:3 },
  transcript:{ fontFamily:'SpaceMono_400Regular', fontSize:10, color:C.muted },
  itemRight: { alignItems:'flex-end', gap:8 },
  date:    { fontFamily:'SpaceMono_400Regular', fontSize:10, color:C.muted },
  delBtn:  { padding:4 },

  empty:      { flex:1, alignItems:'center', justifyContent:'center', gap:12 },
  emptyIcon:  { fontSize:52 },
  emptyTitle: { fontFamily:'Outfit_700Bold', fontSize:18, color:C.white },
  emptySub:   { fontFamily:'SpaceMono_400Regular', fontSize:12, color:C.muted, textAlign:'center', paddingHorizontal:40, lineHeight:20 },
});
