// O número da compilação vira o versionCode do Android, para cada APK novo instalar por cima do anterior.
module.exports = ({ config }) => ({
  ...config,
  android: { ...config.android, versionCode: Number(process.env.BUILD_NUMBER) || config.android.versionCode },
});
