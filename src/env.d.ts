interface Window {
  FIREBASE_APPCHECK_DEBUG_TOKEN?: boolean | string;
  __applyTheme?: () => void;
  __applyReader?: () => void;
}
interface ImportMetaEnv {
  readonly PUBLIC_FIREBASE_API_KEY?: string;
  readonly PUBLIC_FIREBASE_AUTH_DOMAIN?: string;
  readonly PUBLIC_FIREBASE_PROJECT_ID?: string;
  readonly PUBLIC_FIREBASE_APP_ID?: string;
  readonly PUBLIC_FIREBASE_EMULATORS?: string;
  readonly PUBLIC_RECAPTCHA_SITE_KEY?: string;
}
