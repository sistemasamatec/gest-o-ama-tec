import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'amatec.ao',
  appName: 'GestaoTec',
  webDir: 'dist',
  server: {
    url: 'https://gest-o-ama-tec.vercel.app/',
    cleartext: true
  },
  plugins: {
    FirebaseAuthentication: {
      skipNativeAuth: true,
      providers: ['google.com']
    }
  }
};

export default config;
