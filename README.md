# yapnotes.

say it out loud. get pretty notes. actually remember it.

A phone-first study app: explain what you're learning out loud, and it turns your yapping into aesthetic hand-written-style notes. Then recite from memory and it tells you what you nailed, forgot, or mixed up.

## How it works

1. **yap**: tap the mic and teach the topic back in your own words.
2. **notes**: it's transcribed (OpenAI) and organised by Claude into a note with highlighted headings, arrows, ↳ sub-points, compare columns, flow chips and formulas, keeping your own wording.
3. **gaps + quiz**: a "you might've missed" sticky note and flip cards to test yourself.
4. **add more**: record again on a note and the new bits get merged in.
5. **recite it**: say everything you remember with no peeking, and get your page marked in red pen: what you remembered, left out and mixed up.
6. **up next**: the home screen shows which page to recite today. The better you did last time, the longer until it's due again (1, 2, 4 or 7 days).

Four themes: blush, sky, sage, lilac.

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
