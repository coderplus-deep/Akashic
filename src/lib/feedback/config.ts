/** Web3Forms' access key, read at build time. Public by design: it only says which inbox the form writes to. */
export const feedbackKey = import.meta.env.PUBLIC_WEB3FORMS_KEY ?? '';

/** Link to the form on the live site only once it can send. Always linked in `npm run dev`. */
export const showFeedback = Boolean(feedbackKey) || import.meta.env.DEV;
