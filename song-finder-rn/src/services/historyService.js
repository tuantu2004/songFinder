import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'songfinder_history_v3';

export async function saveHistory(item) {
  const list = await getHistory();
  if (list[0]?.transcript === item.transcript) return;
  list.unshift({ ...item, date: new Date().toISOString() });
  await AsyncStorage.setItem(KEY, JSON.stringify(list.slice(0, 50)));
}

export async function getHistory() {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

export async function deleteHistoryItem(index) {
  const list = await getHistory();
  list.splice(index, 1);
  await AsyncStorage.setItem(KEY, JSON.stringify(list));
}

export async function clearHistory() {
  await AsyncStorage.removeItem(KEY);
}
