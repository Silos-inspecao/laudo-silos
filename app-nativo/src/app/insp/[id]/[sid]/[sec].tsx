/* Um local do silo (Base, Externo, Teto…): situação, descrição e fotos de cada ponto. */
import { useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type ScrollViewInstance } from 'react-native';
import { Image } from 'expo-image';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { apagarFoto, fotoUri, pegarFotos } from '../../../../lib/fotos';
import { isAdm, ponto, semEvid, semSit, type FotoRef, type Ponto } from '../../../../lib/model';
import { ESTADOS, normEst, pontosDoSilo, type Item } from '../../../../lib/roteiro';
import { atualizar, useApp } from '../../../../lib/store';
import { Botao, Status, T, cor } from '../../../../ui/kit';

export default function Local() {
  const { id, sid, sec } = useLocalSearchParams<{ id: string; sid: string; sec: string }>();
  const nomeSec = decodeURIComponent(sec);
  const i = useApp(e => e.insps[id]), me = useApp(e => e.me);
  const s = i?.silos.find(x => x.id === sid);
  const [marcados, setMarcados] = useState<string[]>([]);
  const ins = useSafeAreaInsets();
  const scroll = useRef<ScrollViewInstance>(null);
  const posY = useRef<Record<string, number>>({});
  if (!i || !s) return <Text style={[T.p, { padding: 16 }]}>Silo não encontrado.</Text>;

  const ro = i.status === 'finalizada' && !isAdm(me);
  const todas = pontosDoSilo(s), k = todas.findIndex(x => x.sec === nomeSec), secao = todas[k], prox = todas[k + 1];
  if (!secao) return <Text style={[T.p, { padding: 16 }]}>Local não encontrado.</Text>;
  const upPonto = (pt: string, fn: (p: ReturnType<typeof ponto>) => void) => atualizar(id, x => { const y = x.silos.find(z => z.id === sid); if (y) fn(ponto(y, pt)); });

  const addFotos = async (pt: string, origem: 'cam' | 'gal') => {
    const refs = await pegarFotos(origem);
    if (refs.length) upPonto(pt, p => { p.fotos.push(...refs); });
  };
  const delFoto = (pt: string, j: number) => Alert.alert('Remover esta foto?', '', [
    { text: 'Cancelar', style: 'cancel' },
    { text: 'Remover', style: 'destructive', onPress: () => upPonto(pt, p => { const [r] = p.fotos.splice(j, 1); if (r) apagarFoto(r.id); }) },
  ]);

  const avancar = () => {
    if (!ro) {
      const f = semSit(s).filter(x => x.sec === nomeSec);
      const g = semEvid(s).filter(x => x.sec === nomeSec);
      const ruins = f.length ? f : g;
      if (ruins.length) {
        setMarcados(ruins.map(x => x.it.id));
        const y = posY.current[ruins[0].it.id]; if (y !== undefined) scroll.current?.scrollTo({ y: Math.max(0, y - 10), animated: true });
        Alert.alert('Falta completar', f.length
          ? (f.length === 1 ? `Marque a situação de "${f[0].it.t}" para continuar.` : `Marque a situação dos ${f.length} pontos em vermelho para continuar.`)
          : (g.length === 1 ? `"${g[0].it.t}" está como Não conforme ou Atenção imediata: tire uma foto ou escreva uma descrição para continuar.` : `${g.length} pontos em vermelho estão como Não conforme ou Atenção imediata: cada um precisa de uma foto ou uma descrição.`));
        return;
      }
    }
    if (prox) router.replace(`/insp/${id}/${sid}/${encodeURIComponent(prox.sec)}`);
    else router.back();
  };

  const cartao = (it: Item) => {
    const p: Ponto = Object.assign({ s: '', d: '', fotos: [] as FotoRef[] }, s.pontos[it.id]), k0 = normEst(p.s), marcado = marcados.includes(it.id);
    return (
      <View key={it.id} onLayout={e => { posY.current[it.id] = e.nativeEvent.layout.y; }} style={[st.card, marcado && { borderColor: cor.c1, borderWidth: 2 }]}>
        <Text style={T.h2}>{it.t}</Text>
        <Text style={T.mute}><Text style={{ fontWeight: '700' }}>Olhar: </Text>{it.ver}</Text>
        {!it.foto ? (
          <>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {ESTADOS.map(e => {
                const on = k0 === e.k;
                return (
                  <Pressable key={e.k} disabled={ro} onPress={() => upPonto(it.id, x => { x.s = normEst(x.s) === e.k ? '' : e.k; })} style={[st.est, { borderColor: e.c, backgroundColor: on ? e.c : '#fff' }]}>
                    <Text style={{ color: on ? '#fff' : e.c, fontWeight: '700', textAlign: 'center' }}>{e.t}</Text>
                  </Pressable>
                );
              })}
            </View>
            {['pr', 'ur'].includes(k0) ? <Text style={{ color: cor.c1, fontWeight: '600' }}>Obrigatório: tire pelo menos uma foto ou escreva uma descrição.</Text> : null}
            <TextInput value={p.d} editable={!ro} multiline onChangeText={v => upPonto(it.id, x => { x.d = v; })} placeholder="Descreva o que está vendo: onde fica (anel, lado), quanto, qual o tamanho… Para falar, use o microfone do teclado." placeholderTextColor="#8a968f" style={st.ta} />
          </>
        ) : null}
        {p.fotos.length ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {p.fotos.map((r, j) => {
              const uri = fotoUri(r);
              return (
                <View key={r.id} style={{ width: '48%', gap: 4 }}>
                  <View>
                    {uri ? <Image source={{ uri }} style={st.foto} contentFit="cover" transition={150} /> : <View style={[st.foto, { alignItems: 'center', justifyContent: 'center' }]}><Text style={T.mute}>Foto não disponível</Text></View>}
                    {!ro ? <Pressable onPress={() => delFoto(it.id, j)} style={st.x} hitSlop={8}><Text style={{ color: '#fff', fontWeight: '800' }}>✕</Text></Pressable> : null}
                    {!r.aid ? <View style={st.selo}><Text style={{ color: '#fff', fontSize: 10, fontWeight: '700' }}>no celular</Text></View> : null}
                  </View>
                  {it.foto ? <TextInput value={r.cap || ''} editable={!ro} onChangeText={v => upPonto(it.id, x => { if (x.fotos[j]) x.fotos[j].cap = v; })} placeholder="Legenda (ex.: Vista do equipamento)" placeholderTextColor="#8a968f" style={[st.ta, { minHeight: 0, paddingVertical: 6, fontSize: 14 }]} /> : null}
                </View>
              );
            })}
          </View>
        ) : null}
        {!ro ? (
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Botao t="📷 Tirar foto" onPress={() => void addFotos(it.id, 'cam')} style={{ flex: 1 }} />
            <Botao t="🖼 Galeria" onPress={() => void addFotos(it.id, 'gal')} style={{ flex: 1 }} />
          </View>
        ) : null}
      </View>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: cor.bg }}>
      <Stack.Screen options={{ title: nomeSec === 'Geral' ? 'Fotos do silo' : nomeSec }} />
      <ScrollView ref={scroll} contentContainerStyle={{ padding: 16, gap: 12 }} keyboardShouldPersistTaps="handled">
        <Status />
        {secao.aviso ? <View style={[st.card, { borderColor: cor.c1, backgroundColor: '#fff6f5' }]}><Text style={T.p}>{secao.aviso}</Text></View> : null}
        {secao.itens.map(cartao)}
      </ScrollView>
      <View style={[st.rodape, { paddingBottom: 10 + ins.bottom }]}>
        <Botao t="‹ Voltar" onPress={() => router.back()} style={{ flex: 1 }} />
        <Botao t={prox ? prox.sec + ' ›' : 'Concluir'} tipo="pri" onPress={avancar} style={{ flex: 1.4 }} />
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 14, gap: 10, borderWidth: 1, borderColor: cor.line },
  est: { flexGrow: 1, flexBasis: '45%', minHeight: 46, borderWidth: 2, borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  ta: { borderWidth: 1, borderColor: cor.line, borderRadius: 10, padding: 10, fontSize: 16, minHeight: 80, textAlignVertical: 'top', color: cor.txt, backgroundColor: '#fff' },
  foto: { width: '100%', aspectRatio: 4 / 3, borderRadius: 10, backgroundColor: '#e1e6e2' },
  x: { position: 'absolute', top: 6, right: 6, width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(0,0,0,.6)', alignItems: 'center', justifyContent: 'center' },
  selo: { position: 'absolute', left: 6, bottom: 6, backgroundColor: 'rgba(0,0,0,.55)', borderRadius: 6, paddingHorizontal: 5, paddingVertical: 2 },
  rodape: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingTop: 10, backgroundColor: '#fff', borderTopWidth: 1, borderColor: cor.line },
});
