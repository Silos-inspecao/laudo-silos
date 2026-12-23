/* Usuários (só administradores), igual ao site. */
import { useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { isAdm, uid, unNome, type Settings, type Usuario } from '../lib/model';
import { mudarCadastro, useApp } from '../lib/store';
import { Botao, Campo, Card, confirmar, Pill, Seletor, T, Tela, cor } from '../ui/kit';

const resumo = (S: Settings, sel: string[]) => { const n = sel.length; return !n ? 'Todas as unidades (nenhuma escolhida)' : n <= 3 ? sel.map(c => { const u = (S.unidades || []).find(x => x.cod === c); return u ? unNome(u) : c; }).join(', ') : n + ' unidades escolhidas'; };

function EscolherUnidades({ S, sel, onChange }: { S: Settings; sel: string[]; onChange: (v: string[]) => void }) {
  const [aberto, setAberto] = useState(false), [q, setQ] = useState('');
  const uns = (S.unidades || []).filter(u => (S.silosCad || []).some(c => c.cod === u.cod)).sort((a, b) => (parseInt(a.cod) || 0) - (parseInt(b.cod) || 0));
  const t = q.trim().toLowerCase(), vis = uns.filter(u => !t || (unNome(u) + ' ' + (u.reg || '')).toLowerCase().includes(t));
  return (
    <View style={{ gap: 4 }}>
      <Text style={{ fontSize: 13, fontWeight: '600', color: cor.mute }}>Unidades que pode ver</Text>
      <Pressable onPress={() => setAberto(true)} style={{ borderWidth: 1, borderColor: cor.line, borderRadius: 10, padding: 12, backgroundColor: '#fff' }}><Text style={T.p}>{resumo(S, sel)} ▾</Text></Pressable>
      <Text style={T.mute}>O usuário só vê os silos e as inspeções das unidades marcadas. Sem nenhuma marcada, vê todas as unidades e só as inspeções que ele mesmo fez.</Text>
      <Modal visible={aberto} animationType="slide" onRequestClose={() => setAberto(false)}>
        <View style={{ flex: 1, padding: 16, paddingTop: 40, gap: 8, backgroundColor: cor.bg }}>
          <Text style={T.h2}>Unidades que pode ver</Text>
          <TextInput value={q} onChangeText={setQ} placeholder="Buscar unidade ou regional" placeholderTextColor="#8a968f" style={{ borderWidth: 1, borderColor: cor.line, borderRadius: 10, padding: 10, fontSize: 16, backgroundColor: '#fff' }} />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Botao t="Marcar as visíveis" onPress={() => onChange([...new Set(sel.concat(vis.map(u => u.cod)))])} style={{ flex: 1, minHeight: 40 }} />
            <Botao t="Limpar" onPress={() => onChange([])} style={{ flex: 1, minHeight: 40 }} />
          </View>
          <ScrollView style={{ flex: 1 }}>
            {vis.map(u => {
              const on = sel.includes(u.cod);
              return (
                <Pressable key={u.id} onPress={() => onChange(on ? sel.filter(x => x !== u.cod) : sel.concat(u.cod))} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11, borderBottomWidth: 1, borderColor: cor.line }}>
                  <Text style={{ fontSize: 20, color: on ? cor.brand : cor.mute }}>{on ? '☑' : '☐'}</Text>
                  <Text style={T.p}>{unNome(u)} <Text style={T.mute}>{u.reg || ''}</Text></Text>
                </Pressable>
              );
            })}
          </ScrollView>
          <Text style={T.mute}>{resumo(S, sel)}</Text>
          <Botao t="Pronto" tipo="pri" onPress={() => setAberto(false)} />
        </View>
      </Modal>
    </View>
  );
}

export default function Usuarios() {
  const S = useApp(e => e.S), me = useApp(e => e.me);
  const [f, setF] = useState<Usuario | null>(null);
  if (!isAdm(me) || !me) return <Text style={[T.p, { padding: 16 }]}>Só administradores.</Text>;
  const l = (S.usuarios || []).slice().sort((a, b) => (a.papel === b.papel ? 0 : a.papel === 'admin' ? -1 : 1) || a.email.localeCompare(b.email));
  const salvar = async () => {
    if (!f) return;
    const em = f.email.trim().toLowerCase(), nome = String(f.nome || '').trim(), papel = f.papel;
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) return Alert.alert('Digite um e-mail válido.');
    if (l.some(u => u.email.toLowerCase() === em && u.id !== f.id)) return Alert.alert('Esse e-mail já está cadastrado.');
    if (f.id === me.id && papel !== 'admin') return Alert.alert('Você não pode tirar o seu próprio acesso de administrador.');
    const un = papel === 'admin' ? [] : f.unids || [];
    await mudarCadastro(X => { X.usuarios = X.usuarios || []; if (f.id) Object.assign(X.usuarios.find(u => u.id === f.id) || {}, { email: em, nome, papel, unids: un }); else X.usuarios.push({ id: uid('us'), email: em, nome, papel, unids: un, senha: '', trocar: true }); });
    setF(null); Alert.alert('Usuário salvo. Senha inicial: 123456.');
  };
  const redefinir = async () => { if (f && f.id && await confirmar('Redefinir senha', 'Voltar a senha de ' + f.email + ' para a senha padrão 123456?', 'Redefinir')) { await mudarCadastro(X => { const u = (X.usuarios || []).find(x => x.id === f.id); if (u) { u.senha = ''; u.trocar = true; } }); Alert.alert('Senha redefinida para 123456.'); } };
  const excluir = async (u: Usuario) => { if (u.id !== me.id && await confirmar('Excluir', 'Excluir o usuário ' + u.email + '?', 'Excluir', true)) { await mudarCadastro(X => { X.usuarios = (X.usuarios || []).filter(x => x.id !== u.id); }); Alert.alert('Usuário excluído.'); } };

  return (
    <Tela>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Text style={[T.h1, { flex: 1 }]}>Usuários</Text>
        <Botao t="＋ Incluir" tipo="pri" onPress={() => setF({ id: '', email: '', nome: '', papel: 'usuario' })} />
      </View>
      <Text style={T.mute}>O usuário entra com o e-mail e a senha padrão <Text style={{ fontWeight: '800' }}>123456</Text>, e cria a senha dele no primeiro acesso. <Text style={{ fontWeight: '800' }}>Administrador</Text> vê e avalia todos os levantamentos e mexe em tudo. <Text style={{ fontWeight: '800' }}>Usuário</Text> faz e finaliza levantamentos e vê só as unidades liberadas para ele.</Text>
      {f ? (
        <Card style={{ borderColor: cor.brand }}>
          <Text style={T.h2}>{f.id ? 'Editar usuário' : 'Novo usuário'}</Text>
          <Campo rotulo="E-mail" value={f.email} onChangeText={x => setF({ ...f, email: x })} keyboardType="email-address" autoCapitalize="none" placeholder="nome@cocamar.com.br" />
          <Campo rotulo="Nome (opcional)" value={f.nome || ''} onChangeText={x => setF({ ...f, nome: x })} />
          <Seletor rotulo="Perfil" valor={f.papel} opcoes={[['usuario', 'Usuário'], ['admin', 'Administrador']]} onChange={x => setF({ ...f, papel: x as Usuario['papel'] })} />
          {f.papel !== 'admin' ? <EscolherUnidades S={S} sel={(f.unids || []).map(String)} onChange={v => setF({ ...f, unids: v })} /> : null}
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            {f.id ? <Botao t="Redefinir senha" onPress={() => void redefinir()} style={{ flexGrow: 1 }} /> : null}
            <Botao t="Cancelar" onPress={() => setF(null)} style={{ flexGrow: 1 }} />
            <Botao t="Salvar" tipo="pri" onPress={() => void salvar()} style={{ flexGrow: 1 }} />
          </View>
        </Card>
      ) : null}
      {l.map(u => (
        <View key={u.id} style={{ backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: cor.line, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={T.b}>{u.email}{u.id === me.id ? <Text style={T.mute}> (você)</Text> : null}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
              {u.nome ? <Text style={T.mute}>{u.nome}</Text> : null}
              <Pill t={u.papel === 'admin' ? 'Administrador' : 'Usuário'} c={u.papel === 'admin' ? '#1b7a43' : '#607d8b'} />
              {u.papel !== 'admin' && (u.unids || []).length ? <Pill t={resumo(S, (u.unids || []).map(String))} c="#607d8b" /> : null}
              {!u.senha ? <Pill t="Aguardando 1º acesso" c="#b87800" /> : null}
            </View>
          </View>
          <Pressable onPress={() => setF({ ...u })} hitSlop={8} style={{ padding: 8 }} accessibilityLabel={'Editar ' + u.email}><Text style={{ fontSize: 18 }}>✏️</Text></Pressable>
          {u.id !== me.id ? <Pressable onPress={() => void excluir(u)} hitSlop={8} style={{ padding: 8 }} accessibilityLabel={'Excluir ' + u.email}><Text style={{ fontSize: 18 }}>🗑</Text></Pressable> : <View style={{ width: 34 }} />}
        </View>
      ))}
    </Tela>
  );
}
