# Leaders Knot: handoff (2026-12-17)

Live site: https://knot.saidaone.space/ (Vercel, deploys on every push to `main` of Bsat0/leadersknot).
Site files: `LeadersKnot Website/`. Accounts API: `api/account.js` (Neon Postgres, env `DATABASE_URL`).
Chatbot (`api/chat.js`, `chatbot/*.md`) belongs to collaborator saida01-code: always `git pull --rebase` before editing.

## Working rules
- Scout content in Arabic, menus/tab names in English. My team pages are Arabic RTL.
- Never invent scout content. No LSA/group logo, no leader photos.
- After every edit: pull --rebase, commit, push (pushing publishes live; no need to ask).
- Never commit keys, passwords or children's data. Supabase keys are never stored in the repo.
- Design follows the Saida 1 Scouts design system (white paper, charcoal ink, six unit colours, Bricolage/Inter/Plex Mono, pill buttons).
- Static files are linked with `?v=YYYYMMDD` in `index.html`; bump it when changing data/app/css so browsers fetch fresh copies.

## Just done
- Pioneers + Rovers merged into one red unit (`data/ages.js` id `pioneers`, "rovers" kept as alias in `app.js`).
- Book card Open buttons: dark text, aligned at card bottom.
- My team dashboard: "Birthdays this month" card (calendar month, sorted by day, today highlighted, past dimmed).
  Code: `birthdaysThisMonth`, `bdayList`, `monthName` in `app.js`; CSS block "My team: birthdays this month" in `styles.css`.
  Not yet checked in a browser with real members: check it on the live site after signing in.

## Next: meeting announcer (not started, waiting on the user's choice)
Goal: the group leader (GL) and assistant group leader (AGL) schedule an important meeting and all leaders get notified.

Part that's needed in every option (in-site):
- New table `announcements` (id, title, details, date, time, place, units, created_by, created_at).
- API actions in `api/account.js`: list (any approved leader), create/edit/delete (only role GL/AGL or admin).
- A banner on My team + home for signed-in leaders, a "Meetings" list, and "Add to calendar" (.ics download).

Notification options to offer the user:
1. In-site banner only: free, but leaders see it only when they open the site.
2. Web push notifications: free. Leaders tap "Allow notifications" once. Works on Android/desktop; on iPhone only after "Add to Home Screen" (iOS 16.4+).
   Needs the `web-push` package, VAPID keys in Vercel env vars, and a `push_subs` table. Send on creation plus a reminder the day before (a Vercel cron runs once a day on the free plan).
3. Email: needs an email service account (e.g. Resend, free tier). The user creates the account and adds the API key to Vercel env vars themselves.
4. WhatsApp: a "Share to WhatsApp" button that pre-fills the announcement for the leaders' group. Free and instant. Automatic WhatsApp sending needs the paid Business API, so it's not recommended.
Recommended: 1 + 2 + 4.
