/* Dados da inspeção, silo(s) e finalização. */
import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { faltando, fmtData, nFotos, nPontos, resumoSilo, semEvid, semSit, situacao, stInsp } from '../../../lib/model';
import { atualizar, finalizar, useApp } from '../../../lib/store';
import { Barra, Botao, Campo, Card, Pill, Status, T, Tela, cor } from '../../../ui/kit';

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
  const i = useApp(e => e.insps[id]);
  if (!i) return <Tela><Text style={T.p}>Inspeção não encontrada neste aparelho.</Text></Tela>;
  const ro = i.status === 'finalizada', st = stInsp(i);
  const up = (fn: Parameters<typeof atualizar>[1]) => atualizar(id, fn);

  const tentarFinalizar = () => {
    const falta = faltando(i);
    if (falta.length) return Alert.alert('Falta preencher', 'Para finalizar, preencha: ' + falta.join(', ') + '.');
    const pend = i.silos.flatMap(x => semSit(x));
    if (pend.length) return Alert.alert('Pontos sem situação', 'Ainda falta marcar a situação de ' + pend.length + ' ponto(s): ' + pend.map(x => x.it.t).join('; ') + '.');
    const sev = i.silos.flatMap(x => semEvid(x).map(y => ({ ...y, sl: x.nome })));
    if (sev.length) return Alert.alert('Falta evidência', 'Ponto(s) marcado(s) como Não conforme ou Atenção imediata precisam de pelo menos uma foto ou uma descrição: ' + sev.map(x => (i.silos.length > 1 ? x.sl + ' - ' : '') + x.it.t).join('; ') + '.');
    Alert.alert('Finalizar levantamento?', 'O levantamento vai para a manutenção avaliar. Depois disso você não poderá mais alterar.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Finalizar', onPress: () => finalizar(id) },
    ]);
  };

  return (
    <Tela>
      <Stack.Screen options={{ title: i.num || 'Inspeção' }} />
      <Status />
      {ro ? <Card style={{ borderColor: cor.ok }}><Text style={T.p}><Text style={T.b}>Concluído. </Text>O levantamento foi enviado para a manutenção e não pode mais ser alterado.{i.finalizadoEm ? ' Finalizado em ' + fmtData(i.finalizadoEm) + '.' : ''}</Text></Card> : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={[T.h2, { flex: 1 }]}>{i.num || 'Número a receber'}</Text>
        <Pill t={st.t} c={st.c} />
      </View>
      <Card>
        <Campo rotulo="Unidade" value={i.unidade} editable={false} />
        <DataCampo iso={i.data} editable={!ro} onChange={v => up(x => { x.data = v; })} />
        <Campo rotulo="Nome completo *" value={i.inspetor} onChangeText={v => up(x => { x.inspetor = v; })} autoComplete="name" editable={!ro} />
        <Campo rotulo="E-mail *" value={i.email} onChangeText={v => up(x => { x.email = v; })} keyboardType="email-address" autoCapitalize="none" editable={!ro} />
        <Text style={T.mute}>* Campos obrigatórios.</Text>
      </Card>
      <Text style={T.h2}>Silo</Text>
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
      {!ro ? (
        <Card style={{ borderColor: cor.ok }}>
          <Text style={T.h2}>Finalizar levantamento</Text>
          <Text style={T.mute}>Quando terminar, finalize. O levantamento vai para a manutenção avaliar e não poderá mais ser alterado por você.</Text>
          <Botao t="Finalizar levantamento" tipo="pri" onPress={tentarFinalizar} disabled={!i.silos.length} />
        </Card>
      ) : null}
    </Tela>
  );
}
