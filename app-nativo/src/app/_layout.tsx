import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { iniciarApp, precisaTrocarSenha, useApp } from '../lib/store';
import { TelaCodigo, TelaLogin, TelaSenha } from '../ui/Acesso';
import { cor } from '../ui/kit';
import { BotaoMenu } from '../ui/Menu';

function Portao() {
  const pronto = useApp(e => e.pronto), codigo = useApp(e => e.codigo), me = useApp(e => e.me);
  useEffect(() => { void iniciarApp(); }, []);
  if (!pronto) return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: cor.bg }}><ActivityIndicator size="large" color={cor.brand} /></View>;
  if (!codigo) return <TelaCodigo />;
  if (!me) return <TelaLogin />;
  if (precisaTrocarSenha(me)) return <TelaSenha />;
  return (
    <Stack screenOptions={{ headerStyle: { backgroundColor: cor.brand }, headerTintColor: '#fff', headerTitleStyle: { fontWeight: '700' }, contentStyle: { backgroundColor: cor.bg } }}>
      <Stack.Screen name="index" options={{ title: 'Levantamento de Silos', headerLeft: () => <BotaoMenu /> }} />
      <Stack.Screen name="stats" options={{ title: 'Estatísticas', headerLeft: () => <BotaoMenu /> }} />
      <Stack.Screen name="silcad" options={{ title: 'Cadastro de silos', headerLeft: () => <BotaoMenu /> }} />
      <Stack.Screen name="unid" options={{ title: 'Unidades', headerLeft: () => <BotaoMenu /> }} />
      <Stack.Screen name="users" options={{ title: 'Usuários', headerLeft: () => <BotaoMenu /> }} />
      <Stack.Screen name="cfg" options={{ title: 'Configurações', headerLeft: () => <BotaoMenu /> }} />
    </Stack>
  );
}

export default function Layout() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <Portao />
    </SafeAreaProvider>
  );
}
