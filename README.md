# ✨ Our Bucket List

A tiny shared bucket-list website for two people. Both of you open the same link on
your phones, add and check off items, and every edit is saved **permanently** to a
shared database — so it shows up on the other person's screen too (usually instantly).

## What's in this folder

| File | What it is |
|---|---|
| `index.html` | The page itself |
| `style.css` | The styling (you can leave this alone) |
| `app.js` | The app logic (leave this alone) |
| `config.js` | **The only file you edit** — names, keys, title, categories |
| `schema.sql` | One-time database setup (paste into Supabase) |
| `README.md` | This guide |

## What you need (both free)

1. A **Supabase** account — the shared database that makes edits permanent.
2. A **GitHub** account (or Vercel/Netlify) — to host the website.

---

## Step 1 — Create the database (Supabase) · ~5 min

1. Go to <https://supabase.com> → **Start your project** (free tier is fine).
2. Create a new project. Name it anything (e.g. `bucket-list`). Pick any region.
   Remember the **database password** you set (you'll only need it if you ever
   re-open the dashboard, not for the app).
3. Wait for the project to be ready, then open the **SQL Editor** (left sidebar).
4. Paste the **entire contents of `schema.sql`** and click **Run**. You should see
   a success message.
5. Go to **Project Settings → API** (or the "Connect" button) and copy two values:
   - **Project URL** — looks like `https://xxxx.supabase.co`
   - **anon / public key** — a long string starting with `eyJ...`

> ⚠️ Use the **anon/public** key, never the `service_role` key.

## Step 2 — Configure the site · ~2 min

Open `config.js` in any text editor and fill in:

- `SUPABASE_URL` — paste your Project URL
- `SUPABASE_ANON_KEY` — paste your anon public key
- `NAME_1` and `NAME_2` — your two names (shown in the "added by" picker)
- `LIST_TITLE` / `SUBTITLE` — optional
- `CATEGORIES` — optional, change the list if you want
- `PASSPHRASE` — optional; set a shared password if you want a lock screen, or
  leave `""` for none

## Step 3 — Put it online · ~5 min

### Option A: GitHub Pages
1. Create a new repository (e.g. `bucket-list`).
2. Upload these files to the **root** of the repo: `index.html`, `style.css`,
   `app.js`, `config.js` (you don't need `schema.sql` or `README.md` up there, but
   it's fine either way).
3. In the repo: **Settings → Pages → Source: "Deploy from a branch" → branch `main`
   (root)**.
4. Wait a minute, then open:
   `https://YOUR-USERNAME.github.io/bucket-list/`

### Option B: Vercel or Netlify (drag-and-drop, no git)
1. Go to <https://vercel.com> or <https://netlify.com>, sign in, and **drag this
   whole folder** into the "deploy" area.
2. Deploy — you get a URL immediately.

## Step 4 — Use it on both phones

1. Open the URL on **both** phones.
2. **iPhone:** Share → *Add to Home Screen*. **Android:** menu → *Add to Home screen*.
   Now it looks and feels like a little app.
3. Tap **+** to add a dream (title, category, who added it, optional note).
4. Tap the circle to **check it off** 🎉 (confetti included), ✏️ to edit, 🗑️ to delete.
5. Use the filters at the top to see by category, by person, or just what's still open.
6. **🎲 Surprise me** picks a random unfinished dream for date night.

Every save is written to the database, so it's permanent and shared.

---

## Privacy note (honest)

This is "private" in the practical sense: the URL isn't listed anywhere and you're
the only two people who know it. The database allows reads/writes from anyone who
has the URL + the public anon key (which is inside `config.js`, so it ships with
the site). That's the standard tradeoff for a no-login two-person site. If you want
it tighter, set `PASSPHRASE` in `config.js` for a lock screen — it won't make the
database bulletproof, but it keeps casual strangers out, which matches your
"no one else will use it anyway" situation.

## Troubleshooting

- **"Almost ready" screen** → `config.js` still has the placeholder `YOUR-PROJECT` /
  `YOUR-ANON` values. Fill them in and reload.
- **Edits don't save** → double-check the two keys match Supabase exactly, and that
  you ran `schema.sql`.
- **Changes don't appear instantly on the other phone** → realtime may not be
  enabled on your Supabase project. The app still refreshes on focus + every 30s, so
  just switch tabs or wait a moment. (Or enable Replication for `bucket_items` in
  Supabase → Database → Replication.)
- **Deleting everything / starting over** → in Supabase SQL Editor run:
  `delete from public.bucket_items;`
