# ✨ Our Bucket List

A tiny shared bucket-list website for two people, hosted on GitHub Pages.

## How it works

- The list is stored as [`data.json`](data.json) in this repository.
- The site reads and writes `data.json` through the GitHub Contents API, so every
  save is a real commit — **permanent** and shared between both phones.
- Config (names, title, categories, and the write token) lives in [`config.js`](config.js).

## Editing things

Open [`config.js`](config.js) and change what you need:

- `NAME_1` / `NAME_2` — your two names (shown in the "added by" picker)
- `LIST_TITLE`, `SUBTITLE` — the heading and sub-line
- `CATEGORIES` — the category list
- `PASSPHRASE` — optional shared password lock (leave `""` for none)

## Privacy note

The repo is public, and `config.js` contains a **fine-grained GitHub token scoped to
only this repository** (Contents: read/write). That token is what lets the site save
edits. Worst case, someone who finds the URL could edit this bucket list — nothing
else on your GitHub account. To make it a little harder to stumble into, set
`PASSPHRASE` in `config.js`.
