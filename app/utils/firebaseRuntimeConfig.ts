export interface FirebasePublicConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  useFirebaseMock?: string;
}

let cachedConfig: FirebasePublicConfig | null = null;

export function setFirebasePublicConfig(cfg: FirebasePublicConfig): void {
  cachedConfig = cfg;
}

export function getFirebasePublicConfig(): FirebasePublicConfig | null {
  return cachedConfig;
}
