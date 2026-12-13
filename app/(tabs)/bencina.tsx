import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Linking,
  Platform,
  StatusBar,
  SafeAreaView,
  RefreshControl,
  TextInput,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { useTheme } from '../../context/ThemeContext';
import { calculateDistanceKm, formatDistance } from '../../utils/distance';
import {
  COMBUSTIBLES,
  Estacion,
  TipoCombustible,
  getBencinerasRegion,
  precioDe,
} from '../../services/bencina';

// El selector de región es el mismo de toda la app ('8' = O'Higgins, '7' = Metropolitana).
const REGIONES = {
  '8': { api: 'ohiggins', nombre: "Región de O'Higgins", corto: "O'Higgins" },
  '7': { api: 'rm', nombre: 'Región Metropolitana', corto: 'Metropolitana' },
} as const;

function sinTildes(v: string): string {
  return v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

type Orden = 'precio' | 'distancia';

function formatearPrecio(valor: number): string {
  return `$${Math.round(valor).toLocaleString('es-CL')}`;
}

function formatearFecha(fecha: string | null, hora: string | null): string | null {
  if (!fecha) return null;
  const partes = fecha.split('-');
  const fechaCorta = partes.length === 3 ? `${partes[2]}-${partes[1]}-${partes[0]}` : fecha;
  return hora ? `${fechaCorta} ${hora.slice(0, 5)}` : fechaCorta;
}

export default function BencinaScreen() {
  const { colors, region, setRegion } = useTheme();
  const [estaciones, setEstaciones] = useState<Estacion[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [desactualizado, setDesactualizado] = useState(false);
  const [combustible, setCombustible] = useState<TipoCombustible>('93');
  const [orden, setOrden] = useState<Orden>('precio');
  const [busqueda, setBusqueda] = useState('');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);

  const cargar = useCallback(
    async (esRefresh = false) => {
      esRefresh ? setRefreshing(true) : setLoading(true);
      setError(null);
      const resultado = await getBencinerasRegion(REGIONES[region].api);
      if (resultado.error) {
        setError(resultado.error);
      } else {
        setEstaciones(resultado.estaciones);
        setDesactualizado(resultado.desactualizado);
      }
      setLoading(false);
      setRefreshing(false);
    },
    [region]
  );

  useEffect(() => {
    cargar();
    setBusqueda('');
  }, [cargar]);

  const elegirOrden = async (nuevo: Orden) => {
    if (nuevo === 'precio' || coords) {
      setOrden(nuevo);
      return;
    }
    setGpsLoading(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permiso necesario', 'Concede permiso de ubicación para ver las bencineras más cercanas.');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      setOrden('distancia');
    } catch {
      Alert.alert('GPS no disponible', 'No pudimos determinar tu ubicación. Revisa que el GPS esté activo.');
    } finally {
      setGpsLoading(false);
    }
  };

  const lista = useMemo(() => {
    const texto = sinTildes(busqueda.trim());
    const filtradas = estaciones
      .filter((e) => precioDe(e, combustible) !== null)
      .filter(
        (e) =>
          texto === '' ||
          sinTildes(`${e.comuna ?? ''} ${e.direccion} ${e.marca}`).includes(texto)
      )
      .map((e) => (coords ? { ...e, distanciaKm: calculateDistanceKm(coords.lat, coords.lng, e.lat, e.lng) } : e));

    return filtradas.sort((a, b) => {
      if (orden === 'distancia') return (a.distanciaKm ?? 0) - (b.distanciaKm ?? 0);
      return precioDe(a, combustible)!.precio - precioDe(b, combustible)!.precio;
    });
  }, [estaciones, combustible, orden, busqueda, coords]);

  const precioMinimo = lista.length > 0 ? Math.min(...lista.map((e) => precioDe(e, combustible)!.precio)) : null;

  const abrirMapa = (lat: number, lng: number) => {
    const url =
      Platform.select({
        ios: `maps://app?daddr=${lat},${lng}`,
        android: `google.navigation:q=${lat},${lng}`,
      }) || `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
    Linking.openURL(url);
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <StatusBar barStyle={colors.statusBarStyle} backgroundColor={colors.background} translucent={false} />

      <View style={styles.header}>
        <Text style={[styles.brandTitle, { color: colors.text }]}>Bencina</Text>
        <Text style={[styles.brandSubtitle, { color: colors.subtext }]}>
          Precios oficiales informados a la CNE
        </Text>

        <View style={[styles.regionContainer, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
          {(['8', '7'] as const).map((r) => (
            <TouchableOpacity
              key={r}
              style={[styles.regionOption, region === r && { backgroundColor: colors.primary }]}
              onPress={() => setRegion(r)}
            >
              <Text style={[styles.regionOptionText, { color: region === r ? '#FFFFFF' : colors.subtext }]}>
                {REGIONES[r].nombre}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View style={[styles.searchContainer, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
        <Ionicons name="search-outline" size={18} color={colors.subtext} />
        <TextInput
          style={[styles.searchInput, { color: colors.text }]}
          placeholder="Buscar por comuna, calle o marca..."
          placeholderTextColor={colors.subtext}
          value={busqueda}
          onChangeText={setBusqueda}
        />
        {busqueda.length > 0 && (
          <TouchableOpacity onPress={() => setBusqueda('')}>
            <Ionicons name="close-circle" size={18} color={colors.subtext} />
          </TouchableOpacity>
        )}
      </View>

      {/* Selector de combustible */}
      <View style={styles.chipsRow}>
        {COMBUSTIBLES.map((c) => {
          const activo = c.id === combustible;
          return (
            <TouchableOpacity
              key={c.id}
              onPress={() => setCombustible(c.id)}
              style={[
                styles.chip,
                { backgroundColor: colors.card, borderColor: colors.cardBorder },
                activo && { backgroundColor: colors.primary, borderColor: colors.primary },
              ]}
              activeOpacity={0.8}
            >
              <Text style={[styles.chipText, { color: activo ? '#FFFFFF' : colors.text }]}>{c.nombre}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Orden */}
      <View style={styles.controlsRow}>
        {(['precio', 'distancia'] as Orden[]).map((o) => {
          const activo = o === orden;
          return (
            <TouchableOpacity
              key={o}
              onPress={() => elegirOrden(o)}
              disabled={gpsLoading}
              style={[
                styles.sortButton,
                { backgroundColor: colors.card, borderColor: colors.cardBorder },
                activo && { borderColor: colors.primary },
              ]}
              activeOpacity={0.8}
            >
              {o === 'distancia' && gpsLoading ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <Ionicons
                  name={o === 'precio' ? 'pricetag-outline' : 'navigate-outline'}
                  size={15}
                  color={activo ? colors.primary : colors.subtext}
                />
              )}
              <Text style={[styles.sortText, { color: activo ? colors.primary : colors.subtext }]}>
                {o === 'precio' ? 'Más barata' : 'Más cercana'}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {desactualizado && (
        <View style={styles.offlineBanner}>
          <Ionicons name="cloud-offline-outline" size={15} color="#D97706" />
          <Text style={styles.offlineBannerText}>
            La CNE no respondió: mostrando la última consulta guardada.
          </Text>
        </View>
      )}

      <View style={styles.statusRow}>
        <View style={[styles.pulseDot, { backgroundColor: colors.primary }]} />
        <Text style={[styles.statusLabel, { color: colors.subtext }]}>
          {loading
            ? 'Consultando precios...'
            : `${lista.length} estaciones en ${busqueda.trim() ? `"${busqueda.trim()}"` : REGIONES[region].nombre}`}
        </Text>
      </View>

      {error ? (
        <View style={styles.errorBox}>
          <Ionicons name="alert-circle-outline" size={48} color="#EF4444" />
          <Text style={[styles.errorTitle, { color: colors.text }]}>Precios no disponibles</Text>
          <Text style={[styles.errorSubtitle, { color: colors.subtext }]}>{error}</Text>
          <TouchableOpacity
            style={[styles.retryButton, { backgroundColor: colors.primary }]}
            onPress={() => cargar()}
            activeOpacity={0.8}
          >
            <Ionicons name="reload" size={16} color="#FFFFFF" />
            <Text style={styles.retryButtonText}>Reintentar</Text>
          </TouchableOpacity>
        </View>
      ) : loading ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[styles.loadingMessage, { color: colors.subtext }]}>Conectando con la CNE...</Text>
        </View>
      ) : (
        <FlatList
          data={lista}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => cargar(true)}
              colors={[colors.primary]}
              tintColor={colors.primary}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Ionicons name="car-outline" size={40} color={colors.subtext} />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>Sin resultados</Text>
              <Text style={[styles.emptySubtitle, { color: colors.subtext }]}>
                Ninguna estación de la búsqueda informa precio para este combustible.
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const p = precioDe(item, combustible)!;
            const esMasBarata = precioMinimo !== null && p.precio === precioMinimo;
            const fecha = formatearFecha(p.fecha, p.hora);
            const distancia = formatDistance(item.distanciaKm);
            const otros = COMBUSTIBLES.filter((c) => c.id !== combustible)
              .map((c) => ({ c, precio: precioDe(item, c.id) }))
              .filter((x) => x.precio !== null);

            return (
              <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
                <View style={styles.cardTop}>
                  <Text style={[styles.brandTag, { color: colors.primary }]}>{item.marca.toUpperCase()}</Text>
                  <View style={styles.topRightRow}>
                    {distancia && (
                      <View style={styles.distanceBadge}>
                        <Ionicons name="location" size={11} color="#0284C7" />
                        <Text style={styles.distanceText}>{distancia}</Text>
                      </View>
                    )}
                    {item.comuna && (
                      <Text style={[styles.communeTag, { color: colors.subtext }]}>{item.comuna}</Text>
                    )}
                  </View>
                </View>

                <Text style={[styles.addressLine, { color: colors.text }]}>
                  {item.direccion || item.nombre || 'Estación de servicio'}
                </Text>

                <View style={styles.priceRow}>
                  <Text style={[styles.priceBig, { color: colors.text }]}>{formatearPrecio(p.precio)}</Text>
                  <Text style={[styles.priceUnit, { color: colors.subtext }]}>
                    /L {p.autoservicio ? '· autoservicio' : ''}
                  </Text>
                  {esMasBarata && (
                    <View style={styles.cheapBadge}>
                      <Text style={styles.cheapText}>MÁS BARATA</Text>
                    </View>
                  )}
                </View>

                {otros.length > 0 && (
                  <Text style={[styles.otherPrices, { color: colors.subtext }]}>
                    {otros.map((x) => `${x.c.nombre}: ${formatearPrecio(x.precio!.precio)}`).join('  ·  ')}
                  </Text>
                )}

                {fecha && (
                  <Text style={[styles.updated, { color: colors.subtext }]}>Actualizado: {fecha}</Text>
                )}

                <TouchableOpacity
                  style={[styles.navButton, { backgroundColor: colors.primary }]}
                  onPress={() => abrirMapa(item.lat, item.lng)}
                  activeOpacity={0.8}
                >
                  <Ionicons name="navigate" size={15} color="#FFFFFF" />
                  <Text style={styles.navButtonText}>Cómo llegar</Text>
                </TouchableOpacity>
              </View>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  header: {
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'android' ? 28 : 14,
    paddingBottom: 14,
    gap: 2,
  },
  brandTitle: { fontSize: 24, fontWeight: '900', letterSpacing: 0.5 },
  brandSubtitle: { fontSize: 13, marginBottom: 10 },
  regionContainer: { flexDirection: 'row', borderRadius: 12, padding: 3, borderWidth: 1, alignSelf: 'flex-start' },
  regionOption: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 9 },
  regionOptionText: { fontSize: 12, fontWeight: '700' },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 20,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderWidth: 1,
    gap: 8,
    marginBottom: 10,
  },
  searchInput: { flex: 1, fontSize: 14, padding: 0 },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 20, marginBottom: 10 },
  chip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 10, borderWidth: 1 },
  chipText: { fontSize: 13, fontWeight: '700' },
  controlsRow: { flexDirection: 'row', marginHorizontal: 20, marginBottom: 10, gap: 8 },
  sortButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
  },
  sortText: { fontSize: 12, fontWeight: '700' },
  offlineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(217, 119, 6, 0.15)',
    marginHorizontal: 20,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(217, 119, 6, 0.3)',
  },
  offlineBannerText: { fontSize: 11, color: '#D97706', fontWeight: '600', flex: 1 },
  statusRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, marginBottom: 10, gap: 6 },
  pulseDot: { width: 6, height: 6, borderRadius: 3 },
  statusLabel: { fontSize: 12, fontWeight: '600' },
  listContent: { paddingHorizontal: 20, paddingBottom: 24, gap: 12 },
  card: { borderRadius: 16, padding: 16, borderWidth: 1 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  brandTag: { fontSize: 12, fontWeight: '900', letterSpacing: 0.5 },
  topRightRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  distanceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(2, 132, 199, 0.12)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    gap: 4,
  },
  distanceText: { fontSize: 11, fontWeight: '800', color: '#0284C7' },
  communeTag: { fontSize: 12, fontWeight: '700', flexShrink: 1 },
  addressLine: { fontSize: 14, fontWeight: '600', marginBottom: 8 },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 4, marginBottom: 4 },
  priceBig: { fontSize: 26, fontWeight: '900' },
  priceUnit: { fontSize: 12 },
  cheapBadge: {
    marginLeft: 'auto',
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  cheapText: { fontSize: 10, fontWeight: '800', color: '#10B981', letterSpacing: 0.3 },
  otherPrices: { fontSize: 12, marginBottom: 4 },
  updated: { fontSize: 11, marginBottom: 12 },
  navButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
  },
  navButtonText: { fontSize: 13, fontWeight: '700', color: '#FFFFFF' },
  loadingBox: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 },
  loadingMessage: { fontSize: 13 },
  errorBox: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 32, gap: 12 },
  errorTitle: { fontSize: 18, fontWeight: '800' },
  errorSubtitle: { fontSize: 13, textAlign: 'center', lineHeight: 18 },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
    marginTop: 6,
  },
  retryButtonText: { fontSize: 13, fontWeight: '700', color: '#FFFFFF' },
  emptyBox: { alignItems: 'center', justifyContent: 'center', paddingVertical: 50, gap: 8 },
  emptyTitle: { fontSize: 16, fontWeight: '700' },
  emptySubtitle: { fontSize: 13, textAlign: 'center', maxWidth: 240 },
});
