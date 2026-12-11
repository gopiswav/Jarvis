import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ChatScreen } from './src/screens/ChatScreen';

const JARVIS_ICON = require('./logo/jarvis_logo.jpeg');

export default function App() {
  const { width } = useWindowDimensions();
  const isDesktopWeb = Platform.OS === 'web' && width > 520;

  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.title = 'Jarvis';
      const resolved =
        typeof JARVIS_ICON === 'string'
          ? JARVIS_ICON
          : (JARVIS_ICON as { uri?: string })?.uri;
      if (resolved) {
        let link = document.querySelector("link[rel~='icon']") as HTMLLinkElement | null;
        if (!link) {
          link = document.createElement('link');
          link.rel = 'icon';
          document.head.appendChild(link);
        }
        link.href = resolved;
      }
    }
  }, []);

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      {isDesktopWeb ? (
        <View style={styles.webBackdrop}>
          <View style={styles.phoneFrame}>
            <ChatScreen />
          </View>
        </View>
      ) : (
        <ChatScreen />
      )}
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  webBackdrop: {
    flex: 1,
    backgroundColor: '#05080F',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
  },
  phoneFrame: {
    width: 412,
    height: '100%',
    maxHeight: 860,
    borderRadius: 28,
    borderWidth: 2,
    borderColor: '#1E293B',
    overflow: 'hidden',
    backgroundColor: '#0B0F17',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.6,
    shadowRadius: 28,
  },
});
