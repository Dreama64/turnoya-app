import Constants from 'expo-constants';

export function getApiUrl(path: string): string {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;

  // Producción: URL del servidor desplegado (EAS Hosting), definida en EXPO_PUBLIC_API_URL
  const deployedUrl = process.env.EXPO_PUBLIC_API_URL;
  if (deployedUrl) {
    return `${deployedUrl.replace(/\/$/, '')}${cleanPath}`;
  }

  // Desarrollo: IP y puerto del servidor Metro desde Expo
  const hostUri = Constants.expoConfig?.hostUri;
  if (hostUri) {
    const ip = hostUri.split(':')[0];
    return `http://${ip}:8081${cleanPath}`;
  }

  // Fallback si no detecta hostUri
  return cleanPath;
}
