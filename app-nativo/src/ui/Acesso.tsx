/* Telas de acesso: código da empresa (só no primeiro uso), login e troca da senha padrão. */
import { useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, Text, View } from 'react-native';
import { SENHA0 } from '../lib/config';
import { entrarCodigo, login, trocarSenha, useApp } from '../lib/store';
import { Botao, Campo, Card, T, Tela, cor } from './kit';

function Moldura({ titulo, sub, children }: { titulo: string; sub?: string; children: React.ReactNode }) {
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Tela>
        <View style={{ alignItems: 'center', marginTop: 40, gap: 6 }}>
          <Image source={require('../../assets/logo-verde.png')} style={{ height: 46, width: 220 }} resizeMode="contain" />
          <Text style={T.h1}>{titulo}</Text>
          {sub ? <Text style={[T.mute, { textAlign: 'center' }]}>{sub}</Text> : null}
        </View>
        <Card>{children}</Card>
      </Tela>
    </KeyboardAvoidingView>
  );
}
const Erro = ({ m }: { m: string }) => (m ? <Text style={{ color: cor.c1, fontWeight: '600' }}>{m}</Text> : null);

export function TelaCodigo() {
  const [c, setC] = useState(''), [m, setM] = useState(''), [ok, setOk] = useState(false);
  const ir = async () => { setM(''); setOk(true); const e = await entrarCodigo(c.trim()); setOk(false); if (e) setM(e); };
  return (
    <Moldura titulo="Primeiro acesso" sub="Digite o código de acesso da empresa. Ele é pedido só uma vez neste celular.">
      <Campo rotulo="Código de acesso da empresa" value={c} onChangeText={setC} autoCapitalize="none" autoCorrect={false} onSubmitEditing={ir} />
      <Erro m={m} />
      <Botao t="Continuar" tipo="pri" onPress={ir} carregando={ok} disabled={!c.trim()} />
    </Moldura>
  );
}

export function TelaLogin() {
  const empresa = useApp(e => e.S.empresa);
  const [em, setEm] = useState(''), [pw, setPw] = useState(''), [m, setM] = useState('');
  const ir = async () => { setM(''); const e = await login(em, pw); if (e) setM(e); };
  return (
    <Moldura titulo="Entrar" sub={empresa || 'Levantamento de campo de silos'}>
      <Campo rotulo="E-mail" value={em} onChangeText={setEm} autoCapitalize="none" keyboardType="email-address" autoComplete="email" placeholder="nome@cocamar.com.br" />
      <Campo rotulo="Senha" value={pw} onChangeText={setPw} secureTextEntry autoComplete="current-password" onSubmitEditing={ir} />
      <Erro m={m} />
      <Botao t="Entrar" tipo="pri" onPress={ir} disabled={!em || !pw} />
    </Moldura>
  );
}

export function TelaSenha() {
  const [a, setA] = useState(''), [b, setB] = useState(''), [m, setM] = useState('');
  const ir = async () => {
    if (a.length < 6) return setM('Use pelo menos 6 caracteres.');
    if (a === SENHA0) return setM('A senha nova não pode ser a senha padrão.');
    if (a !== b) return setM('As duas senhas estão diferentes.');
    await trocarSenha(a);
  };
  return (
    <Moldura titulo="Crie sua senha" sub="Você entrou com a senha padrão. Escolha uma senha nova para continuar.">
      <Campo rotulo="Nova senha" value={a} onChangeText={setA} secureTextEntry autoComplete="new-password" />
      <Campo rotulo="Repita a nova senha" value={b} onChangeText={setB} secureTextEntry />
      <Erro m={m} />
      <Botao t="Salvar senha" tipo="pri" onPress={ir} />
    </Moldura>
  );
}
