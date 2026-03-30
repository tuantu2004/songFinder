import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarStyle: {
          backgroundColor: '#0d0d22',
          borderTopColor:  '#1e1e3a',
          borderTopWidth:  1,
          height: 60,
          paddingBottom: 8,
        },
        tabBarActiveTintColor:   '#a78bfa',
        tabBarInactiveTintColor: '#475569',
        tabBarLabelStyle: { fontFamily: 'SpaceMono_400Regular', fontSize: 10 },
        headerStyle:      { backgroundColor: '#07071a' },
        headerTintColor:  '#c4b5fd',
        headerTitleStyle: { fontFamily: 'Outfit_700Bold', fontSize: 18 },
        headerShadowVisible: false,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Tìm kiếm',
          headerTitle: '🎵 Song Finder',
          tabBarIcon: ({ color, size }) => <Ionicons name="mic" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: 'Lịch sử',
          headerTitle: 'Lịch sử tìm kiếm',
          tabBarIcon: ({ color, size }) => <Ionicons name="time" size={size} color={color} />,
        }}
      />
    </Tabs>
  );
}
