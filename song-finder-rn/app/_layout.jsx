import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts, SpaceMono_400Regular, SpaceMono_700Bold } from '@expo-google-fonts/space-mono';
import { Outfit_400Regular, Outfit_700Bold, Outfit_900Black } from '@expo-google-fonts/outfit';
import { View, ActivityIndicator } from 'react-native';

export default function RootLayout() {
  const [loaded] = useFonts({
    SpaceMono_400Regular,
    SpaceMono_700Bold,
    Outfit_400Regular,
    Outfit_700Bold,
    Outfit_900Black,
  });

  if (!loaded) {
    return (
      <View style={{ flex: 1, backgroundColor: '#07071a', justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator color="#7c3aed" size="large" />
      </View>
    );
  }

  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle:      { backgroundColor: '#07071a' },
          headerTintColor:  '#c4b5fd',
          headerTitleStyle: { fontFamily: 'Outfit_700Bold', fontSize: 18 },
          contentStyle:     { backgroundColor: '#07071a' },
          headerShadowVisible: false,
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="result" options={{ title: 'Kết quả tìm kiếm', presentation: 'card' }} />
      </Stack>
    </>
  );
}
