/* Cadastro de unidades (só administradores), igual ao site. */
import { useState } from 'react';
import { Alert, FlatList, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { isAdm, REGS, uid, unNome, type Unidade } from '../lib/model';
import { mudarCadastro, useApp } from '../lib/store';
import { Botao, Campo, Card, confirmar, Seletor, T, cor } from '../ui/kit';

export default function Unidades() {
  const S = useApp(e => e.S), me = useApp(e => e.me);
  const [q, setQ] = useState(''), [f, setF] = useState<Unidade | null>(null);
  const ins = useSafeAreaInsets();
  if (!isAdm(me)) return <Text style={[T.p, { padding: 16 }]}>Só administradores.</Text>;
  const all = (S.unidades || []).slice().sort((a, b) => (parseInt(a.cod) || 1e9) - (parseInt(b.cod) || 1e9) || a.nome.localeCompare(b.nome));
  const t = q.trim().toLowerCase();
  const l = all.filter(u => !t || (unNome(u) + ' ' + u.reg).toLowerCase().includes(t));
  const salvar = async () => {
    if (!f) return;
    const cod = f.cod.trim(), nome = f.nome.trim();
    if (!cod || !nome) return Alert.alert('Preencha o código e o nome da unidade.');
    if (all.some(u => u.cod === cod && u.id !== f.id)) return Alert.alert('Já existe uma unidade com o código ' + cod + '.');
    await mudarCadastro(X => { X.unidades = X.unidades || []; if (f.id) Object.assign(X.unidades.find(u => u.id === f.id) || {}, { cod, nome, reg: f.reg }); else X.unidades.push({ id: uid('u'), cod, nome, reg: f.reg }); });
    setF(null); Alert.alert('Unidade salva.');
  };
  const excluir = async (u: Unidade) => { if (await confirmar('Excluir', 'Excluir a unidade ' + unNome(u) + ' do cadastro? As inspeções já feitas não mudam.', 'Excluir', true)) { await mudarCadastro(X => { X.unidades = (X.unidades || []).filter(x => x.id !== u.id); }); Alert.alert('Unidade excluída.'); } };

  return (
    <FlatList
      style={{ backgroundColor: cor.bg }}
      data={l}
      keyExtractor={u => u.id}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ padding: 16, gap: 8, paddingBottom: 16 + ins.bottom }}
      ListHeaderComponent={
        <View style={{ gap: 10, marginBottom: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text style={[T.h1, { flex: 1 }]}>Cadastro de unidades</Text>
            <Botao t="＋ Incluir" tipo="pri" onPress={() => setF({ id: '', cod: '', nome: '', reg: S.regional ? String(S.regional) : REGS(S)[0] })} />
          </View>
          {f ? (
            <Card style={{ borderColor: cor.brand }}>
              <Text style={T.h2}>{f.id ? 'Editar unidade' : 'Nova unidade'}</Text>
              <Campo rotulo="Código" value={f.cod} onChangeText={x => setF({ ...f, cod: x })} keyboardType="number-pad" placeholder="Ex.: 484" />
              <Campo rotulo="Nome da unidade" value={f.nome} onChangeText={x => setF({ ...f, nome: x })} placeholder="Ex.: Lobato" />
              <Seletor rotulo="Regional" valor={f.reg || ''} opcoes={REGS(S).map(r => [r, r])} onChange={x => setF({ ...f, reg: x })} />
              <View style={{ flexDirection: 'row', gap: 8 }}><Botao t="Cancelar" onPress={() => setF(null)} style={{ flex: 1 }} /><Botao t="Salvar" tipo="pri" onPress={() => void salvar()} style={{ flex: 1 }} /></View>
            </Card>
          ) : null}
          <Campo rotulo="Buscar" value={q} onChangeText={setQ} placeholder="Código, nome ou regional" />
          <Text style={T.mute}>{l.length} de {all.length} unidades</Text>
        </View>
      }
      ListEmptyComponent={<Card><Text style={T.mute}>Nenhuma unidade encontrada.</Text></Card>}
      renderItem={({ item: u }) => (
        <View style={{ backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: cor.line, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ flex: 1 }}><Text style={T.p}><Text style={{ fontWeight: '800' }}>{u.cod || '-'}</Text> {u.nome}</Text><Text style={T.mute}>{u.reg || 'Sem regional'}</Text></View>
          <Pressable onPress={() => setF({ ...u })} hitSlop={8} style={{ padding: 8 }} accessibilityLabel={'Editar ' + u.nome}><Text style={{ fontSize: 18 }}>✏️</Text></Pressable>
          <Pressable onPress={() => void excluir(u)} hitSlop={8} style={{ padding: 8 }} accessibilityLabel={'Excluir ' + u.nome}><Text style={{ fontSize: 18 }}>🗑</Text></Pressable>
        </View>
      )}
    />
  );
}
