# Reader accounts: setup and reference

Accounts use Firebase Authentication and Cloud Firestore on the free **Spark** plan. Until the settings below exist, the site builds and reads normally and the live site shows no Log in or Sign up button.

## Part 1. Set up Firebase (about 20 minutes, once)

Open the [Firebase Console](https://console.firebase.google.com). Firebase moves its menus now and then. If a label differs, look for the closest match, and stop if anything asks for a card or offers **Blaze**.

1. **Create the project.** Add project, name it `Akashic`. When it offers **Google Analytics, turn it off**: the Privacy Policy says the site has no visitor analytics. Check that the plan shown at the bottom left is **Spark**.
2. **Set the public name.** Gear icon → Project settings → General → Public-facing name: `Akashic`. Readers see it in emails. Choose your support email there too.
3. **Turn on sign-in.** Security → Authentication → Get started → Sign-in method:
   - **Email/Password**: enable. Leave "Email link (passwordless sign-in)" off.
   - **Google**: enable, choose your support email, save.
4. **Check the Authentication settings.** Security → Authentication → Settings:
   - **User account linking**: "Link accounts that use the same email" (the default).
   - **User actions**: "Email enumeration protection" on (the default for new projects). It stops strangers testing which emails have accounts.
   - **Password policy**: "Require enforcement", minimum length **8**. Leave the character boxes unticked. The site's forms ask for the same 8.
   - **Authorized domains**: add `localhost`. New projects no longer include it. Your Vercel address is added in Part 3.
5. **Create the database.** Databases & Storage → Firestore → Create database. Choose **Standard edition** if asked, keep the ID `(default)`, choose location **asia-south1 (Mumbai)**, and start in **production mode**. The location cannot be changed later, and the Privacy Policy names Mumbai.
6. **Publish the security rules.** Firestore → Rules. Replace everything there with the contents of `firebase/firestore.rules`, then **Publish**. Do this again whenever that file changes.
7. **Register the website.** Project settings → General → Your apps → the web icon `</>`. Name it `Akashic web`. Leave Firebase Hosting unticked. It shows a `firebaseConfig` block.
8. **Give the site its settings.** Copy `.env.example` to `.env` and fill in four values from that block:

   | In `.env` | In `firebaseConfig` |
   | --- | --- |
   | `PUBLIC_FIREBASE_API_KEY` | `apiKey` |
   | `PUBLIC_FIREBASE_AUTH_DOMAIN` | `authDomain` |
   | `PUBLIC_FIREBASE_PROJECT_ID` | `projectId` |
   | `PUBLIC_FIREBASE_APP_ID` | `appId` |

   These are [public by design](https://firebase.google.com/docs/projects/api-keys) and end up in the browser. They grant nothing by themselves. **Never** create or download a service account key for this site: that one is a real secret, and nothing here needs it.

## Part 2. Try it on your computer

Run `npm install`, then `npm run dev`, and open <http://localhost:4321/register>.

- Register with an email address you can open, then follow the link in the email.
- The menu's gold dot disappears once the email is confirmed, and Firestore → Data shows `users/<your id>` with a name and two dates.
- Log out, log in with Google using the same address, and check that Authentication → Users still lists one account.
- Try "Forgot your password?", then delete the account from the account page.

If Google's window says the domain is not authorised, go back to step 4.

## Part 3. When you deploy to Vercel

1. In Vercel, Settings → Environment Variables: add the same four values. Leave `PUBLIC_FIREBASE_EMULATORS` out. Redeploy, because they are read at build time.
2. In Firebase, Authentication → Settings → Authorized domains: add your live address, for example `your-project.vercel.app`, without `https://`. Vercel preview addresses change each time, so Google sign-in will not work on previews.
3. Point the email links at Akashic's own page. Authentication → Templates → pencil → **customize action URL**: `https://<your live address>/auth/action`. One setting covers every template. Until you do this, Firebase's plain page handles the links and still works. Afterwards, links from local testing also open the live site.
4. In Templates, set the sender name to `Akashic`.
5. Once you no longer test against this project locally, remove `localhost` from Authorized domains. [Firebase recommends this](https://firebase.google.com/docs/auth/faq-and-troubleshooting) for live projects.
6. Read the Privacy Policy and Terms once more.

## Part 4. Turn on the bot check

The check is reCAPTCHA behind [Firebase App Check](https://firebase.google.com/docs/app-check/web/recaptcha-enterprise-provider). Readers see no puzzle. reCAPTCHA scores the visit, App Check turns a passing score into a short-lived token, and **Firebase itself refuses requests without one**, so a script that skips the page gets nowhere. Do this once the site has its live address.

1. **Make the key.** Open [Fraud Defense](https://console.cloud.google.com/security/recaptcha) in Google Cloud, which is the new name for reCAPTCHA. Choose the `Akashic` project, and enable the reCAPTCHA Enterprise API if asked. Create a **Web** key, add your live address without `https://`, and leave "Use checkbox challenge" unselected. Do not add `localhost`. If anything asks you to attach billing, stop: this does not need it.
2. **Give the key to Firebase.** Security → App Check → Apps → `Akashic web` → reCAPTCHA Enterprise. Paste the key and keep the token lifetime of 1 hour.
3. **Give the key to the site.** In Vercel, add `PUBLIC_RECAPTCHA_SITE_KEY` with the same key and redeploy. The account pages now say "This site is protected by reCAPTCHA", which Google asks for because its badge is hidden.
4. **Watch first.** App Check → APIs shows how many requests to Authentication and Cloud Firestore carry a valid token. Nothing is refused yet. Try signing up, logging in, Google, a password reset and deleting an account on the live site, and give it a few days.
5. **Then enforce.** When nearly all requests are verified, press **Enforce** for Authentication, then for Cloud Firestore. It can take up to 15 minutes. If readers have trouble, **Unenforce** in the same place undoes it.

App Check for Authentication is still marked as a preview by Google. Until step 5, accounts rely on Firebase's own limits (below) and confirmed emails.

Once it is enforced, your own computer needs a pass too: put the key in `.env`, run `npm run dev`, open the sign-up page, copy the debug token from the browser's console, and add it under App Check → Apps → ⋮ → Manage debug tokens. Never publish that token.

### Privacy Policy wording for the bot check

The Privacy Policy does **not** mention the bot check, because the site launched without it. Put this wording back in `src/content/policies/privacy.md`, and change `updated`, in the same deploy as step 3.

- Section 2, a new row in the table:

  > | If you use an account page or save an essay: a short-lived pass from our bot check, and a small item that Google reCAPTCHA saves for itself | To show that requests come from this site and a real visitor | The pass stops working soon after you leave. Both stay until you clear them |

- Section 5, after "Who can see it" (the third sentence is true only once step 5 is done):

  > **Keeping bots out.** The account pages use reCAPTCHA, a Google Cloud service, through Firebase App Check. When you use one of these pages, or save an essay, reCAPTCHA looks at details of your browser and device and at how the page is being used, and judges whether the visit comes from a person or a program. Firebase then accepts or refuses the request. We do not receive those details. Google says reCAPTCHA sets one necessary cookie for this, named _GRECAPTCHA, and that it handles this information on behalf of the sites that use the service, not for purposes of its own. You can read more in [Google's reCAPTCHA questions and answers](https://docs.cloud.google.com/recaptcha/docs/faq). Reading an essay never loads reCAPTCHA. Pressing Save while signed in does.

- Section 8, the last sentence:

  > The items described in section 2, and the reCAPTCHA cookie described in section 5, are there only to provide what you ask for and to keep accounts safe.

- Section 9, after "sent over encrypted connections": "guarded against automated abuse,".

## What the free plan allows

From Firebase's [Authentication](https://firebase.google.com/docs/auth/limits) and [Firestore](https://firebase.google.com/docs/firestore/quotas) limits, checked 23 December 2026:

| | Free limit |
| --- | --- |
| Confirmation emails | 1,000 a day |
| Password reset emails | 150 a day |
| New accounts from one IP address | 100 an hour |
| Firestore reads, writes, deletes | 50,000, 20,000 and 20,000 a day |
| Firestore storage | 1 GiB |
| [reCAPTCHA checks](https://docs.cloud.google.com/recaptcha/docs/billing-information) | 10,000 a month. A visit to the account pages uses one or two |

With no billing account attached there is nothing to charge. When a limit is reached, that one action stops until it resets, and reading is not affected. The reCAPTCHA limit is the exception to watch: once the bot check is enforced, passing 10,000 in a month would stop logins until the 1st, so press **Unenforce** if you ever come close.

## How it works

```
src/lib/accounts/config.ts    public settings; accounts hide themselves if they are missing
src/lib/accounts/service.ts   everything that talks to Firebase
src/lib/accounts/pages.ts     behaviour of the account pages
src/lib/accounts/reader.ts    the small device note that lets the header show the menu
src/lib/accounts/errors.ts    messages readers see
src/lib/accounts/strength.ts  the password strength bar
src/lib/accounts/companion.ts tells the fox what the forms are doing
src/components/auth/          header menu, form field, Google button
src/components/fox/           the garden beside the forms, and the fox on its own
src/pages/                    sign-in, register, reset-password, account, auth/action, meet-rory
firebase/firestore.rules      who can read and write what
tests/rules/                  tests for those rules
```

- **Reading never depends on Firebase.** Essays and other public pages contain no Firebase code and make no request to it, even for signed-in readers. The one exception is a press: Save and Log out load Firebase at that moment.
- **Saving essays.** `src/components/article/Save.astro` is the button and `saved.ts` keeps a copy of the list on the reader's device, so an essay can show "Saved" without asking Firebase. The copy is refreshed at log in and on the account page, so an essay saved on a phone shows on a laptop after either. A visitor who presses Save is sent to log in, and the essay is saved once they have a confirmed account.
- **Existing accounts.** A confirmed Google email that matches an existing account signs in to that account. If Firebase wants proof first, the reader enters their password once and Google is added to the same account. If someone registered an address but never confirmed it, and its real owner arrives with Google, Firebase drops the unconfirmed password, so the first person cannot keep a way in.
- **Deleting an account** asks for the password or Google again, removes the saved essays and the Firestore profile, then the sign-in.

## Data model

`uid` is Firebase's user ID. `essayId` is the essay's file name without its extension, the same ID the site already uses. **Do not rename an essay's file after publishing it**, or its bookmarks and totals will be left behind.

| Document | Fields | Who can read | Status |
| --- | --- | --- | --- |
| `users/{uid}` | `displayName`, `createdAt`, `updatedAt` | that reader | live |
| `users/{uid}/bookmarks/{essayId}` | `createdAt` | that reader | live |
| `users/{uid}/reactions/{essayId}` | `kind`, `updatedAt` | that reader | closed until the next phase |
| `essayStats/{essayId}` | `reactions: { up, heart, down, laugh, brain }` | everyone, once open | closed until the next phase |

Email addresses and passwords are held by Firebase Authentication only, never in Firestore.

### Why totals cannot be faked

Server code would need the paid plan, so the rules do the checking. A reader's reaction and the new total must arrive together in one batch. The rules compare both documents before and after, and accept the change only if each total moved by exactly the step that reader's own reaction makes: one up for a new reaction, one down for a removed one, one of each for a change. Each reader has one reaction per essay because the document's name is the essay. Only you can create an `essayStats` document, so nobody can invent essays. This does not stop one person making several confirmed accounts.

### Opening shared reactions (next phase)

**The site now has a five-star rating instead of emoji reactions.** The rules and steps here were written for the five emoji and stay switched off. To share star ratings, first rewrite the `reactions` and `essayStats` rules, and their tests, for ratings of 1 to 5.

1. Make `deleteAccount` in `service.ts` remove the reader's reactions, lowering the totals.
2. Create one `essayStats` document per essay, with all five numbers at 0.
3. Build the feature, and update the Privacy Policy.
4. Change `reactionsOpen()` to `true` in the rules, run the tests and publish.

## Testing without a real project

Needs Java 25 or newer. In `.env`, use any placeholder text for the four values, set `PUBLIC_FIREBASE_PROJECT_ID=demo-akashic` and `PUBLIC_FIREBASE_EMULATORS=1`.

```bash
npm run emulators     # in one terminal; confirmation links are printed here
npm run dev           # in another
npm run test:rules    # the security rules on their own
```
