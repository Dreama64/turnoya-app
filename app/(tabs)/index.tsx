import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Linking,
  Platform,
  StatusBar,
  SafeAreaView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTheme } from '../../context/ThemeContext';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

interface Servicio {
  ruta: string;
  titulo: string;
  descripcion: string;
  icono: IconName;
  color: string;
  etiqueta: string;
}

const SOS: { numero: string; nombre: string; icono: IconName; color: string }[] = [
  { numero: '131', nombre: 'SAMU', icono: 'medkit', color: '#EF4444' },
  { numero: '132', nombre: 'Bomberos', icono: 'flame', color: '#EA580C' },
  { numero: '133', nombre: 'Carabineros', icono: 'shield-checkmark', color: '#059669' },
  { numero: '134', nombre: 'PDI', icono: 'search', color: '#2563EB' },
];

export default function HomeScreen() {
  const router = useRouter();
  const { colors, region, setRegion, isDark } = useTheme();

  const servicios: Servicio[] = [
    {
      ruta: '/(tabs)/farmacias',
      titulo: 'Farmacias de turno',
      descripcion: region === '8' ? 'Abiertas hoy en O’Higgins' : 'Abiertas hoy en la RM',
      icono: 'medical',
      color: '#10B981',
      etiqueta: 'MINSAL',
    },
    {
      ruta: '/(tabs)/urgencias',
      titulo: 'Urgencias',
      descripcion: 'Hospitales, SAR y SAPU',
      icono: 'pulse',
      color: '#EF4444',
      etiqueta: '24/7',
    },
    {
      ruta: '/(tabs)/veterinarias',
      titulo: 'Veterinarias',
      descripcion: 'Urgencias para mascotas',
      icono: 'paw',
      color: '#8B5CF6',
      etiqueta: '24/7',
    },
    {
      ruta: '/(tabs)/bencina',
      titulo: 'Bencina',
      descripcion: 'Precios por estación',
      icono: 'car',
      color: '#F59E0B',
      etiqueta: 'CNE',
    },
  ];

  const llamar = (numero: string) => Linking.openURL(`tel:${numero}`);

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <StatusBar barStyle={colors.statusBarStyle} backgroundColor={colors.background} translucent={false} />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Encabezado */}
        <View style={styles.header}>
          <Text style={[styles.appTitle, { color: colors.text }]}>
            Turno<Text style={{ color: colors.primary }}>Ya</Text>
          </Text>
          <Text style={[styles.appSubtitle, { color: colors.subtext }]}>
            Lo esencial cerca tuyo, a cualquier hora
          </Text>
        </View>

        {/* Selector de región */}
        <View style={[styles.regionContainer, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
          {(['8', '7'] as const).map((r) => {
            const activo = region === r;
            return (
              <TouchableOpacity
                key={r}
                style={[styles.regionOption, activo && { backgroundColor: colors.primary }]}
                onPress={() => setRegion(r)}
                activeOpacity={0.8}
              >
                <Ionicons
                  name={activo ? 'location' : 'location-outline'}
                  size={14}
                  color={activo ? '#FFFFFF' : colors.subtext}
                />
                <Text style={[styles.regionOptionText, { color: activo ? '#FFFFFF' : colors.subtext }]}>
                  {r === '8' ? "O'Higgins" : 'Metropolitana'}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Emergencias */}
        <Text style={[styles.sectionTitle, { color: colors.subtext }]}>Emergencias</Text>
        <View style={styles.sosRow}>
          {SOS.map((s) => (
            <TouchableOpacity
              key={s.numero}
              style={[styles.sosButton, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}
              onPress={() => llamar(s.numero)}
              activeOpacity={0.8}
            >
              <View style={[styles.sosIcon, { backgroundColor: s.color }]}>
                <Ionicons name={s.icono} size={16} color="#FFFFFF" />
              </View>
              <Text style={[styles.sosNumber, { color: colors.text }]}>{s.numero}</Text>
              <Text style={[styles.sosName, { color: colors.subtext }]} numberOfLines={1}>
                {s.nombre}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Servicios */}
        <Text style={[styles.sectionTitle, { color: colors.subtext }]}>Servicios</Text>
        <View style={styles.grid}>
          {servicios.map((s) => (
            <TouchableOpacity
              key={s.ruta}
              style={[styles.tile, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}
              onPress={() => router.push(s.ruta as any)}
              activeOpacity={0.85}
            >
              <View style={styles.tileTop}>
                <View style={[styles.tileIcon, { backgroundColor: `${s.color}${isDark ? '33' : '22'}` }]}>
                  <Ionicons name={s.icono} size={22} color={s.color} />
                </View>
                <Text style={[styles.tileTag, { color: s.color }]}>{s.etiqueta}</Text>
              </View>
              <Text style={[styles.tileTitle, { color: colors.text }]}>{s.titulo}</Text>
              <Text style={[styles.tileDescription, { color: colors.subtext }]}>{s.descripcion}</Text>
              <View style={styles.tileFooter}>
                <Text style={[styles.tileAction, { color: s.color }]}>Ver</Text>
                <Ionicons name="arrow-forward" size={14} color={s.color} />
              </View>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={[styles.footer, { color: colors.subtext }]}>
          Datos oficiales de MINSAL y la Comisión Nacional de Energía.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'android' ? 28 : 14,
    paddingBottom: 30,
  },
  header: { marginBottom: 16, gap: 2 },
  appTitle: { fontSize: 32, fontWeight: '900', letterSpacing: 0.3 },
  appSubtitle: { fontSize: 14 },
  regionContainer: {
    flexDirection: 'row',
    borderRadius: 14,
    padding: 4,
    borderWidth: 1,
    marginBottom: 24,
  },
  regionOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 10,
  },
  regionOptionText: { fontSize: 13, fontWeight: '700' },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 10,
  },
  sosRow: { flexDirection: 'row', gap: 8, marginBottom: 24 },
  sosButton: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    gap: 4,
  },
  sosIcon: { width: 32, height: 32, borderRadius: 16, justifyContent: 'center', alignItems: 'center', marginBottom: 2 },
  sosNumber: { fontSize: 16, fontWeight: '900' },
  sosName: { fontSize: 10, fontWeight: '600' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 },
  tile: { width: '48.5%', borderRadius: 18, borderWidth: 1, padding: 14 },
  tileTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 },
  tileIcon: { width: 44, height: 44, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  tileTag: { fontSize: 10, fontWeight: '900', letterSpacing: 0.5 },
  tileTitle: { fontSize: 15, fontWeight: '800', marginBottom: 3 },
  tileDescription: { fontSize: 12, lineHeight: 16, minHeight: 32, marginBottom: 10 },
  tileFooter: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  tileAction: { fontSize: 12, fontWeight: '800' },
  footer: { fontSize: 11, textAlign: 'center', marginTop: 24 },
});
