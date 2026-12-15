import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MODO_TESTE } from '../lib/config';
import { useApp } from '../lib/store';

export const cor = { bg: '#eef0ec', card: '#ffffff', mute: '#5b6a61', line: '#d8ddd8', brand: '#166c47', c1: '#b71c1c', ok: '#1b7a43', txt: '#18201c' };

export function Tela({ children, rodape }: { children: ReactNode; rodape?: ReactNode }) {
  const ins = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: cor.bg }}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 16 + (rodape ? 0 : ins.bottom) }} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
      {rodape ? <View style={[s.rodape, { paddingBottom: 10 + ins.bottom }]}>{rodape}</View> : null}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[s.card, style]}>{children}</View>;
}

export function Botao({ t, onPress, tipo = 'normal', disabled, carregando, style }: { t: string; onPress: () => void; tipo?: 'pri' | 'normal' | 'perigo'; disabled?: boolean; carregando?: boolean; style?: ViewStyle }) {
  const pri = tipo === 'pri';
  return (
    <Pressable onPress={onPress} disabled={disabled || carregando} style={({ pressed }) => [s.btn, pri && s.btnPri, tipo === 'perigo' && { borderColor: cor.c1 }, (disabled || pressed) && { opacity: disabled ? 0.45 : 0.75 }, style]}>
      {carregando ? <ActivityIndicator color={pri ? '#fff' : cor.brand} /> : <Text style={[s.btnT, pri && { color: '#fff' }, tipo === 'perigo' && { color: cor.c1 }]}>{t}</Text>}
    </Pressable>
  );
}

export function Campo({ rotulo, ...p }: TextInputProps & { rotulo: string }) {
  return (
    <View style={{ gap: 4 }}>
      <Text style={s.rot}>{rotulo}</Text>
      <TextInput placeholderTextColor="#8a968f" {...p} style={[s.inp, p.multiline && { minHeight: 90, textAlignVertical: 'top' }, p.editable === false && { backgroundColor: '#f1f3f0', color: cor.mute }]} />
    </View>
  );
}

export function Pill({ t, c }: { t: string; c: string }) {
  return <View style={[s.pill, { borderColor: c }]}><Text style={{ color: c, fontWeight: '700', fontSize: 12 }}>{t}</Text></View>;
}

export const T = {
  h1: { fontSize: 22, fontWeight: '800', color: cor.txt } as const,
  h2: { fontSize: 18, fontWeight: '700', color: cor.txt } as const,
  b: { fontSize: 16, fontWeight: '700', color: cor.txt } as const,
  p: { fontSize: 15, color: cor.txt } as const,
  mute: { fontSize: 13, color: cor.mute } as const,
};

/** Faixa que diz onde os dados estão: no celular, enviando ou na nuvem. */
export function Status() {
  const online = useApp(e => e.online), enviando = useApp(e => e.enviando), sinc = useApp(e => e.sincronizando);
  const t = MODO_TESTE ? 'Teste: salvo só neste aparelho' : enviando ? (online ? 'Enviando…' : 'Sem sinal: salvo no aparelho') : sinc ? 'Atualizando…' : 'Salvo na nuvem';
  const c = MODO_TESTE ? '#7a5b00' : enviando && !online ? cor.c1 : cor.mute;
  return <Text style={{ fontSize: 12, color: c, textAlign: 'center' }}>{t}</Text>;
}

export function Barra({ v }: { v: number }) {
  return <View style={s.prog}><View style={{ width: `${Math.round(100 * v)}%`, backgroundColor: cor.brand, height: '100%', borderRadius: 4 }} /></View>;
}

const s = StyleSheet.create({
  card: { backgroundColor: cor.card, borderRadius: 14, padding: 14, gap: 10, borderWidth: 1, borderColor: cor.line },
  btn: { minHeight: 48, paddingHorizontal: 16, borderRadius: 12, borderWidth: 1, borderColor: cor.line, backgroundColor: cor.card, alignItems: 'center', justifyContent: 'center' },
  btnPri: { backgroundColor: cor.brand, borderColor: cor.brand },
  btnT: { fontSize: 16, fontWeight: '700', color: cor.brand },
  rot: { fontSize: 13, fontWeight: '600', color: cor.mute },
  inp: { borderWidth: 1, borderColor: cor.line, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, backgroundColor: '#fff', color: cor.txt },
  pill: { borderWidth: 1.5, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2, alignSelf: 'flex-start' },
  prog: { height: 8, backgroundColor: '#e1e6e2', borderRadius: 4, overflow: 'hidden' },
  rodape: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingTop: 10, backgroundColor: cor.card, borderTopWidth: 1, borderColor: cor.line },
});
