/* Estatísticas (só administradores): mesmos quadros e gráficos do site. */
import { useMemo, useState } from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';
import Svg, { Circle, Line, Path, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { salvarECompartilhar } from '../lib/arquivos';
import { ehVist, fmtData, hojeISO, isAdm, regDe, REGS, unDoCod, type SiloCad } from '../lib/model';
import { formaDe } from '../lib/roteiro';
import { base, fmtD, FM, media, porFabricante, semanal, tempos, gerarRelStats } from '../lib/stats';
import { useApp } from '../lib/store';
import { Barra, Botao, Card, Kpi, Pill, Seletor, T, Tela, cor } from '../ui/kit';

const corFaixa = (pc: number) => `hsl(${Math.round(pc * 120)}, 62%, 40%)`;

function Tabela({ cab, linhas, larg }: { cab: string[]; linhas: React.ReactNode[][]; larg: number[] }) {
  return (
    <ScrollView horizontal>
      <View>
        <View style={{ flexDirection: 'row', backgroundColor: cor.brand, borderRadius: 6 }}>{cab.map((c, k) => <Text key={k} style={{ width: larg[k], color: '#fff', fontWeight: '700', fontSize: 12, padding: 6, textAlign: k ? 'center' : 'left' }}>{c}</Text>)}</View>
        {linhas.map((l, r) => <View key={r} style={{ flexDirection: 'row', borderBottomWidth: 1, borderColor: cor.line, alignItems: 'center' }}>{l.map((c, k) => <View key={k} style={{ width: larg[k], padding: 4, alignItems: k ? 'center' : 'flex-start' }}>{typeof c === 'string' || typeof c === 'number' ? <Text style={{ fontSize: 13 }}>{c}</Text> : c}</View>)}</View>)}
      </View>
    </ScrollView>
  );
}

export default function Estatisticas() {
  const S = useApp(e => e.S), insps = useApp(e => e.insps), me = useApp(e => e.me);
  const [stReg, setStReg] = useState(''), [gerando, setGerando] = useState(false);
  const B = useMemo(() => base(S, insps), [S, insps]);
  if (!isAdm(me)) return <Text style={[T.p, { padding: 16 }]}>Só administradores.</Text>;
  const { cad, stCad, concl, pr } = B;

  const pdf = async () => {
    setGerando(true);
    try { const b = gerarRelStats(S, insps, stReg, me); await salvarECompartilhar(('Relatorio silos ' + (stReg || 'todas as regionais') + ' ' + fmtData(hojeISO()).replace(/\//g, '-')).replace(/\s+/g, ' ').trim() + '.pdf', b); }
    catch { Alert.alert('PDF', 'Não foi possível gerar o PDF.'); }
    setGerando(false);
  };

  /* tipo de unidade */
  const cov = ['Armazenadora', 'Transbordo', 'Todas'].map(t => { const l = cad.filter(c => t === 'Todas' || c.tipoUnid === t), f = l.filter(c => stCad(c) === 'con').length; return { t: t === 'Todas' ? 'Total' : 'Unidades ' + t.toLowerCase() + 's', f, tot: l.length }; });
  /* 10 mais críticos */
  const top10 = cad.filter(c => stCad(c) === 'pen' && !ehVist(c)).map(c => ({ c, p: pr.get(c.id)! })).sort((a, b) => b.p.n - a.p.n || (parseInt(a.c.cod) || 0) - (parseInt(b.c.cod) || 0)).slice(0, 10);
  const nAlta = cad.filter(c => stCad(c) === 'pen' && !ehVist(c) && pr.get(c.id)?.k === 1).length;
  /* rosca */
  const dados: [string, number, string][] = [['Liberado', concl.filter(x => x.sl.parecer === 'lib').length, '#1b7a43'], ['Liberado com restrição', concl.filter(x => x.sl.parecer === 'parc').length, '#c98a00'], ['Não liberado', concl.filter(x => x.sl.parecer === 'nao').length, '#b71c1c'], ['Análise pendente', concl.filter(x => !x.sl.parecer).length, '#8a958f']];
  const totD = dados.reduce((a, x) => a + x[1], 0);
  const R = 70, RI = 44, CX = 90, CY = 90; let ang = -Math.PI / 2;
  const arco = (a0: number, a1: number) => { const p = (a: number, r: number) => [CX + r * Math.cos(a), CY + r * Math.sin(a)]; const lg = a1 - a0 > Math.PI ? 1 : 0; const [x0, y0] = p(a0, R), [x1, y1] = p(a1, R), [x2, y2] = p(a1, RI), [x3, y3] = p(a0, RI); return `M${x0} ${y0} A${R} ${R} 0 ${lg} 1 ${x1} ${y1} L${x2} ${y2} A${RI} ${RI} 0 ${lg} 0 ${x3} ${y3}Z`; };
  const fatias = totD ? dados.filter(d => d[1]).map((d, k) => { const a1 = ang + 2 * Math.PI * d[1] / totD; const el = d[1] === totD ? <Circle key={k} cx={CX} cy={CY} r={(R + RI) / 2} fill="none" stroke={d[2]} strokeWidth={R - RI} /> : <Path key={k} d={arco(ang, a1 - 0.0001)} fill={d[2]} />; ang = a1; return el; }) : [<Circle key="v" cx={CX} cy={CY} r={(R + RI) / 2} fill="none" stroke={cor.line} strokeWidth={R - RI} />];
  /* semanal */
  const { sem, acum, porSem, total } = semanal(concl), meta = cad.length || 1;
  const topo = Math.max(4, Math.ceil(Math.max(0, ...acum.map(v => v || 0)) * 1.25));
  const GW = 520, GH = 210, PL = 36, PR = 12, PT = 18, PB = 28, n = sem.length, passo = (GW - PL - PR) / Math.max(1, n), sx = (k: number) => PL + passo * (k + 0.5), sy = (v: number) => PT + (GH - PT - PB) * (1 - v / topo);
  const marcas = [...new Set([0, 0.25, 0.5, 0.75, 1].map(f => Math.round(topo * f)))], bw = Math.min(26, passo * 0.6);
  /* tempo e fabricante */
  const { anal, esper } = tempos(concl);
  const fabs = porFabricante(concl), mxF = Math.max(1, ...fabs.map(x => x[2]));
  const segF: ['nao' | 'parc' | 'lib' | 'pen', string, string][] = [['nao', '#b71c1c', 'Não liberado'], ['parc', '#c98a00', 'Com restrição'], ['lib', '#1b7a43', 'Liberado'], ['pen', '#8a958f', 'Análise pendente']];
  /* andamento */
  const cel = (l: SiloCad[], calor: boolean) => {
    if (!l.length) return <Text style={{ color: cor.mute }}>—</Text>;
    const f = l.filter(c => stCad(c) === 'con').length, pc = f / l.length;
    if (calor) return <View style={{ backgroundColor: corFaixa(pc), borderRadius: 8, paddingVertical: 6, paddingHorizontal: 4, minWidth: 60, alignItems: 'center' }}><Text style={{ color: '#fff', fontWeight: '800' }}>{f}/{l.length}</Text><Text style={{ color: '#fff', fontSize: 11 }}>{Math.round(pc * 100)}%</Text></View>;
    const st = l.map(stCad), c = f === l.length ? cor.ok : f || st.includes('and') ? '#b87800' : cor.c1;
    return <Text style={{ fontWeight: '800', color: c }}>{f}/{l.length}</Text>;
  };
  const cadR = cad.filter(c => !stReg || regDe(S, c.cod) === stReg);
  const cods = [...new Set(cadR.map(c => c.cod))].sort((a, b) => (parseInt(a) || 0) - (parseInt(b) || 0));
  const linhaFM = (nome: string, l: SiloCad[], calor: boolean) => [nome as React.ReactNode].concat(FM.map(k => cel(l.filter(c => formaDe(c) === k), calor)), [cel(l, calor)]);
  const LARG = [150, 80, 80, 80, 80];

  return (
    <Tela>
      <Text style={T.h1}>Estatísticas</Text>
      <Text style={T.mute}>Levantamentos salvos neste aparelho.</Text>
      <Botao t="📄 Gerar relatório (PDF)" tipo="pri" onPress={() => void pdf()} carregando={gerando} />

      <Card>
        <Text style={T.h2}>Silos inspecionados por tipo de unidade</Text>
        <Text style={T.mute}>Quantos silos já foram concluídos, do total cadastrado, nas unidades armazenadoras e de transbordo.</Text>
        {cov.map(x => <View key={x.t} style={{ gap: 4 }}><Text style={T.mute}>{x.t}</Text><Text style={{ fontSize: 22, fontWeight: '800' }}>{x.f}<Text style={[T.mute, { fontSize: 16 }]}> / {x.tot}</Text></Text><Barra v={x.tot ? x.f / x.tot : 0} /></View>)}
      </Card>

      <Card>
        <Text style={T.h2}>10 silos mais críticos ainda pendentes</Text>
        <Text style={T.mute}>A prioridade vai de 0 a 100 pontos: formato até 45 (elevado metálico 45; elevado de concreto 30; plano e melita 15), idade até 40 (o mais antigo da base 40, o mais novo 0) e não vistoriado 15 (vistoriado 0). As faixas seguem o ranking: os silos em ordem de pontos (no empate, maior capacidade primeiro) são divididos em 5 grupos iguais. Vai de P1 (mais crítico) a P5 (menos crítico).</Text>
        <Kpi t="Pendentes de prioridade 1" n={nAlta} c={cor.c1} />
        {top10.length ? <Tabela cab={['#', 'Unidade', 'Regional', 'TAG', 'Modelo', 'Ano fab.', 'Idade', 'Prioridade']} larg={[36, 150, 90, 80, 110, 60, 70, 80]}
          linhas={top10.map(({ c, p }, k) => [<Text key="n" style={{ fontWeight: '800' }}>{k + 1}º</Text>, unDoCod(S, c.cod), regDe(S, c.cod) || '—', <Text key="t" style={{ fontWeight: '800' }}>{c.tag}</Text>, c.modelo || formaDe(c), c.ano || '—', p.idade != null ? p.idade + ' anos' : '—', <Pill key="p" t={p.t} c={p.cor} />])} /> : <Text style={T.mute}>Nenhum silo pendente.</Text>}
      </Card>

      <Card>
        <Text style={T.h2}>Resultado da análise</Text>
        <Text style={T.mute}>Silos concluídos pela unidade, pelo resultado da análise da manutenção.</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
          <Svg width={170} height={170} viewBox="0 0 180 180">
            {fatias}
            <SvgText x={90} y={92} textAnchor="middle" fontSize={28} fontWeight="800" fill={cor.txt}>{totD}</SvgText>
            <SvgText x={90} y={110} textAnchor="middle" fontSize={11} fill={cor.mute}>concluídos</SvgText>
          </Svg>
          <View style={{ gap: 6 }}>{dados.map(d => <View key={d[0]} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: d[2] }} /><Text>{d[0]}</Text><Text style={{ fontWeight: '800' }}>{d[1]}</Text><Text style={T.mute}>{totD ? Math.round(100 * d[1] / totD) + '%' : ''}</Text></View>)}</View>
        </View>
      </Card>

      <Card>
        <Text style={T.h2}>Evolução semanal</Text>
        <Text style={T.mute}>Barras: silos concluídos em cada semana. Linha: total acumulado. Meta: os {meta} silos do cadastro.</Text>
        <Svg width="100%" height={GH * 0.66} viewBox={`0 0 ${GW} ${GH}`}>
          {marcas.map(v => [<Line key={'l' + v} x1={PL} x2={GW - PR} y1={sy(v)} y2={sy(v)} stroke={cor.txt} opacity={0.12} />, <SvgText key={'t' + v} x={PL - 6} y={sy(v) + 4} textAnchor="end" fontSize={10} fill={cor.mute}>{v}</SvgText>])}
          {porSem.map((v, k) => (v ? <Rect key={'b' + k} x={sx(k) - bw / 2} y={sy(v)} width={bw} height={sy(0) - sy(v)} rx={3} fill="#c98a00" opacity={0.85} /> : null))}
          <Polyline points={acum.map((v, k) => (v == null ? '' : sx(k) + ',' + sy(v))).filter(Boolean).join(' ')} fill="none" stroke={cor.brand} strokeWidth={3} strokeLinejoin="round" />
          {acum.map((v, k) => (v == null ? null : [<Circle key={'c' + k} cx={sx(k)} cy={sy(v)} r={3.5} fill={cor.brand} />, v && (k === n - 1 || acum[k + 1] == null || v !== acum[k - 1]) ? <SvgText key={'v' + k} x={sx(k)} y={sy(v) - 8} textAnchor="middle" fontSize={11} fontWeight="700" fill={cor.txt}>{v}</SvgText> : null]))}
          {sem.map((w, k) => (k % Math.ceil(n / 8) === 0 || k === n - 1 ? <SvgText key={'d' + k} x={sx(k)} y={GH - 8} textAnchor="middle" fontSize={10} fill={cor.mute}>{w.slice(8, 10) + '/' + w.slice(5, 7)}</SvgText> : null))}
        </Svg>
        <View style={{ flexDirection: 'row', gap: 14, flexWrap: 'wrap' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><View style={{ width: 11, height: 11, borderRadius: 3, backgroundColor: '#c98a00' }} /><Text style={T.mute}>Concluídos na semana</Text></View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><View style={{ width: 14, height: 3, backgroundColor: cor.brand }} /><Text style={T.mute}>Acumulado</Text></View>
        </View>
        <Text style={T.p}><Text style={{ fontWeight: '800' }}>{total}</Text> de {meta} concluídos ({Math.round(100 * total / meta)}% da meta). Faltam {meta - total}.</Text>
      </Card>

      <Card>
        <Text style={T.h2}>Tempo de análise</Text>
        <Text style={T.mute}>Dias entre a unidade concluir o levantamento e a manutenção registrar a análise.</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Kpi t="Tempo médio" n={fmtD(media(anal)) + ' dia(s)'} sub={anal.length + ' silo(s) analisado(s)'} />
          <Kpi t="Maior tempo" n={(anal.length ? Math.max(...anal) : '—') + ' dia(s)'} sub="entre os analisados" />
          <Kpi t="Aguardando análise" n={esper.length} c={esper.length ? '#d35400' : undefined} sub="silo(s) concluído(s)" />
          <Kpi t="Espera média atual" n={fmtD(media(esper)) + ' dia(s)'} c={(media(esper) || 0) > 7 ? cor.c1 : undefined} sub="dos que aguardam" />
        </View>
      </Card>

      <Card>
        <Text style={T.h2}>Resultado por fabricante</Text>
        <Text style={T.mute}>Silos concluídos de cada fabricante, pelo resultado da análise. Os com mais restrições aparecem primeiro.</Text>
        <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap' }}>{segF.map(s => <View key={s[0]} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><View style={{ width: 11, height: 11, borderRadius: 3, backgroundColor: s[1] }} /><Text style={T.mute}>{s[2]}</Text></View>)}</View>
        {fabs.length ? fabs.map(([f, q, t]) => (
          <View key={f} style={{ gap: 3 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={{ fontSize: 13 }}>{f}</Text><Text style={{ fontWeight: '800', fontSize: 13 }}>{t}</Text></View>
            <View style={{ flexDirection: 'row', height: 14, borderRadius: 7, overflow: 'hidden', backgroundColor: cor.line }}>{segF.map(s => (q[s[0]] ? <View key={s[0]} style={{ width: `${100 * q[s[0]] / mxF}%`, backgroundColor: s[1] }} /> : null))}</View>
          </View>
        )) : <Text style={T.mute}>Nenhum silo concluído ainda.</Text>}
      </Card>

      <Card>
        <Text style={T.h2}>Andamento por regional</Text>
        <Text style={T.mute}>Silos concluídos / silos cadastrados. A cor vai do vermelho (nada concluído) ao verde (tudo concluído).</Text>
        <Tabela cab={['Regional', 'Fundo plano', 'Elevado', 'Melita', 'Total']} larg={[110, 80, 80, 80, 80]} linhas={REGS(S).map(r => linhaFM(r, cad.filter(c => regDe(S, c.cod) === r), true)).concat([linhaFM('Total', cad, true)])} />
      </Card>

      <Card>
        <Text style={T.h2}>Andamento por unidade</Text>
        <Seletor valor={stReg} onChange={setStReg} opcoes={[['', 'Todas as regionais'] as [string, string]].concat(REGS(S).map(r => [r, r]))} />
        <Text style={T.mute}>Silos concluídos / silos cadastrados. <Text style={{ color: cor.c1, fontWeight: '700' }}>Vermelho</Text>: nenhum iniciado. <Text style={{ color: '#b87800', fontWeight: '700' }}>Amarelo</Text>: em andamento. <Text style={{ color: cor.ok, fontWeight: '700' }}>Verde</Text>: todos concluídos.</Text>
        <Tabela cab={['Unidade', 'Fundo plano', 'Elevado', 'Melita', 'Total']} larg={LARG} linhas={cods.map(cod => linhaFM(unDoCod(S, cod), cadR.filter(c => c.cod === cod), false)).concat(cods.length ? [linhaFM('Total', cadR, false)] : [])} />
      </Card>
    </Tela>
  );
}
