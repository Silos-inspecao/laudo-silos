/* Inspeções de Silo: indicadores, filtros e a lista (igual à tela inicial do site). */
import { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, RefreshControl, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { hojeArq, salvarECompartilhar, xlsx } from '../lib/arquivos';
import { anInfo, codDe, COR, dataConc, ehDoCad, ehVist, fmtData, isAdm, podeUni, podeVer, prioridades, regDe, REGS, stInsp, tipoSig, unDoCod, unNome, type Info, type Insp, type Prio, type Silo, type SiloCad } from '../lib/model';
import { gerarLaudoPDF, nomePdfInsp } from '../lib/pdf';
import { formaDe } from '../lib/roteiro';
import { iniciarInspecao, sincronizarAgora, useApp } from '../lib/store';
import { Botao, Kpi, Pill, Seletor, Status, T, cor } from '../ui/kit';

type Linha = { key: string; i: Insp | null; c: SiloCad | null; sl: { tag?: string; modelo?: string; forma?: string } | null; uni: string; st: Info; an: Info; pr: Prio | null };
const ORDENS: [string, string][] = [['', 'Ordem padrão'], ['num', 'Nº'], ['cod', 'Código'], ['uni', 'Unidade'], ['tipo', 'Tipo'], ['tag', 'TAG'], ['mod', 'Modelo'], ['pri', 'Prioridade'], ['st', 'Status'], ['an', 'Análise'], ['data', 'Concluído em']];

export default function Inicio() {
  const S = useApp(e => e.S), insps = useApp(e => e.insps), me = useApp(e => e.me), sinc = useApp(e => e.sincronizando);
  const adm = isAdm(me);
  const [q, setQ] = useState(''), [hReg, setReg] = useState(''), [hUni, setUni] = useState(''), [hTipo, setTipo] = useState(''), [hPri, setPri] = useState(''), [hSt, setSt] = useState(''), [hPar, setPar] = useState('');
  const [ord, setOrd] = useState({ k: '', d: -1 }), [pdfId, setPdfId] = useState('');
  const ins = useSafeAreaInsets();
  const unidsME = !adm && me && me.unids && me.unids.length ? me.unids.map(String) : null;

  const linhas = useMemo(() => {
    const cad = S.silosCad || [];
    const todas = Object.values(insps).filter(i => !i.deleted && i.kind === 'insp2');
    const pr = prioridades(cad);
    const usado = (c: SiloCad) => todas.some(i => (i.silos || []).some(sl => ehDoCad(S, i, sl, c)));
    const PEN: Info = { k: 'pen', t: 'Pendente', c: COR.p4 }, VIS: Info = { k: 'vis', t: 'Vistoriado', c: COR.pvis };
    const pend: Linha[] = cad.filter(c => !usado(c) && podeUni(me, c.cod)).map(c => ({ key: 'c' + c.id, i: null, c, uni: unDoCod(S, c.cod), sl: { tag: c.tag, modelo: c.modelo, forma: c.forma }, st: ehVist(c) ? VIS : PEN, an: anInfo(null, null), pr: pr.get(c.id) || null }))
      .sort((a, b) => (b.pr?.n || 0) - (a.pr?.n || 0) || (parseInt(a.c!.cod) || 0) - (parseInt(b.c!.cod) || 0));
    const minhas: Linha[] = todas.filter(i => podeVer(me, i)).sort((a, b) => String(b.num).localeCompare(String(a.num))).flatMap(i => (i.silos && i.silos.length ? i.silos : [null]).map((sl: Silo | null) => {
      const c = sl ? cad.find(x => ehDoCad(S, i, sl, x)) || null : null;
      return { key: i.id + (sl ? sl.id : ''), i, c, sl, uni: i.unidade, st: stInsp(i), an: anInfo(i, sl), pr: c ? pr.get(c.id) || null : null };
    }));
    return minhas.filter(r => r.st.k === 'and').concat(pend.filter(r => r.st.k === 'pen'), pend.filter(r => r.st.k === 'vis'), minhas.filter(r => r.st.k !== 'and'));
  }, [S, insps, me]);

  const modelo = (r: Linha) => (r.sl ? r.sl.modelo || formaDe(r.sl) || '-' : '-');
  const tsig = (r: Linha) => tipoSig(r.c);
  const base = linhas.filter(r => (!hReg || regDe(S, codDe(r.uni)) === hReg) && (!hUni || codDe(r.uni) === hUni));
  const t = q.trim().toLowerCase();
  const vis = base.filter(r => (!hPri || (r.pr && String(r.pr.k) === hPri)) && (!hTipo || tsig(r) === hTipo) && (!t || [r.i?.num, r.uni, r.sl?.tag, r.sl?.modelo, r.i?.inspetor, r.i?.autor].join(' ').toLowerCase().includes(t)) && (!hSt || r.st.k === hSt) && (!hPar || (hPar === 'pend' ? ['pend', 'em'].includes(r.an.k) : r.an.k === hPar)));
  const SV: Record<string, (r: Linha) => string | number> = { tipo: tsig, num: r => (r.i ? r.i.num || '' : ''), cod: r => parseInt(codDe(r.uni)) || 0, uni: r => String(r.uni || '').replace(/^\s*\d+\s*-\s*/, '').toLowerCase(), tag: r => (r.sl ? r.sl.tag || '' : ''), mod: modelo, pri: r => (r.pr ? r.pr.n : -1), st: r => ({ pen: 0, vis: 1, and: 2, con: 3 } as Record<string, number>)[r.st.k] || 0, an: r => ({ pend: 1, em: 2, lib: 3, parc: 4, nao: 5 } as Record<string, number>)[r.an.k] || 0, data: r => dataConc(r.i) };
  if (ord.k && SV[ord.k]) { const f = SV[ord.k]; vis.sort((a, b) => { const x = f(a), y = f(b); return (x < y ? -1 : x > y ? 1 : 0) * ord.d; }); }

  const n = (k: string) => base.filter(r => r.st.k === k).length;
  const nAg = base.filter(r => ['pend', 'em'].includes(r.an.k)).length, nNao = base.filter(r => r.an.k === 'nao').length;
  const uns = S.unidades || [];

  const abrir = (r: Linha) => {
    if (r.i) return router.push(`/insp/${r.i.id}`);
    if (!r.c) return;
    Alert.alert('Iniciar inspeção', `Iniciar a inspeção do ${r.c.tag || 'silo'} de ${r.uni}?`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Iniciar', onPress: () => { const id = iniciarInspecao(r.c!); router.push(`/insp/${id}`); } },
    ]);
  };
  const pdf = async (i: Insp) => {
    setPdfId(i.id);
    try { const b = await gerarLaudoPDF(i, i.silos || [], S); await salvarECompartilhar(nomePdfInsp(i), b); }
    catch { Alert.alert('PDF', 'Não foi possível gerar o PDF. Sem internet, as fotos que estão só na nuvem não aparecem.'); }
    finally { setPdfId(''); }
  };
  const exportar = async () => {
    const d = (v: string) => (v ? fmtData(v) : '');
    const cab = ['Nº', 'Código', 'Unidade', 'Tipo', 'Regional', 'TAG', 'Modelo', 'Prioridade', 'Pontos', 'Status', 'Análise', 'Concluído em', 'Inspetor'];
    const rows = vis.map(r => [r.i ? r.i.num || '' : '', parseInt(codDe(r.uni)) || String(codDe(r.uni) || ''), String(r.uni || '').replace(/^\s*\d+\s*-\s*/, ''), tsig(r), regDe(S, codDe(r.uni)), r.sl ? r.sl.tag || '' : '', modelo(r) === '-' ? '' : modelo(r), r.pr ? r.pr.t : '', r.pr ? r.pr.n : '', r.st.t, r.an.t === '—' ? '' : r.an.t, d(dataConc(r.i)), r.i ? r.i.inspetor || '' : '']);
    await salvarECompartilhar('inspecoes-silos-' + hojeArq() + '.xlsx', xlsx('Inspeções', [cab, ...rows]));
  };

  const cabecalho = (
    <View style={{ gap: 10, marginBottom: 4 }}>
      <View>
        <Text style={T.h1}>Inspeções de Silo</Text>
        <Text style={T.mute}>Os pendentes estão em ordem de prioridade (formato e idade do silo). Toque em um para começar. Perfil: {adm ? 'Administrador' : 'Usuário'}</Text>
      </View>
      <Status />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Kpi t="Pendentes" n={n('pen')} />
        <Kpi t="Vistoriados" n={n('vis')} c={n('vis') ? COR.pvis : undefined} sub="inspeção opcional" />
        <Kpi t="Em andamento" n={n('and')} c={n('and') ? COR.pam : undefined} />
        <Kpi t="Concluídos" n={n('con')} c={n('con') ? COR.pok : undefined} />
        <Kpi t="Análise pendente" n={nAg} c={nAg ? COR.p2 : undefined} />
        {adm ? <Kpi t="Não liberados" n={nNao} c={nNao ? COR.p1 : undefined} /> : null}
      </View>
      <TextInput value={q} onChangeText={setQ} placeholder="🔍 Nº, código, unidade ou TAG" placeholderTextColor="#8a968f" style={{ borderWidth: 1, borderColor: cor.line, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, backgroundColor: '#fff' }} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Seletor compacto valor={hReg} onChange={v => { setReg(v); setUni(''); }} opcoes={[['', 'Regional: todas'] as [string, string]].concat(REGS(S).filter(r => !unidsME || uns.some(u => u.reg === r && podeUni(me, u.cod))).map(r => [r, r]))} />
        <Seletor compacto busca valor={hUni} onChange={setUni} opcoes={[['', 'Unidade: todas'] as [string, string]].concat(uns.filter(u => !hReg || u.reg === hReg).filter(u => podeUni(me, u.cod) && (S.silosCad || []).some(c => c.cod === u.cod)).sort((a, b) => (parseInt(a.cod) || 0) - (parseInt(b.cod) || 0)).map(u => [u.cod, unNome(u)]))} />
        <Seletor compacto valor={hTipo} onChange={setTipo} opcoes={[['', 'Tipo: todos'], ['ARM', 'Armazenadora (ARM)'], ['TRB', 'Transbordo (TRB)']]} />
        <Seletor compacto valor={hPri} onChange={setPri} opcoes={[['', 'Prioridade: todas'], ['1', 'Prioridade 1 (mais crítica)'], ['2', 'Prioridade 2'], ['3', 'Prioridade 3'], ['4', 'Prioridade 4'], ['5', 'Prioridade 5 (menos crítica)']]} />
        <Seletor compacto valor={hSt} onChange={setSt} opcoes={[['', 'Status: todos'], ['pen', 'Pendente'], ['vis', 'Vistoriado'], ['and', 'Em andamento'], ['con', 'Concluído']]} />
        <Seletor compacto valor={hPar} onChange={setPar} opcoes={[['', 'Análise: todas'], ['pend', 'Análise pendente'], ['lib', 'Liberado'], ['parc', 'Liberado com restrição'], ['nao', 'Não liberado']]} />
        <Seletor compacto valor={ord.k} onChange={k => setOrd(o => ({ k, d: o.k === k ? -o.d : -1 }))} opcoes={ORDENS.map(([k, l]) => [k, k ? 'Ordenar: ' + l + (ord.k === k ? (ord.d < 0 ? ' ▼' : ' ▲') : '') : l])} />
        {adm ? <Botao t="⬇ Exportar Excel" onPress={() => void exportar()} style={{ flexGrow: 1, flexBasis: '45%', minHeight: 42 }} /> : null}
      </View>
      <Text style={T.mute}>{vis.length} de {linhas.length} silo(s). Puxe para baixo para atualizar.</Text>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: cor.bg }}>
      <FlatList
        data={vis}
        keyExtractor={r => r.key}
        refreshControl={<RefreshControl refreshing={sinc} onRefresh={() => void sincronizarAgora()} />}
        contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 16 + ins.bottom }}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={cabecalho}
        ListEmptyComponent={<View style={{ backgroundColor: '#fff', borderRadius: 14, padding: 20 }}><Text style={[T.mute, { textAlign: 'center' }]}>{linhas.length ? 'Nada encontrado com esses filtros.' : 'Nenhum silo cadastrado.'}</Text></View>}
        renderItem={({ item: r }) => {
          const dc = dataConc(r.i), fin = r.i && r.i.status === 'finalizada';
          return (
            <Pressable onPress={() => abrir(r)} style={({ pressed }) => ({ backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: cor.line, padding: 14, gap: 4, opacity: pressed ? 0.7 : 1, flexDirection: 'row' })}>
              <View style={{ flex: 1, gap: 4 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                  <Text style={{ fontWeight: '800', color: cor.brand }}>{r.i ? r.i.num || '-' : 'Ainda não iniciado'}</Text>
                  {dc ? <Text style={T.mute}>Concluído em {fmtData(dc)}</Text> : null}
                </View>
                <Text style={[T.b, { fontSize: 17 }]}>{r.sl ? r.sl.tag || 'Sem TAG' : 'Sem silo'} <Text style={[T.mute, { fontWeight: '500' }]}>{[tsig(r), modelo(r)].filter(Boolean).join(' · ')}</Text></Text>
                <Text style={T.mute}>{[r.uni, r.i && r.i.inspetor].filter(Boolean).join(' · ')}</Text>
                <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
                  <Pill t={r.st.t} c={r.st.c} />
                  {r.an.k ? <Pill t={r.an.t} c={r.an.c} /> : null}
                  {r.st.k === 'pen' && r.pr ? <Pill t={r.pr.t} c={r.pr.cor} /> : null}
                </View>
              </View>
              {fin ? (
                <Pressable onPress={() => void pdf(r.i!)} hitSlop={8} style={{ justifyContent: 'center', paddingLeft: 10 }} accessibilityLabel={'PDF da inspeção ' + r.i!.num}>
                  {pdfId === r.i!.id ? <ActivityIndicator color={cor.c1} /> : <View style={{ borderWidth: 1.5, borderColor: cor.c1, borderRadius: 8, paddingHorizontal: 6, paddingVertical: 4 }}><Text style={{ color: cor.c1, fontWeight: '800', fontSize: 12 }}>PDF</Text></View>}
                </Pressable>
              ) : null}
            </Pressable>
          );
        }}
      />
    </View>
  );
}
