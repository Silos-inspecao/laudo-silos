/* Dados da inspeção, silo(s) e finalização (igual ao site). */
import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { cadDesc, codDe, faltando, fmtData, isAdm, nFotos, nPontos, resumoSilo, semEvid, semSit, siloDoCad, situacao, stInsp, tipoUnidDe, unNome, REGS } from '../../../lib/model';
import { atualizar, excluirInspecao, finalizar, mudarLocal, useApp } from '../../../lib/store';
import { Barra, Botao, Campo, Card, confirmar, Pill, Seletor, Status, T, Tela, cor } from '../../../ui/kit';

function DataCampo({ iso, onChange, editable }: { iso: string; onChange: (iso: string) => void; editable: boolean }) {
  const [txt, setTxt] = useState(fmtData(iso));
  const mudar = (v: string) => {
    const d = v.replace(/\D/g, '').slice(0, 8);
    const f = d.length > 4 ? d.slice(0, 2) + '/' + d.slice(2, 4) + '/' + d.slice(4) : d.length > 2 ? d.slice(0, 2) + '/' + d.slice(2) : d;
    setTxt(f);
    if (d.length === 8) { const dt = new Date(+d.slice(4), +d.slice(2, 4) - 1, +d.slice(0, 2)); if (dt.getDate() === +d.slice(0, 2)) onChange(d.slice(4) + '-' + d.slice(2, 4) + '-' + d.slice(0, 2)); }
  };
  return <Campo rotulo="Data *" value={txt} onChangeText={mudar} keyboardType="number-pad" placeholder="DD/MM/AAAA" editable={editable} />;
}

export default function Inspecao() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const i = useApp(e => e.insps[id]), S = useApp(e => e.S), me = useApp(e => e.me);
  if (!i || i.deleted) return <Tela><Text style={T.p}>Inspeção não encontrada neste aparelho.</Text></Tela>;
  const adm = isAdm(me), fin = i.status === 'finalizada', ro = fin && !adm, st = stInsp(i);
  const up = (fn: Parameters<typeof atualizar>[1]) => atualizar(id, fn);
  const uns = S.unidades || [];
  const lista = uns.filter(u => !i.regional || u.reg === i.regional).map(unNome).sort((a, b) => parseInt(a) - parseInt(b));
  const outra = !!i.unidOutra || (!!i.unidade && !uns.some(u => unNome(u) === i.unidade));
  const cod = codDe(i.unidade), tipoU = tipoUnidDe(S, cod);
  const cadUni = (S.silosCad || []).filter(c => c.cod === cod).sort((a, b) => (a.ord || 0) - (b.ord || 0));

  const tentarFinalizar = async () => {
    const falta = faltando(i);
    if (falta.length) return Alert.alert('Falta preencher', 'Para finalizar, preencha: ' + falta.join(', ') + '.');
    const pend = i.silos.flatMap(x => semSit(x));
    if (pend.length) { const secs = [...new Set(pend.map(x => x.sec))]; return Alert.alert('Pontos sem situação', 'Ainda falta marcar a situação de ' + pend.length + ' ponto(s): ' + pend.map(x => x.it.t).join('; ') + '. Complete ' + secs.join(', ') + ' para poder finalizar.'); }
    const sev = i.silos.flatMap(x => semEvid(x).map(y => ({ ...y, sl: x.nome })));
    if (sev.length) return Alert.alert('Falta evidência', 'Ponto(s) marcado(s) como Não conforme ou Atenção imediata precisam de pelo menos uma foto ou uma descrição: ' + sev.map(x => (i.silos.length > 1 ? x.sl + ' - ' : '') + x.it.t).join('; ') + '. Complete para poder finalizar.');
    if (await confirmar('Finalizar levantamento?', 'Finalizar o levantamento e enviar para a manutenção avaliar? Depois disso você não poderá mais alterar.', 'Finalizar')) { finalizar(id); Alert.alert('Levantamento finalizado.'); }
  };
  const reiniciar = async () => {
    const tags = (i.silos || []).map(x => x.tag).filter(Boolean).join(', ') || 'o silo';
    if (!(await confirmar('Reiniciar inspeção', 'Reiniciar a inspeção ' + (i.num || '') + '? Ela será apagada, com todas as fotos, e ' + tags + ' volta para Pendente. Isso não pode ser desfeito.', 'Reiniciar', true))) return;
    excluirInspecao(id); router.back(); Alert.alert('Inspeção reiniciada. O silo voltou para Pendente.');
  };

  return (
    <Tela>
      <Stack.Screen options={{ title: i.silos[0] ? i.unidade || 'Inspeção' : 'Nova inspeção' }} />
      <Status />
      {adm ? (
        <Card style={{ borderColor: cor.c1, borderStyle: 'dashed' }}>
          <Text style={{ color: cor.c1, fontWeight: '700' }}>Só manutenção</Text>
          <Text style={T.mute}>Iniciou por engano? Reinicie: a inspeção é apagada e o silo volta para Pendente.</Text>
          <Botao t="🗑 Reiniciar inspeção" tipo="perigo" onPress={() => void reiniciar()} />
        </Card>
      ) : null}
      {fin ? <Card style={{ borderColor: cor.ok }}><Text style={T.p}><Text style={T.b}>{st.t}. </Text>{adm ? 'Abra o silo para registrar a análise da manutenção.' : 'O levantamento foi enviado para a manutenção e não pode mais ser alterado.'}{i.finalizadoEm ? ' Finalizado em ' + fmtData(i.finalizadoEm) + '.' : ''}</Text></Card> : null}
      <Card>
        <Seletor rotulo="Regional" disabled={ro} valor={i.regional || ''} opcoes={[['', 'Todas as regionais'] as [string, string]].concat(REGS(S).map(r => [r, r]))}
          onChange={v => up(x => { x.regional = v; if (x.unidade && !x.unidOutra && !uns.some(u => unNome(u) === x.unidade && (!v || u.reg === v))) x.unidade = ''; })} />
        <Seletor rotulo="Unidade" disabled={ro} busca valor={outra ? '__outra' : i.unidade} opcoes={[['', 'Selecione a unidade'] as [string, string]].concat(lista.map(u => [u, u]), [['__outra', 'Outra (digitar)']])}
          onChange={v => up(x => { if (v === '__outra') { x.unidOutra = true; if (uns.some(u => unNome(u) === x.unidade)) x.unidade = ''; } else { x.unidOutra = false; x.unidade = v; const u = uns.find(y => unNome(y) === v); if (u && u.reg) x.regional = u.reg; } })} />
        {outra ? <Campo rotulo="Nome da unidade" value={i.unidade} onChangeText={v => up(x => { x.unidade = v; })} placeholder="Digite a unidade" editable={!ro} /> : null}
        {tipoU ? <Text style={T.mute}>Tipo da unidade: <Text style={{ fontWeight: '700' }}>{tipoU}</Text></Text> : null}
        <DataCampo iso={i.data} editable={!ro} onChange={v => up(x => { x.data = v; })} />
        <Campo rotulo="Nome completo *" value={i.inspetor} onChangeText={v => { up(x => { x.inspetor = v; }); if (!adm) void mudarLocal('inspetor', v); }} autoComplete="name" placeholder="Seu nome completo" editable={!ro} />
        <Campo rotulo="E-mail *" value={i.email} onChangeText={v => up(x => { x.email = v; })} keyboardType="email-address" autoCapitalize="none" placeholder="seu.nome@cocamar.com.br" editable={!ro} />
        <Text style={T.mute}>* Campos obrigatórios.</Text>
      </Card>
      {i.num ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Text style={[T.h2, { color: cor.brand }]}>{i.num}</Text><Pill t={st.t} c={st.c} /></View> : null}
      <Text style={[T.h2, { marginTop: 6 }]}>Silo</Text>
      {!i.silos.length ? (
        !cod && !i.unidade ? <Card><Text style={T.mute}>Escolha a unidade acima para ver os silos dela.</Text></Card> : (
          <>
            <Text style={T.mute}>{cadUni.length ? 'Toque no silo que vai inspecionar. Os dados já cadastrados vêm preenchidos.' : 'Esta unidade ainda não tem silos cadastrados.'}</Text>
            {cadUni.map(c => (
              <Pressable key={c.id} disabled={ro} onPress={() => { const n = siloDoCad(c); up(x => { x.silos = [n]; }); router.push(`/insp/${id}/${n.id}`); }} style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
                <Card><Text style={[T.b, { fontSize: 17 }]}>{c.tag || 'Silo ' + (c.ord || '') + ' (sem TAG)'}</Text><Text style={T.mute}>{cadDesc(c) || 'Sem dados'}</Text>
                  {c.vist || c.reforma ? <Text style={{ fontSize: 13 }}>{[c.vist ? 'Vistoriado: ' + c.vist : '', c.reforma ? 'Reforma prevista: ' + c.reforma : ''].filter(Boolean).join(' · ')}</Text> : null}</Card>
              </Pressable>
            ))}
          </>
        )
      ) : null}
      {i.silos.map(s => {
        const n = resumoSilo(s), tot = nPontos(s), sit = situacao(s);
        return (
          <Pressable key={s.id} onPress={() => router.push(`/insp/${id}/${s.id}`)} style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
            <Card>
              <Text style={[T.h1, { fontSize: 20 }]}>{s.nome}</Text>
              <Text style={T.mute}>{n.feitos} de {tot} pontos · {nFotos(s)} foto(s)</Text>
              <Barra v={tot ? n.feitos / tot : 0} />
              <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                <Pill t={sit.t} c={sit.c} />
                {n.ur ? <Pill t={n.ur + ' urgente'} c="#b71c1c" /> : null}
                {n.pr ? <Pill t={n.pr + ' com problema'} c="#d35400" /> : null}
              </View>
              <Text style={{ color: cor.brand, fontWeight: '700' }}>Abrir o silo ›</Text>
            </Card>
          </Pressable>
        );
      })}
      {i.silos.length === 1 && !fin && !resumoSilo(i.silos[0]).feitos ? <Botao t="Trocar silo" onPress={() => up(x => { x.silos = []; })} style={{ alignSelf: 'flex-start' }} /> : null}
      {!fin ? (
        <Card style={{ borderColor: cor.ok }}>
          <Text style={T.h2}>Finalizar levantamento</Text>
          <Text style={T.mute}>Quando terminar todos os silos, finalize. O levantamento vai para a manutenção avaliar e não poderá mais ser alterado por você.</Text>
          <Botao t="Finalizar levantamento" tipo="pri" onPress={() => void tentarFinalizar()} disabled={!i.silos.length} />
        </Card>
      ) : adm ? <Botao t="Reabrir para o usuário editar" onPress={async () => { if (await confirmar('Reabrir', 'Reabrir este levantamento para o usuário voltar a editar?', 'Reabrir')) up(x => { x.status = 'aberta'; }); }} /> : null}
    </Tela>
  );
}
