/** Public Firebase settings, read at build time. See .env.example. */
const env = import.meta.env;

export const firebaseConfig = {
  apiKey: env.PUBLIC_FIREBASE_API_KEY ?? '',
  authDomain: env.PUBLIC_FIREBASE_AUTH_DOMAIN ?? '',
  projectId: env.PUBLIC_FIREBASE_PROJECT_ID ?? '',
  appId: env.PUBLIC_FIREBASE_APP_ID ?? '',
};

/** False until the settings exist. The site then builds and reads normally without accounts. */
export const accountsConfigured = Object.values(firebaseConfig).every(Boolean);

/** Show account links on the live site only once accounts can work. Always shown in `npm run dev`. */
export const showAccounts = accountsConfigured || env.DEV;

/** The public half of the reCAPTCHA key behind Firebase App Check. Without it, the bot check is off. */
export const recaptchaKey = env.PUBLIC_RECAPTCHA_SITE_KEY ?? '';

export const useEmulators = env.PUBLIC_FIREBASE_EMULATORS === '1';
