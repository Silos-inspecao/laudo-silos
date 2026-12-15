import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Alert, FlatList, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps, type ViewStyle } from 'react-native';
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
  fundo: { flex: 1, backgroundColor: 'rgba(0,0,0,.4)', justifyContent: 'flex-end' },
  folha: { backgroundColor: '#fff', borderTopLeftRadius: 18, borderTopRightRadius: 18, padding: 16, maxHeight: '75%' },
  opc: { paddingVertical: 13, paddingHorizontal: 10, borderRadius: 10 },
  kpi: { flexGrow: 1, flexBasis: '30%', minWidth: 100, backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: cor.line, padding: 10, gap: 2 },
  rodape: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingTop: 10, backgroundColor: cor.card, borderTopWidth: 1, borderColor: cor.line },
});

/** Lista de opções (como o <select> do site): mostra o valor e abre uma lista para escolher. */
export function Seletor({ rotulo, valor, opcoes, onChange, busca, disabled, compacto }: { rotulo?: string; valor: string; opcoes: [string, string][]; onChange: (v: string) => void; busca?: boolean; disabled?: boolean; compacto?: boolean }) {
  const [aberto, setAberto] = useState(false), [q, setQ] = useState('');
  const atual = opcoes.find(o => o[0] === valor);
  const l = q.trim() ? opcoes.filter(o => o[1].toLowerCase().includes(q.trim().toLowerCase())) : opcoes;
  return (
    <View style={{ gap: 4, flexGrow: compacto ? 1 : undefined, flexBasis: compacto ? '45%' : undefined }}>
      {rotulo ? <Text style={s.rot}>{rotulo}</Text> : null}
      <Pressable disabled={disabled} onPress={() => { setQ(''); setAberto(true); }} style={[s.inp, { flexDirection: 'row', alignItems: 'center', paddingVertical: compacto ? 8 : 11 }, disabled && { backgroundColor: '#f1f3f0' }]}>
        <Text style={{ flex: 1, fontSize: compacto ? 14 : 16, color: disabled ? cor.mute : cor.txt }} numberOfLines={1}>{atual ? atual[1] : valor || 'Selecione'}</Text>
        <Text style={{ color: cor.mute }}>▾</Text>
      </Pressable>
      <Modal visible={aberto} transparent animationType="fade" onRequestClose={() => setAberto(false)}>
        <Pressable style={s.fundo} onPress={() => setAberto(false)}>
          <Pressable style={s.folha} onPress={() => {}}>
            {rotulo ? <Text style={[T.h2, { marginBottom: 6 }]}>{rotulo}</Text> : null}
            {busca || opcoes.length > 12 ? <TextInput value={q} onChangeText={setQ} placeholder="Buscar" placeholderTextColor="#8a968f" style={[s.inp, { marginBottom: 6 }]} /> : null}
            <FlatList data={l} keyExtractor={o => o[0] || '-'} keyboardShouldPersistTaps="handled" renderItem={({ item: o }) => (
              <Pressable onPress={() => { setAberto(false); onChange(o[0]); }} style={({ pressed }) => [s.opc, o[0] === valor && { backgroundColor: '#e3f1ea' }, pressed && { opacity: 0.6 }]}>
                <Text style={{ fontSize: 16, color: o[0] === valor ? cor.brand : cor.txt, fontWeight: o[0] === valor ? '700' : '400' }}>{o[1]}</Text>
              </Pressable>
            )} />
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

/** Janela de confirmação simples. */
export const confirmar = (titulo: string, msg: string, ok: string, perigo?: boolean) => new Promise<boolean>(res => {
  Alert.alert(titulo, msg, [{ text: 'Cancelar', style: 'cancel', onPress: () => res(false) }, { text: ok, style: perigo ? 'destructive' : 'default', onPress: () => res(true) }], { cancelable: true, onDismiss: () => res(false) });
});

/** Indicador (número grande com título), como os quadros do topo do site. */
export function Kpi({ t, n, c, sub }: { t: string; n: string | number; c?: string; sub?: string }) {
  return (
    <View style={s.kpi}>
      <Text style={{ fontSize: 12, color: cor.mute, fontWeight: '600' }}>{t}</Text>
      <Text style={{ fontSize: 24, fontWeight: '800', color: c || cor.txt }}>{n}</Text>
      {sub ? <Text style={{ fontSize: 11, color: cor.mute }}>{sub}</Text> : null}
    </View>
  );
}
