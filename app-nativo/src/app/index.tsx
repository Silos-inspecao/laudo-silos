/* Início: silos pendentes da(s) unidade(s) do usuário e as inspeções dele. */
import { useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, RefreshControl, Text, TextInput, View } from 'react-native';
import { router, Stack } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { anInfo, ehDoCad, ehVist, podeUni, podeVer, prioridades, stInsp, unNome, type Insp, type Prio, type Silo, type SiloCad } from '../lib/model';
import { iniciarInspecao, sair, sincronizarAgora, useApp } from '../lib/store';
import { Pill, Status, T, cor } from '../ui/kit';

type Linha = { key: string; i: Insp | null; c: SiloCad | null; sl: Silo | null; uni: string; st: { k: string; t: string; c: string }; pr: Prio | null };
const FILTROS = [['', 'Todos'], ['and', 'Em andamento'], ['pen', 'Pendentes'], ['con', 'Concluídos']] as const;

export default function Inicio() {
  const S = useApp(e => e.S), insps = useApp(e => e.insps), me = useApp(e => e.me), sinc = useApp(e => e.sincronizando);
  const [q, setQ] = useState(''), [f, setF] = useState('');
  const ins = useSafeAreaInsets();

  const linhas = useMemo(() => {
    const cad = S.silosCad || [], uns = S.unidades || [];
    const unDoCod = (cod: string) => { const u = uns.find(x => x.cod === String(cod)); return u ? unNome(u) : String(cod); };
    const todas = Object.values(insps).filter(i => !i.deleted && i.kind === 'insp2');
    const pr = prioridades(cad);
    const usado = (c: SiloCad) => todas.some(i => (i.silos || []).some(sl => ehDoCad(S, i, sl, c)));
    const pend: Linha[] = cad.filter(c => !usado(c) && podeUni(me, c.cod)).map(c => ({
      key: 'c' + c.id, i: null, c, sl: null, uni: unDoCod(c.cod), pr: pr.get(c.id) || null,
      st: ehVist(c) ? { k: 'pen', t: 'Vistoriado', c: '#2e7d9a' } : { k: 'pen', t: 'Pendente', c: '#607d8b' },
    })).sort((a, b) => (b.pr?.n || 0) - (a.pr?.n || 0) || (parseInt(a.c!.cod) || 0) - (parseInt(b.c!.cod) || 0));
    const minhas: Linha[] = todas.filter(i => podeVer(me, i)).sort((a, b) => String(b.num).localeCompare(String(a.num))).flatMap(i => (i.silos.length ? i.silos : [null]).map(sl => {
      const c = sl ? cad.find(x => ehDoCad(S, i, sl, x)) || null : null;
      return { key: i.id + (sl ? sl.id : ''), i, c, sl, uni: i.unidade, st: stInsp(i), pr: c ? pr.get(c.id) || null : null };
    }));
    return minhas.filter(r => r.st.k === 'and').concat(pend, minhas.filter(r => r.st.k === 'con'));
  }, [S, insps, me]);

  const t = q.trim().toLowerCase();
  const vis = linhas.filter(r => (!f || r.st.k === f) && (!t || [r.i?.num, r.uni, r.sl?.tag || r.c?.tag, r.c?.modelo, r.i?.inspetor].join(' ').toLowerCase().includes(t)));

  const abrir = (r: Linha) => {
    if (r.i) return router.push(`/insp/${r.i.id}`);
    if (!r.c) return;
    Alert.alert('Iniciar inspeção', `Iniciar a inspeção do ${r.c.tag || 'silo'} de ${r.uni}?`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Iniciar', onPress: () => { const id = iniciarInspecao(r.c!); router.push(`/insp/${id}`); } },
    ]);
  };
  const confirmaSair = () => Alert.alert('Sair do app?', 'Os levantamentos continuam salvos neste aparelho.', [{ text: 'Cancelar', style: 'cancel' }, { text: 'Sair', style: 'destructive', onPress: () => void sair() }]);

  return (
    <View style={{ flex: 1, backgroundColor: cor.bg }}>
      <Stack.Screen options={{ headerRight: () => <Pressable onPress={confirmaSair} hitSlop={10}><Text style={{ color: '#fff', fontWeight: '700' }}>Sair</Text></Pressable> }} />
      <FlatList
        data={vis}
        keyExtractor={r => r.key}
        refreshControl={<RefreshControl refreshing={sinc} onRefresh={() => void sincronizarAgora()} />}
        contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 16 + ins.bottom }}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View style={{ gap: 10, marginBottom: 4 }}>
            <Text style={T.mute}>{me?.nome || me?.email}</Text>
            <Status />
            <TextInput value={q} onChangeText={setQ} placeholder="Buscar por TAG, unidade, número…" placeholderTextColor="#8a968f" style={{ borderWidth: 1, borderColor: cor.line, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, backgroundColor: '#fff' }} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {FILTROS.map(([k, n]) => (
                <Pressable key={k} onPress={() => setF(k)} style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1, borderColor: f === k ? cor.brand : cor.line, backgroundColor: f === k ? cor.brand : '#fff' }}>
                  <Text style={{ color: f === k ? '#fff' : cor.txt, fontWeight: '600' }}>{n}</Text>
                </Pressable>
              ))}
            </View>
            <Text style={T.mute}>{vis.length} silo(s). Puxe para baixo para atualizar.</Text>
          </View>
        }
        ListEmptyComponent={<Text style={[T.mute, { textAlign: 'center', marginTop: 30 }]}>{linhas.length ? 'Nada encontrado com esse filtro.' : 'Nenhum silo para você ainda. Puxe para baixo para atualizar.'}</Text>}
        renderItem={({ item: r }) => {
          const an = anInfo(r.i, r.sl);
          return (
            <Pressable onPress={() => abrir(r)} style={({ pressed }) => ({ backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: cor.line, padding: 14, gap: 6, opacity: pressed ? 0.7 : 1 })}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text style={[T.b, { flex: 1, fontSize: 18 }]}>{r.sl?.tag || r.c?.tag || 'Sem TAG'}</Text>
                {r.pr ? <Pill t={r.pr.t} c={r.pr.cor} /> : null}
              </View>
              <Text style={T.p}>{r.uni}</Text>
              <Text style={T.mute}>{[r.i?.num, r.c?.modelo || r.sl?.modelo].filter(Boolean).join(' · ')}</Text>
              <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                <Pill t={r.st.t} c={r.st.c} />
                {an ? <Pill t={an.t} c={an.c} /> : null}
              </View>
            </Pressable>
          );
        }}
      />
    </View>
  );
}
