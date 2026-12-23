/* Estatísticas (tela e relatório em PDF): mesmas contas do app web. */
import { jsPDF } from 'jspdf';
import { LOGO_PDF } from './logoPdf';
import { ehDoCad, ehVist, fmtData, hojeISO, PRI_COR, prioridades, regDe, REGS, unDoCod, type Insp, type Prio, type Settings, type Silo, type SiloCad, type Usuario } from './model';
import { formaDe } from './roteiro';
import { clean, hex } from './pdf';

export const FM = ['Plano', 'Elevado', 'Melita'];
export type Concl = { c: SiloCad; i: Insp; sl: Silo };

export function base(S: Settings, insps: Record<string, Insp>) {
  const all = Object.values(insps).filter(i => !i.deleted && i.kind === 'insp2');
  const cad = S.silosCad || [];
  const stMap = new Map<string, 'con' | 'and' | 'pen'>();
  cad.forEach(c => { const l = all.filter(i => (i.silos || []).some(sl => ehDoCad(S, i, sl, c))); stMap.set(c.id, l.some(i => i.status === 'finalizada') ? 'con' : l.length ? 'and' : 'pen'); });
  const stCad = (c: SiloCad) => stMap.get(c.id) || 'pen';
  const concl: Concl[] = cad.map(c => { const i = all.find(x => x.status === 'finalizada' && (x.silos || []).some(sl => ehDoCad(S, x, sl, c))); return i ? { c, i, sl: i.silos.find(sl => ehDoCad(S, i, sl, c))! } : null; }).filter((x): x is Concl => !!x);
  const pr = prioridades(cad);
  return { all, cad, stCad, concl, pr };
}
export const dias = (a: string, b: string) => Math.max(0, Math.round((new Date(b + 'T12:00:00').getTime() - new Date(a + 'T12:00:00').getTime()) / 864e5));
export const fabDe = (sl: Silo) => (sl.fab === 'Outro' ? String(sl.fabOutro || '').trim() || 'Outro' : sl.fab || 'Não informado');
export function porFabricante(concl: Concl[]) {
  const porFab: Record<string, { lib: number; parc: number; nao: number; pen: number }> = {};
  concl.forEach(x => { const f = fabDe(x.sl); porFab[f] = porFab[f] || { lib: 0, parc: 0, nao: 0, pen: 0 }; porFab[f][(x.sl.parecer || 'pen') as 'lib']++; });
  return Object.entries(porFab).map(([f, n]) => [f, n, n.lib + n.parc + n.nao + n.pen] as const).sort((a, b) => (b[1].nao + b[1].parc) - (a[1].nao + a[1].parc) || b[2] - a[2]);
}
export function tempos(concl: Concl[]) {
  const anal = concl.filter(x => x.sl.parecer && x.sl.parecerEm && x.i.finalizadoEm).map(x => dias(x.i.finalizadoEm!, x.sl.parecerEm!));
  const esper = concl.filter(x => !x.sl.parecer && x.i.finalizadoEm).map(x => dias(x.i.finalizadoEm!, hojeISO()));
  return { anal, esper };
}
export const media = (l: number[]) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : null);
export const fmtD = (v: number | null) => (v == null ? '—' : (Math.round(v * 10) / 10).toString().replace('.', ','));
/** semanas desde 07/12/2026: concluídos por semana e acumulado */
export function semanal(concl: Concl[]) {
  const seg = (d: string) => { const x = new Date(d + 'T12:00:00'); const k = (x.getDay() + 6) % 7; x.setDate(x.getDate() - k); return x.toISOString().slice(0, 10); };
  const hoje = seg(hojeISO()); const datas = concl.map(x => seg(x.i.finalizadoEm || x.i.data || hojeISO())).sort();
  const ini = '2026-12-07'; let fim = hoje; { const m = new Date(ini + 'T12:00:00'); m.setDate(m.getDate() + 7 * 5); const m5 = m.toISOString().slice(0, 10); if (m5 > fim) fim = m5; }
  const sem: string[] = []; for (let d = new Date(ini + 'T12:00:00'); d.toISOString().slice(0, 10) <= fim; d.setDate(d.getDate() + 7)) sem.push(d.toISOString().slice(0, 10));
  const acum = sem.map(w => (w > hoje ? null : datas.filter(x => x <= w).length)), porSem = sem.map(w => datas.filter(x => x === w).length);
  return { sem, acum, porSem, total: datas.length };
}

/* ---------- relatório em PDF ---------- */
type RGB = [number, number, number];
type Cel = { t: unknown; fill?: RGB; col?: RGB; b?: boolean };
export function gerarRelStats(S: Settings, insps: Record<string, Insp>, stReg: string, me: Usuario | null): Uint8Array {
  const B = base(S, insps), cad = B.cad.filter(c => !stReg || regDe(S, c.cod) === stReg);
  const st = new Map(cad.map(c => [c.id, B.stCad(c)]));
  const concl = B.concl.filter(x => cad.includes(x.c));
  const pr = new Map<string, Prio>(cad.map(c => [c.id, B.pr.get(c.id)!]));
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  const L = 15, RX = 195, W = RX - L, TOP = 30, BOT = 278;
  const BR: RGB = [22, 108, 71], GR: RGB = [95, 105, 100], INK: RGB = [25, 30, 28], LN: RGB = [214, 220, 216];
  const font = (sz: number, s?: string, col?: RGB) => { doc.setFont('helvetica', s || 'normal'); doc.setFontSize(sz); doc.setTextColor(...(col || INK)); };
  let y = TOP;
  const ensure = (h: number) => { if (y + h > BOT) { doc.addPage(); y = TOP; return true; } return false; };
  const pct = (a: number, b: number) => (b ? Math.round(100 * a / b) + '%' : '-');
  const titulo = (t: string, sub?: string) => { ensure(22); y += 3; font(14, 'bold', BR); doc.text(clean(t), L, y + 5); y += 8; if (sub) { font(9, 'normal', GR); const ls = doc.splitTextToSize(clean(sub), W) as string[]; doc.text(ls, L, y + 3.5); y += ls.length * 4.2 + 1; } y += 2; };
  const hsl = (p: number): RGB => { const h = p * 120 / 360, s = 0.62, l = 0.4; const f = (n: number) => { const k = (n + h * 12) % 12, a = s * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); }; return [f(0), f(8), f(4)]; };
  type Col = { t: string; w: number; al?: 'c' };
  function tabela(cols: Col[], rows: (string | number | Cel)[][], o: { rh?: number; total?: boolean } = {}) {
    const rh = o.rh || 6.2, ws = cols.map(c => c.w * W);
    const cab = () => { doc.setFillColor(...BR); doc.rect(L, y, W, rh, 'F'); font(8, 'bold', [255, 255, 255]); let x = L; cols.forEach((c, k) => { doc.text(clean(c.t), c.al === 'c' ? x + ws[k] / 2 : x + 1.8, y + rh * 0.68, { align: c.al === 'c' ? 'center' : 'left' }); x += ws[k]; }); y += rh; };
    ensure(rh * 3); cab();
    rows.forEach((r, ri) => {
      const tot = o.total && ri === rows.length - 1;
      if (ensure(rh)) cab();
      if (ri % 2 && !tot) { doc.setFillColor(244, 247, 245); doc.rect(L, y, W, rh, 'F'); }
      let x = L;
      r.forEach((v, k) => {
        const cel: Cel = v && typeof v === 'object' ? v : { t: v }, c = cols[k];
        if (cel.fill) { doc.setFillColor(...cel.fill); doc.roundedRect(x + 0.6, y + 0.5, ws[k] - 1.2, rh - 1, 1, 1, 'F'); }
        font(8.2, cel.b || tot ? 'bold' : 'normal', cel.col || INK);
        let t = clean(cel.t); while (t.length > 2 && doc.getTextWidth(t) > ws[k] - 3) t = t.slice(0, -2);
        if (t !== clean(cel.t)) t = t.slice(0, -1) + '.';
        doc.text(t, c.al === 'c' ? x + ws[k] / 2 : x + 1.8, y + rh * 0.68, { align: c.al === 'c' ? 'center' : 'left' });
        x += ws[k];
      });
      doc.setDrawColor(...LN); doc.setLineWidth(0.2); doc.line(L, y + rh, RX, y + rh); y += rh;
    });
    y += 4;
  }
  const kpis = (list: [string, string, RGB?][]) => { const n = list.length, g = 3, w = (W - g * (n - 1)) / n, h = 20; ensure(h + 4); list.forEach(([v, t, col], k) => { const x = L + k * (w + g); doc.setDrawColor(...LN); doc.setLineWidth(0.3); doc.setFillColor(248, 250, 249); doc.roundedRect(x, y, w, h, 2, 2, 'FD'); font(17, 'bold', col || INK); doc.text(clean(v), x + w / 2, y + 10, { align: 'center' }); font(7.5, 'normal', GR); doc.text(doc.splitTextToSize(clean(t), w - 4), x + w / 2, y + 15, { align: 'center' }); }); y += h + 5; };
  const barra = (partes: [number, RGB][], tot: number, h = 7) => { ensure(h + 2); let x = L; doc.setFillColor(...LN); doc.roundedRect(L, y, W, h, 1.5, 1.5, 'F'); partes.forEach(([v, c]) => { if (!v || !tot) return; const w = W * v / tot; doc.setFillColor(...c); doc.rect(x, y, w, h, 'F'); x += w; }); y += h + 3; };
  const legenda = (itens: [string, RGB][]) => { ensure(6); let x = L; itens.forEach(([t, c]) => { doc.setFillColor(...c); doc.rect(x, y, 3, 3, 'F'); font(8, 'normal', INK); doc.text(clean(t), x + 4.5, y + 2.6); x += doc.getTextWidth(clean(t)) + 11; }); y += 7; };

  /* 1. capa e resumo */
  const nT = cad.length, nCon = cad.filter(c => st.get(c.id) === 'con').length, nAnd = cad.filter(c => st.get(c.id) === 'and').length, nPen = nT - nCon - nAnd, nVis = cad.filter(ehVist).length;
  const nLib = concl.filter(x => x.sl.parecer === 'lib').length, nParc = concl.filter(x => x.sl.parecer === 'parc').length, nNao = concl.filter(x => x.sl.parecer === 'nao').length, nSem = concl.length - nLib - nParc - nNao;
  font(20, 'bold', BR); doc.text('Relatório de inspeção de silos', L, y + 8); y += 13;
  font(10.5, 'normal', GR); doc.text(clean((stReg || 'Todas as regionais') + ' · situação em ' + fmtData(hojeISO())), L, y + 3); y += 10;
  kpis([[String(nT), 'silos cadastrados'], [String(nCon), 'concluídos (' + pct(nCon, nT) + ' da meta)', BR], [String(nAnd), 'em andamento', hex('#b87800')], [String(nPen), 'pendentes', hex('#b71c1c')]]);
  kpis([[String(nVis), 'vistoriados'], [String(nLib), 'liberados', hex('#1b7a43')], [String(nParc), 'liberados com restrição', hex('#b87800')], [String(nNao), 'não liberados', hex('#b71c1c')]]);
  font(9, 'bold', INK); doc.text('Andamento geral: ' + nCon + ' de ' + nT + ' silos concluídos', L, y + 3); y += 5;
  barra([[nCon, hex('#1b7a43')], [nAnd, hex('#c98a00')]], nT, 8);
  legenda([['Concluídos', hex('#1b7a43')], ['Em andamento', hex('#c98a00')], ['Pendentes', LN]]);

  /* 2. andamento */
  const hcel = (l: SiloCad[]): Cel => { if (!l.length) return { t: '-', col: GR }; const f = l.filter(c => st.get(c.id) === 'con').length, p = f / l.length; return { t: f + '/' + l.length + '  ' + Math.round(p * 100) + '%', fill: hsl(p), col: [255, 255, 255], b: true }; };
  const linhaFM = (nome: string, l: SiloCad[]) => [nome as string | Cel].concat(FM.map(k => hcel(l.filter(c => formaDe(c) === k)))).concat([hcel(l)]);
  const colsFM = (n: string): Col[] => [{ t: n, w: 0.32 }, { t: 'Fundo plano', w: 0.17, al: 'c' }, { t: 'Elevado', w: 0.17, al: 'c' }, { t: 'Melita', w: 0.17, al: 'c' }, { t: 'Total', w: 0.17, al: 'c' }];
  if (!stReg) { titulo('Andamento por regional', 'Silos concluídos / silos cadastrados, por formato. A cor vai do vermelho (nada concluído) ao verde (tudo concluído).'); tabela(colsFM('Regional'), REGS(S).map(r => linhaFM(r, cad.filter(c => regDe(S, c.cod) === r))).filter(r => r.slice(1).some(c => (c as Cel).t !== '-')).concat([linhaFM('Total', cad)]), { total: true, rh: 7 }); }
  const cods = [...new Set(cad.map(c => c.cod))].sort((a, b) => (parseInt(a) || 0) - (parseInt(b) || 0));
  titulo('Andamento por unidade', 'Silos concluídos / silos cadastrados em cada unidade' + (stReg ? ' da ' + stReg : '') + '.');
  tabela(colsFM('Unidade'), cods.map(cod => linhaFM(unDoCod(S, cod), cad.filter(c => c.cod === cod))).concat(cods.length ? [linhaFM('Total', cad)] : []), { total: !!cods.length });

  /* 3. prioridades */
  titulo('Prioridades', 'A prioridade vai de 0 a 100 pontos: formato até 45 (elevado 45; plano e melita 15), idade até 40 e não vistoriado 15. P1 é o mais crítico e P5 o menos crítico.');
  tabela([{ t: 'Prioridade', w: 0.2 }, { t: 'Cadastrados', w: 0.16, al: 'c' }, { t: 'Concluídos', w: 0.16, al: 'c' }, { t: 'Em andamento', w: 0.16, al: 'c' }, { t: 'Pendentes', w: 0.16, al: 'c' }, { t: '% concluído', w: 0.16, al: 'c' }],
    ([1, 2, 3, 4, 5].map(k => { const l = cad.filter(c => (pr.get(c.id) || { k: 0 }).k === k), f = l.filter(c => st.get(c.id) === 'con').length, a = l.filter(c => st.get(c.id) === 'and').length; return [{ t: 'P' + k, b: true, col: hex(PRI_COR[k]) }, l.length, f, a, l.length - f - a, pct(f, l.length)]; }) as (string | number | Cel)[][])
      .concat([[{ t: 'Total' }, nT, nCon, nAnd, nPen, pct(nCon, nT)]]), { total: true });
  const p12 = cad.filter(c => st.get(c.id) !== 'con' && [1, 2].includes((pr.get(c.id) || { k: 0 }).k)).sort((a, b) => (parseInt(a.cod) || 0) - (parseInt(b.cod) || 0) || pr.get(b.id)!.n - pr.get(a.id)!.n);
  titulo('Silos P1 e P2 ainda não concluídos', p12.length + ' silo(s), por unidade, para acompanhamento e cobrança.');
  if (p12.length) tabela([{ t: 'Unidade', w: 0.27 }, { t: 'Regional', w: 0.13 }, { t: 'TAG', w: 0.13 }, { t: 'Modelo', w: 0.17 }, { t: 'Ano', w: 0.08, al: 'c' }, { t: 'Situação', w: 0.13, al: 'c' }, { t: 'Prior.', w: 0.09, al: 'c' }],
    p12.map(c => { const p = pr.get(c.id)!; return [unDoCod(S, c.cod), regDe(S, c.cod) || '-', { t: c.tag, b: true }, c.modelo || formaDe(c), c.ano || '-', st.get(c.id) === 'and' ? 'Em andamento' : 'Pendente', { t: p.t + ' (' + p.n + ')', b: true, col: hex(p.cor) }]; }));
  else { font(9, 'normal', GR); doc.text('Nenhum silo P1 ou P2 pendente.', L, y + 3); y += 8; }

  /* 4. resultado da análise */
  titulo('Resultado da análise', 'Silos concluídos pela unidade, pelo resultado da análise da manutenção.');
  kpis([[String(concl.length), 'concluídos'], [String(nLib) + '  (' + pct(nLib, concl.length) + ')', 'liberados', hex('#1b7a43')], [String(nParc) + '  (' + pct(nParc, concl.length) + ')', 'com restrição', hex('#b87800')], [String(nNao) + '  (' + pct(nNao, concl.length) + ')', 'não liberados', hex('#b71c1c')], [String(nSem), 'análise pendente', GR]]);
  const SEGC: [string, RGB][] = [['Não liberado', hex('#b71c1c')], ['Com restrição', hex('#c98a00')], ['Liberado', hex('#1b7a43')], ['Análise pendente', hex('#8a958f')]];
  barra([[nNao, SEGC[0][1]], [nParc, SEGC[1][1]], [nLib, SEGC[2][1]], [nSem, SEGC[3][1]]], concl.length, 8); legenda(SEGC);
  const fabs = porFabricante(concl);
  titulo('Resultado por fabricante', 'Os fabricantes com mais restrições aparecem primeiro.');
  if (fabs.length) tabela([{ t: 'Fabricante', w: 0.28 }, { t: 'Concluídos', w: 0.12, al: 'c' }, { t: 'Não liberado', w: 0.15, al: 'c' }, { t: 'Com restrição', w: 0.15, al: 'c' }, { t: 'Liberado', w: 0.15, al: 'c' }, { t: 'Pendente', w: 0.15, al: 'c' }],
    fabs.map(([f, n, t]) => [{ t: f, b: true }, t, { t: n.nao, col: n.nao ? hex('#b71c1c') : INK, b: !!n.nao }, { t: n.parc, col: n.parc ? hex('#b87800') : INK, b: !!n.parc }, n.lib, n.pen]));
  else { font(9, 'normal', GR); doc.text('Nenhum silo concluído ainda.', L, y + 3); y += 8; }
  const { anal, esper } = tempos(concl);
  const med = (l: number[]) => (l.length ? (Math.round(10 * l.reduce((a, b) => a + b, 0) / l.length) / 10).toString().replace('.', ',') : '-');
  titulo('Tempo de análise', 'Dias entre a unidade concluir o levantamento e a manutenção registrar a análise.');
  kpis([[med(anal), 'dias em média (' + anal.length + ' analisado(s))'], [anal.length ? String(Math.max(...anal)) : '-', 'maior tempo, em dias'], [String(esper.length), 'aguardando análise', esper.length ? hex('#d35400') : INK], [med(esper), 'dias de espera média atual']]);
  const restr = concl.filter(x => ['nao', 'parc'].includes(x.sl.parecer || '')).sort((a, b) => (a.sl.parecer === 'nao' ? 0 : 1) - (b.sl.parecer === 'nao' ? 0 : 1) || (parseInt(a.c.cod) || 0) - (parseInt(b.c.cod) || 0));
  if (restr.length) { titulo('Silos não liberados ou com restrição', restr.length + ' silo(s).'); tabela([{ t: 'Unidade', w: 0.3 }, { t: 'Regional', w: 0.14 }, { t: 'TAG', w: 0.14 }, { t: 'Modelo', w: 0.18 }, { t: 'Resultado', w: 0.24 }], restr.map(x => [unDoCod(S, x.c.cod), regDe(S, x.c.cod) || '-', { t: x.c.tag, b: true }, x.c.modelo || formaDe(x.c), x.sl.parecer === 'nao' ? { t: 'Não liberado', b: true, col: hex('#b71c1c') } : { t: 'Com restrição', b: true, col: hex('#b87800') }])); }

  /* cabeçalho e rodapé */
  const tot = doc.getNumberOfPages();
  for (let pg = 1; pg <= tot; pg++) {
    doc.setPage(pg); doc.setFillColor(...BR); doc.rect(0, 0, 210, 4, 'F');
    const k = Math.min(40 / LOGO_PDF.w, 13 / LOGO_PDF.h); doc.addImage(LOGO_PDF.data, 'PNG', L, 8, LOGO_PDF.w * k, LOGO_PDF.h * k, 'logo', 'FAST');
    font(10, 'italic', GR); doc.text('Relatório das estatísticas', RX, 13, { align: 'right' }); font(8, 'normal', GR); doc.text(clean((stReg || 'Todas as regionais') + ' - ' + fmtData(hojeISO())), RX, 17.5, { align: 'right' });
    doc.setDrawColor(...BR); doc.setLineWidth(0.5); doc.line(L, 23, RX, 23);
    doc.setDrawColor(...LN); doc.setLineWidth(0.3); doc.line(L, 284, RX, 284);
    font(8, 'normal', GR); doc.text(clean('Gerado em ' + fmtData(hojeISO()) + (me ? ' por ' + (me.nome || me.email) : '')), L, 289); doc.text('Página ' + pg + ' de ' + tot, RX, 289, { align: 'right' });
  }
  return new Uint8Array(doc.output('arraybuffer'));
}
