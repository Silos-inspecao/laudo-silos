/* Cadastro de silos (só administradores), igual ao site. */
import { useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { hojeArq, salvarECompartilhar, xlsx } from '../lib/arquivos';
import { cadIdDe, ehVist, fabTxt, formaDoModelo, isAdm, MODELOS, prioridades, regDe, REGS, tipoUnidDe, unDoCod, unNome, type SiloCad } from '../lib/model';
import { formaDe, OPC } from '../lib/roteiro';
import { mudarCadastro, useApp } from '../lib/store';
import { Botao, Campo, Card, confirmar, Pill, Seletor, T, cor } from '../ui/kit';

const ORD: [string, string][] = [['rk', 'Rank'], ['cod', 'Cód.'], ['uni', 'Unidade'], ['tu', 'Tipo unid.'], ['tag', 'TAG'], ['mod', 'Modelo'], ['cap', 'Cap. (t)'], ['fab', 'Fabricante'], ['ano', 'Ano fab.'], ['mov', 'Mov. anual'], ['vist', 'Vistoriado'], ['ref', 'Reforma'], ['pri', 'Prioridade']];
const scNum = (v: unknown) => { let t = String(v == null ? '' : v).trim(); t = /,/.test(t) ? t.replace(/\./g, '').replace(',', '.') : t; return t === '' ? '' : isFinite(+t) ? +t : t.toLowerCase(); };

export default function CadastroSilos() {
  const S = useApp(e => e.S), me = useApp(e => e.me);
  const [q, setQ] = useState(''), [reg, setReg] = useState(''), [ord, setOrd] = useState({ k: 'rk', d: 1 });
  const [f, setF] = useState<SiloCad | null>(null);
  const ins = useSafeAreaInsets();
  const pr = useMemo(() => prioridades(S.silosCad || []), [S.silosCad]);
  if (!isAdm(me)) return <Text style={[T.p, { padding: 16 }]}>Só administradores.</Text>;

  const uns = (S.unidades || []).slice().sort((a, b) => (parseInt(a.cod) || 1e9) - (parseInt(b.cod) || 1e9));
  const all = (S.silosCad || []).slice().sort((a, b) => (parseInt(a.cod) || 0) - (parseInt(b.cod) || 0) || String(a.tag).localeCompare(String(b.tag)));
  const t = q.trim().toLowerCase();
  const l = all.filter(c => (!reg || regDe(S, c.cod) === reg) && (!t || [c.cod, unDoCod(S, c.cod), c.tag, c.modelo, fabTxt(c), c.tipoUnid].join(' ').toLowerCase().includes(t)));
  const SV: Record<string, (c: SiloCad) => string | number> = { rk: c => pr.get(c.id)?.rk || 0, cod: c => parseInt(c.cod) || 0, uni: c => String(unDoCod(S, c.cod)).replace(/^\s*\d+\s*-\s*/, '').toLowerCase(), tu: c => String(c.tipoUnid || '').toLowerCase(), tag: c => String(c.tag || '').toLowerCase(), mod: c => String(c.modelo || formaDe(c) || '').toLowerCase(), cap: c => scNum(c.cap), fab: c => String(fabTxt(c) || '').toLowerCase(), ano: c => scNum(c.ano), mov: c => scNum(c.mov), vist: c => (ehVist(c) ? 1 : 0), ref: c => scNum(c.reforma), pri: c => pr.get(c.id)?.n || 0 };
  if (ord.k && SV[ord.k]) { l.sort((a, b) => (pr.get(a.id)?.rk || 0) - (pr.get(b.id)?.rk || 0)); const fn = SV[ord.k], vazio = (v: unknown) => v === '' || v == null || (typeof v === 'number' && isNaN(v)); l.sort((a, b) => { const x = fn(a), y = fn(b); if (vazio(x) !== vazio(y)) return vazio(x) ? 1 : -1; return (x < y ? -1 : x > y ? 1 : 0) * ord.d; }); }

  const exportar = async () => {
    const num = (v: unknown) => { let s = String(v == null ? '' : v).trim(); s = /,/.test(s) ? s.replace(/\./g, '').replace(',', '.') : s; return s !== '' && isFinite(+s) && !/^0\d/.test(s) ? +s : String(v == null ? '' : v); };
    const cab = ['Ranking', 'Cód.', 'Unidade', 'Regional', 'Tipo unid.', 'TAG', 'Modelo', 'Formato', 'Cap. (t)', 'Fabricante', 'Ano fab.', 'Reforma', 'Mov. anual (t)', 'Vistoriado', 'Diâmetro (m)', 'Nº de anéis', 'Altura (m)', 'Prioridade', 'Pontos'];
    const rows = l.map(c => { const p = pr.get(c.id); return [p?.rk || '', num(c.cod), String(unDoCod(S, c.cod)).replace(/^\s*\d+\s*-\s*/, ''), regDe(S, c.cod), c.tipoUnid || '', c.tag || '', c.modelo || formaDe(c), formaDe(c), num(c.cap), fabTxt(c), num(c.ano), num(c.reforma), num(c.mov), ehVist(c) ? 'Sim' : 'Não', num(c.diam), num(c.aneis), num(c.altura), p?.t || '', p?.n ?? '']; });
    await salvarECompartilhar('cadastro-silos-' + hojeArq() + '.xlsx', xlsx('Cadastro de silos', [cab, ...rows]));
  };
  const salvar = async () => {
    if (!f) return;
    const v = (k: keyof SiloCad) => String(f[k] || '').trim();
    const cod = v('cod'), n = String(f.tag || '').replace(/\D/g, ''), modelo = v('modelo');
    if (!cod || !n || !modelo) return Alert.alert('Preencha a unidade, a TAG e o modelo.');
    const tag = 'SIP-' + n.padStart(4, '0').slice(-4);
    if (all.some(c => c.cod === cod && c.tag === tag && c.id !== f.id)) return Alert.alert('Já existe o ' + tag + ' nessa unidade.');
    const d: SiloCad = { id: f.id, cod, tag, ord: parseInt(n) || 0, tipo: 'Silo pulmão', modelo, forma: formaDoModelo(modelo), tipoUnid: v('tipoUnid') || tipoUnidDe(S, cod) || '', cap: v('cap'), fab: v('fab'), fabOutro: v('fab') === 'Outro' ? v('fabOutro') : '', ano: v('ano'), diam: v('diam'), aneis: v('aneis'), altura: v('altura'), mov: v('mov'), vist: v('vist'), reforma: v('reforma') };
    await mudarCadastro(X => { X.silosCad = X.silosCad || []; if (f.id) Object.assign(X.silosCad.find(c => c.id === f.id) || {}, d); else X.silosCad.push({ ...d, id: cadIdDe(d) }); });
    setF(null); Alert.alert('Silo salvo.');
  };
  const excluir = async (c: SiloCad) => {
    if (await confirmar('Excluir', 'Excluir o ' + c.tag + ' de ' + unDoCod(S, c.cod) + ' do cadastro? As inspeções já feitas não mudam.', 'Excluir', true)) { await mudarCadastro(X => { X.silosCad = (X.silosCad || []).filter(x => x.id !== c.id); }); setF(null); Alert.alert('Silo excluído.'); }
  };
  const campo = (k: keyof SiloCad, rot: string, ph = '', num = false) => <View style={{ flexGrow: 1, flexBasis: '45%' }}><Campo rotulo={rot} value={String(f?.[k] || '')} onChangeText={x => setF(o => (o ? { ...o, [k]: x } : o))} placeholder={ph} keyboardType={num ? 'numeric' : 'default'} /></View>;

  const form = f ? (
    <Card style={{ borderColor: cor.brand }}>
      <Text style={T.h2}>{f.id ? 'Editar silo' : 'Novo silo'}</Text>
      <Seletor rotulo="Unidade *" busca valor={f.cod} opcoes={[['', 'Selecione'] as [string, string]].concat(uns.map(u => [u.cod, unNome(u)]))} onChange={x => setF({ ...f, cod: x })} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        <View style={{ flexGrow: 1, flexBasis: '45%' }}><Campo rotulo="TAG * (número depois de SIP-)" value={String(f.tag || '').replace(/^SIP-?/i, '')} onChangeText={x => setF({ ...f, tag: x.replace(/\D/g, '').slice(0, 4) })} keyboardType="number-pad" placeholder="0001" /></View>
        <View style={{ flexGrow: 1, flexBasis: '45%' }}><Seletor rotulo="Modelo *" valor={f.modelo || ''} opcoes={[['', 'Não informado'] as [string, string]].concat(MODELOS.map(m => [m, m]))} onChange={x => setF({ ...f, modelo: x })} /></View>
        <View style={{ flexGrow: 1, flexBasis: '45%' }}><Seletor rotulo="Tipo da unidade" valor={f.tipoUnid || ''} opcoes={[['', 'Não informado'], ['Armazenadora', 'Armazenadora'], ['Transbordo', 'Transbordo']]} onChange={x => setF({ ...f, tipoUnid: x })} /></View>
        {campo('cap', 'Capacidade (t)', 'Ex.: 700', true)}
        <View style={{ flexGrow: 1, flexBasis: '45%' }}><Seletor rotulo="Fabricante" valor={f.fab || ''} opcoes={OPC.fab.map(o => [o, o || 'Não informado'] as [string, string])} onChange={x => setF({ ...f, fab: x })} /></View>
        {campo('fabOutro', 'Fabricante (se Outro)', 'Nome do fabricante')}
        {campo('ano', 'Ano de fabricação', 'Ex.: 2015', true)}
        {campo('diam', 'Diâmetro (m)', 'Ex.: 11,40', true)}
        {campo('aneis', 'Nº de anéis', 'Ex.: 14', true)}
        {campo('altura', 'Altura do corpo (m)', '', true)}
        {campo('mov', 'Movimentação anual (t)', '', true)}
        <View style={{ flexGrow: 1, flexBasis: '45%' }}><Seletor rotulo="Vistoriado" valor={ehVist(f) ? 'Sim' : ''} opcoes={[['', 'Não'], ['Sim', 'Sim']]} onChange={x => setF({ ...f, vist: x })} /></View>
        {campo('reforma', 'Reforma (ano)', 'Ex.: 2025', true)}
      </View>
      <Text style={T.mute}>Reforma: se já foi feita, conta no lugar do ano de fabricação.</Text>
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        <Botao t="Salvar" tipo="pri" onPress={() => void salvar()} style={{ flexGrow: 1 }} />
        <Botao t="Cancelar" onPress={() => setF(null)} style={{ flexGrow: 1 }} />
        {f.id ? <Botao t="🗑 Excluir" tipo="perigo" onPress={() => void excluir(f)} style={{ flexGrow: 1 }} /> : null}
      </View>
    </Card>
  ) : null;

  return (
    <FlatList
      style={{ backgroundColor: cor.bg }}
      data={f ? [] : l}
      keyExtractor={c => c.id}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ padding: 16, gap: 8, paddingBottom: 16 + ins.bottom }}
      ListHeaderComponent={
        <View style={{ gap: 10, marginBottom: 4 }}>
          <Text style={T.h1}>Cadastro de silos</Text>
          <Text style={T.mute}>Base usada para preencher a ficha e montar a lista de pendentes. O que for alterado aqui já vale para as próximas inspeções.</Text>
          {!f ? <View style={{ flexDirection: 'row', gap: 8 }}><Botao t="⬇ Exportar Excel" onPress={() => void exportar()} style={{ flex: 1 }} /><Botao t="＋ Incluir silo" tipo="pri" onPress={() => setF({ id: '', cod: '', tag: '', modelo: '', tipoUnid: '' })} style={{ flex: 1 }} /></View> : null}
          {form}
          {!f ? (
            <>
              <TextInput value={q} onChangeText={setQ} placeholder="🔍 Código, unidade, TAG, modelo ou fabricante" placeholderTextColor="#8a968f" style={{ borderWidth: 1, borderColor: cor.line, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, backgroundColor: '#fff' }} />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Seletor compacto valor={reg} onChange={setReg} opcoes={[['', 'Regional: todas'] as [string, string]].concat(REGS(S).map(r => [r, r]))} />
                <Seletor compacto valor={ord.k} onChange={k => setOrd(o => ({ k, d: o.k === k ? -o.d : 1 }))} opcoes={ORD.map(([k, n]) => [k, 'Ordenar: ' + n + (ord.k === k ? (ord.d < 0 ? ' ▼' : ' ▲') : '')])} />
              </View>
              <Text style={T.mute}>{l.length} de {all.length} silos. Toque em um para editar.</Text>
            </>
          ) : null}
        </View>
      }
      renderItem={({ item: c }) => {
        const p = pr.get(c.id);
        return (
          <Pressable onPress={() => setF({ ...c })} style={({ pressed }) => ({ backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: cor.line, padding: 12, gap: 3, opacity: pressed ? 0.7 : 1 })}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={{ color: cor.mute, fontWeight: '700', width: 40 }}>{p?.rk}º</Text>
              <Text style={[T.b, { flex: 1 }]}>{c.tag || '—'}  <Text style={T.mute}>{c.cod} · {String(unDoCod(S, c.cod)).replace(/^\s*\d+\s*-\s*/, '')}</Text></Text>
              {p ? <Pill t={p.t} c={p.cor} /> : null}
            </View>
            <Text style={T.mute}>{[c.tipoUnid, c.modelo || formaDe(c), c.cap ? c.cap + ' t' : '', fabTxt(c), c.ano ? 'fab. ' + c.ano : '', c.mov ? 'mov. ' + c.mov + ' t' : '', c.vist ? 'Vistoriado: ' + c.vist : '', c.reforma ? 'Reforma: ' + c.reforma : ''].filter(Boolean).join(' · ')}</Text>
          </Pressable>
        );
      }}
    />
  );
}
