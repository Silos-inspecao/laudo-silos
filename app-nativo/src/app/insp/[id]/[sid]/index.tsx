/* Ficha do silo e os locais da inspeção. */
import { useState } from 'react';
import { Alert, Pressable, Text, TextInput, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { salvarECompartilhar } from '../../../../lib/arquivos';
import { fmtData, hojeISO, isAdm, type Silo } from '../../../../lib/model';
import { gerarLaudoPDF } from '../../../../lib/pdf';
import { FORMA_D, normEst, OPC, PARECER, pontosDoSilo, formaDe } from '../../../../lib/roteiro';
import { atualizar, useApp } from '../../../../lib/store';
import { Barra, Botao, Campo, Card, confirmar, Status, T, Tela, cor } from '../../../../ui/kit';

function Chips({ opcoes, valor, onChange, disabled }: { opcoes: string[]; valor: string; onChange: (v: string) => void; disabled?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      {opcoes.map(o => {
        const on = o === valor;
        return (
          <Pressable key={o || '-'} disabled={disabled} onPress={() => onChange(o)} style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, borderWidth: 1.5, borderColor: on ? cor.brand : cor.line, backgroundColor: on ? '#e3f1ea' : '#fff', opacity: disabled && !on ? 0.5 : 1 }}>
            <Text style={{ fontWeight: on ? '700' : '500', color: on ? cor.brand : cor.txt }}>{o || 'Não informado'}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function SiloTela() {
  const { id, sid } = useLocalSearchParams<{ id: string; sid: string }>();
  const i = useApp(e => e.insps[id]), S = useApp(e => e.S), me = useApp(e => e.me);
  const [gerando, setGerando] = useState('');
  const s = i?.silos.find(x => x.id === sid);
  if (!i || !s) return <Tela><Text style={T.p}>Silo não encontrado.</Text></Tela>;
  const adm = isAdm(me), fin = i.status === 'finalizada', ro = fin && !adm;
  const idx = i.silos.indexOf(s), ant = i.silos[idx - 1], prox = i.silos[idx + 1];
  const pdf = async () => {
    setGerando('Montando o relatório…');
    try {
      const b = await gerarLaudoPDF(i, [s], S, setGerando);
      const nome = ('Levantamento ' + s.nome + ' ' + (i.unidade || '') + ' ' + fmtData(i.data).replace(/\//g, '-')).replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim() + '.pdf';
      await salvarECompartilhar(nome, b);
    } catch { Alert.alert('PDF', 'Não foi possível gerar o PDF.'); }
    setGerando('');
  };
  const excluir = async () => { if (await confirmar('Excluir', 'Excluir ' + s.nome + ' desta inspeção?', 'Excluir', true)) { router.back(); atualizar(id, x => { x.silos = x.silos.filter(z => z.id !== sid); }); } };
  const up = (fn: (s: Silo) => void) => atualizar(id, x => { const y = x.silos.find(z => z.id === sid); if (y) fn(y); });
  const num = (k: 'diametro' | 'aneis' | 'altura' | 'capacidade', rot: string, ph = '') => (
    <View style={{ flex: 1, minWidth: 140 }}><Campo rotulo={rot} value={String(s[k] || '')} onChangeText={v => up(y => { y[k] = v; })} keyboardType="decimal-pad" placeholder={ph} editable={!ro} /></View>
  );
  const secs = pontosDoSilo(s);
  const nv = ((s.pontos.vista || {}).fotos || []).length;

  return (
    <Tela>
      <Stack.Screen options={{ title: s.nome }} />
      <Status />
      {!ro ? <Botao t="🗑 Excluir" tipo="perigo" onPress={() => void excluir()} style={{ alignSelf: 'flex-end', minHeight: 38 }} /> : null}
      <Card>
        <Text style={T.h2}>Ficha do silo</Text>
        {s.tagFixa ? <Campo rotulo="TAG" value={s.tag} editable={false} /> : (
          <Campo rotulo="TAG * (número depois de SIP-)" value={s.tagNum} keyboardType="number-pad" maxLength={4} editable={!ro}
            onChangeText={v => up(y => { const n = v.replace(/\D/g, '').slice(0, 4); y.tagNum = n; y.tagPre = 'SIP'; y.tag = n ? 'SIP-' + n.padStart(4, '0') : ''; y.nome = y.tag || 'SIP'; })} />
        )}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          <View style={{ flex: 1, minWidth: 140 }}><Campo rotulo="Tipo" value="Silo pulmão" editable={false} /></View>
          {s.modelo ? <View style={{ flex: 1, minWidth: 140 }}><Campo rotulo="Modelo (cadastro)" value={s.modelo} editable={false} /></View> : null}
          {s.ano ? <View style={{ flex: 1, minWidth: 140 }}><Campo rotulo="Ano de fabricação" value={String(s.ano)} editable={false} /></View> : null}
        </View>
        <Text style={T.mute}>Fabricante</Text>
        <Chips opcoes={OPC.fab} valor={s.fab || ''} onChange={v => up(y => { y.fab = v; })} disabled={ro} />
        {s.fab === 'Outro' ? <Campo rotulo="Qual fabricante? *" value={s.fabOutro || ''} onChangeText={v => up(y => { y.fabOutro = v; })} editable={!ro} /> : null}
        <Text style={T.mute}>Formato do silo *</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {OPC.forma.map(o => {
            const on = formaDe(s) === o;
            return (
              <Pressable key={o} disabled={ro} onPress={() => up(y => { y.forma = o; })} style={{ flex: 1, padding: 10, borderRadius: 12, borderWidth: 2, borderColor: on ? cor.brand : cor.line, backgroundColor: on ? '#e3f1ea' : '#fff', gap: 4 }}>
                <Text style={{ fontWeight: '800', color: on ? cor.brand : cor.txt }}>{o}</Text>
                <Text style={{ fontSize: 11, color: cor.mute }}>{FORMA_D[o]}</Text>
              </Pressable>
            );
          })}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {num('diametro', 'Diâmetro (m)', 'Ex.: 11,40')}{num('aneis', 'Nº de anéis', 'Ex.: 14')}
          {num('altura', 'Altura do corpo (m)')}{num('capacidade', 'Capacidade (t)')}
        </View>
      </Card>

      <Text style={T.h2}>Inspeção por local</Text>
      <Text style={T.mute}>Toque em cada local, descreva o que está vendo e tire as fotos.</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {secs.map(sec => {
          const geral = sec.sec === 'Geral';
          const st = sec.itens.map(it => normEst((s.pontos[it.id] || {}).s)), feitos = st.filter(Boolean).length;
          const pior = st.includes('ur') ? '#b71c1c' : st.includes('pr') ? '#d35400' : '';
          return (
            <Pressable key={sec.sec} onPress={() => router.push(`/insp/${id}/${sid}/${encodeURIComponent(sec.sec)}`)} style={({ pressed }) => ({ width: '48%', flexGrow: 1, backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: pior || cor.line, padding: 12, gap: 6, opacity: pressed ? 0.7 : 1 })}>
              <Text style={T.b}>{geral ? 'Fotos do silo' : sec.sec}</Text>
              <Text style={T.mute}>{geral ? nv + ' foto(s)' : feitos + ' de ' + sec.itens.length}</Text>
              {!geral ? <Barra v={feitos / sec.itens.length} /> : null}
            </Pressable>
          );
        })}
      </View>

      {fin && adm ? (
        <Card style={{ borderColor: cor.brand, borderWidth: 2 }}>
          <Text style={T.h2}>Análise da manutenção</Text>
          <Text style={T.mute}>Controle interno da manutenção. Não aparece no relatório nem para a unidade.</Text>
          <View style={{ gap: 8 }}>
            {PARECER.map(o => {
              const on = s.parecer === o.k;
              return (
                <Pressable key={o.k} onPress={() => up(y => { y.parecer = y.parecer === o.k ? '' : o.k; y.parecerPor = me?.nome || me?.email || ''; y.parecerEm = hojeISO(); })} style={{ borderWidth: 2, borderColor: o.c, borderRadius: 12, padding: 12, backgroundColor: on ? o.c : '#fff' }}>
                  <Text style={{ fontWeight: '800', fontSize: 16, color: on ? '#fff' : o.c }}>{o.k === 'lib' ? '✔ ' : o.k === 'parc' ? '⚠ ' : '✖ '}{o.t}</Text>
                  <Text style={{ color: on ? '#fff' : cor.mute }}>{o.d}</Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={T.b}>Descrição breve</Text>
          <TextInput value={s.parecerTxt || ''} onChangeText={v => up(y => { y.parecerTxt = v; })} multiline placeholder="O que a manutenção constatou e o que deve ser feito." placeholderTextColor="#8a968f" style={{ borderWidth: 1, borderColor: cor.line, borderRadius: 10, padding: 10, fontSize: 16, minHeight: 90, textAlignVertical: 'top', backgroundColor: '#fff' }} />
          {s.parecerPor ? <Text style={T.mute}>Registrado por {s.parecerPor}{s.parecerEm ? ' em ' + fmtData(s.parecerEm) : ''}.</Text> : null}
        </Card>
      ) : null}

      <Botao t={gerando || '📄 Gerar relatório deste silo'} tipo="pri" onPress={() => void pdf()} carregando={!!gerando} />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {ant ? <Botao t={'‹ ' + ant.nome} onPress={() => router.replace(`/insp/${id}/${ant.id}`)} style={{ flex: 1 }} /> : <View style={{ flex: 1 }} />}
        {prox ? <Botao t={prox.nome + ' ›'} tipo="pri" onPress={() => router.replace(`/insp/${id}/${prox.id}`)} style={{ flex: 1 }} /> : <Botao t="Concluir" tipo="pri" onPress={() => router.back()} style={{ flex: 1 }} />}
      </View>
    </Tela>
  );
}
