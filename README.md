# yapnotes.

read it out loud. get pretty notes.

A phone-first study app: read what you're learning out loud and it turns it into aesthetic, handwritten-style notes. Keep reading and it keeps adding to the same page.

## How it works

1. **Yap**: open what you're learning (a ChatGPT answer, an article, a textbook), tap Yap and read it out loud.
2. **Notes**: it's transcribed (OpenAI) and Claude condenses it into a note with highlighted headings, arrows, ↳ sub-points, compare columns, flow chips and formulas, filed into the right notebook (Biology, AI…).
3. **Keep reading**: record the next part on the same page; notes for just the new part are added to the end, so earlier notes are never rewritten.
4. **Paste text instead**: if you can't talk out loud, paste or type the text.

Four page themes: blush, sky, sage, lilac.

**Your notes are backed up in Supabase** (project `yapnotes`), tied to your account, so they survive clearing Safari, deleting the app or losing your phone, and show up on any device you sign in on. A copy is also cached on the device, so notes still open offline; anything saved offline backs up next time you're online. Settings (⚙︎) also has a "download a backup" button.

## Run it on your phone (Vercel, ~5 min)

1. Go to [vercel.com/new](https://vercel.com/new) and import `arshitadewan7/yapnotes`.
2. Add these environment variables:
   - `OPENAI_API_KEY`: for transcription
   - `ANTHROPIC_API_KEY`: for making the notes
   - `ALLOWED_EMAIL`: your email; only this account can use the AI (so nobody else spends your credit)
3. Set up Google sign-in (once, see below), deploy, open the URL on your phone and tap **Continue with Google**.
4. Add it to your home screen (iPhone: Share → Add to Home Screen) so it opens like an app.

## Run it locally

```bash
npm install
cp .env.example .env.local   # fill in your keys
npm run dev
```

The mic needs HTTPS (or localhost), so to test on your phone use the Vercel deploy.

## Stack

Next.js 16 · Claude (`claude-sonnet-5-5`) for notes and grading · OpenAI `gpt-4o-transcribe` for speech-to-text · self-hosted Gaegu / Patrick Hand fonts.

## Ideas for later

- spaced-repetition reminders ("time to recite Actin")
- link a note to the YouTube video or ChatGPT chat you learned from
- export a note as an image to share

## Google sign-in setup (one time)

1. **Google Cloud Console** → APIs & Services → Credentials → Create credentials → OAuth client ID → *Web application*.
   - Authorised redirect URI: `https://aixvnxxhzjlgwxjosquj.supabase.co/auth/v1/callback`
   - (If asked, set up the OAuth consent screen first: External, app name "yapnotes", your email.)
2. **Supabase dashboard** → Authentication → Sign In / Providers → **Google** → turn on, paste the Client ID and Client Secret, save.
3. **Supabase dashboard** → Authentication → URL Configuration:
   - Site URL: your Vercel URL (e.g. `https://yapnotes.vercel.app`)
   - Redirect URLs: add your Vercel URL and `http://localhost:3000`

## Supabase notes

- Table `public.notes`, one row per note, with row-level security so each account only ever sees its own notes.
- The AI features only work for the Google account in `ALLOWED_EMAIL`, so nobody else can spend your credit even if they sign in.
- Free Supabase projects pause after about a week of no use. Your notes are **not** deleted when that happens; open the dashboard and hit "Restore", and the app keeps showing your cached notes meanwhile.
