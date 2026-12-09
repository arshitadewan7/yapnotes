# yapnotes.

say it out loud. get pretty notes. actually remember it.

A phone-first study app: explain what you're learning out loud, and it turns your yapping into aesthetic hand-written-style notes. Then recite from memory and it tells you what you nailed, forgot, or mixed up.

## How it works

1. **yap**: tap the mic and teach the topic back in your own words.
2. **notes**: it's transcribed (OpenAI) and organised by Claude into a note with highlighted headings, arrows, ↳ sub-points, compare columns, flow chips and formulas, keeping your own wording.
3. **gaps + quiz**: a "you might've missed" sticky note and flip cards to test yourself.
4. **add more**: record again on a note and the new bits get merged in.
5. **recite it**: say everything you remember with no peeking, and get a recall score plus what you forgot.

Four themes: blush, sky, sage, lilac.

**Your notes are backed up in Supabase** (project `yapnotes`), tied to your account, so they survive clearing Safari, deleting the app or losing your phone, and show up on any device you sign in on. A copy is also cached on the device, so notes still open offline; anything saved offline backs up next time you're online. Settings (⚙︎) also has a "download a backup" button.

## Run it on your phone (Vercel, ~5 min)

1. Go to [vercel.com/new](https://vercel.com/new) and import `arshitadewan7/yapnotes`.
2. Add these environment variables:
   - `OPENAI_API_KEY`: for transcription
   - `ANTHROPIC_API_KEY`: for making the notes
   - `ALLOWED_EMAIL`: your email; only this account can use the AI (so nobody else spends your credit)
3. Deploy, open the URL on your phone and make your account with that email. Tap the confirm link in the email, then sign in.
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

## Supabase notes

- Table `public.notes`, one row per note, with row-level security so each account only ever sees its own notes.
- In the Supabase dashboard → Authentication → URL Configuration, set the **Site URL** to your Vercel URL so the confirm-email link lands back on the app.
- Once your account exists, you can switch off "Allow new users to sign up" (Authentication → Sign In / Providers) so nobody else can make an account.
- Free Supabase projects pause after about a week of no use. Your notes are **not** deleted when that happens; open the dashboard and hit "Restore", and the app keeps showing your cached notes meanwhile.
