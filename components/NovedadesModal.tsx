import React, { useEffect, useState } from 'react';
import { Modal, View, Text, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme } from '../context/ThemeContext';
import { NOVEDADES, NOVEDADES_VERSION } from '../constants/novedades';

const STORAGE_KEY = '@turnoya_novedades_vistas';

export function NovedadesModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { colors } = useTheme();

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={[styles.box, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
          <View style={[styles.badge, { backgroundColor: 'rgba(16, 185, 129, 0.15)' }]}>
            <Ionicons name="sparkles" size={14} color={colors.primary} />
            <Text style={[styles.badgeText, { color: colors.primary }]}>VERSIÓN {NOVEDADES_VERSION}</Text>
          </View>
          <Text style={[styles.title, { color: colors.text }]}>¿Qué hay de nuevo?</Text>

          <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
            {NOVEDADES.map((n) => (
              <View key={n.titulo} style={styles.item}>
                <View style={[styles.icon, { backgroundColor: `${n.color}26` }]}>
                  <Ionicons name={n.icono as any} size={18} color={n.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.itemTitle, { color: colors.text }]}>{n.titulo}</Text>
                  <Text style={[styles.itemText, { color: colors.subtext }]}>{n.detalle}</Text>
                </View>
              </View>
            ))}
          </ScrollView>

          <TouchableOpacity
            style={[styles.button, { backgroundColor: colors.primary }]}
            onPress={onClose}
            activeOpacity={0.85}
          >
            <Text style={styles.buttonText}>¡Entendido!</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

// Muestra las novedades automáticamente una sola vez por versión.
export function NovedadesAutomaticas() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((vista) => {
        if (vista !== NOVEDADES_VERSION) setVisible(true);
      })
      .catch(() => {});
  }, []);

  const cerrar = () => {
    setVisible(false);
    AsyncStorage.setItem(STORAGE_KEY, NOVEDADES_VERSION).catch(() => {});
  };

  return <NovedadesModal visible={visible} onClose={cerrar} />;
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    padding: 24,
  },
  box: { borderRadius: 22, borderWidth: 1, padding: 22, maxHeight: '85%' },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    marginBottom: 10,
  },
  badgeText: { fontSize: 11, fontWeight: '900', letterSpacing: 0.5 },
  title: { fontSize: 22, fontWeight: '900', marginBottom: 16 },
  list: { flexGrow: 0 },
  item: { flexDirection: 'row', gap: 12, marginBottom: 16 },
  icon: { width: 38, height: 38, borderRadius: 11, justifyContent: 'center', alignItems: 'center' },
  itemTitle: { fontSize: 15, fontWeight: '800', marginBottom: 2 },
  itemText: { fontSize: 13, lineHeight: 18 },
  button: { marginTop: 6, paddingVertical: 13, borderRadius: 12, alignItems: 'center' },
  buttonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
});
