import React, { useEffect, useState } from 'react';
import { Stack } from 'expo-router';
import { View, Text, StyleSheet, StatusBar, Platform, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ThemeProvider, useTheme } from '../context/ThemeContext';

// En la web, la app se muestra como una columna centrada para que no se estire en el computador.
function WebFrame({ children }: { children: React.ReactNode }) {
  const { colors, isDark } = useTheme();
  const { width } = useWindowDimensions();
  if (Platform.OS !== 'web') return <>{children}</>;

  const ancho = width > 600;
  return (
    <View style={{ flex: 1, alignItems: 'center', backgroundColor: isDark ? '#060A14' : '#E2E8F0' }}>
      <View
        style={{
          flex: 1,
          width: '100%',
          maxWidth: 560,
          backgroundColor: colors.background,
          ...(ancho ? { borderLeftWidth: 1, borderRightWidth: 1, borderColor: colors.cardBorder } : {}),
        }}
      >
        {children}
      </View>
    </View>
  );
}

export default function RootLayout() {
  const [appReady, setAppReady] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setAppReady(true);
    }, 1500);

    return () => clearTimeout(timer);
  }, []);

  if (!appReady) {
    return (
      <View style={styles.splashContainer}>
        <StatusBar barStyle="light-content" backgroundColor="#0B1120" />
        <View style={styles.logoBox}>
          <Ionicons name="add" size={48} color="#10B981" />
        </View>
        <Text style={styles.title}>TurnoYa</Text>
        <Text style={styles.subtitle}>Farmacias, Urgencias, Veterinarias y Bencina</Text>
      </View>
    );
  }

  return (
    <ThemeProvider>
      <WebFrame>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        </Stack>
      </WebFrame>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  splashContainer: {
    flex: 1,
    backgroundColor: '#0B1120',
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoBox: {
    width: 80,
    height: 80,
    borderRadius: 24,
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#10B981',
    marginBottom: 16,
  },
  title: {
    fontSize: 32,
    fontWeight: '900',
    color: '#F8FAFC',
    letterSpacing: 0.5,
  },
  subtitle: {
    fontSize: 14,
    color: '#94A3B8',
    marginTop: 6,
    fontWeight: '500',
  },
});
