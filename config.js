// ============================================================
//  ✏️  EDIT THIS FILE — it's the only file you need to touch.
// ============================================================

window.BUCKET_CONFIG = {
  // GitHub storage (the list is saved as data.json in this repo).
  //
  // NOTE: GITHUB_TOKEN is intentionally left empty. Each person pastes
  // the access key once when they first open the site; it is stored only
  // on that phone (in the browser) and is never committed to the repo.
  GITHUB_TOKEN: "",
  REPO_OWNER: "timgu-2006",
  REPO_NAME: "shared-bucket-list",
  DATA_PATH: "data.json",
  BRANCH: "main",

  LIST_TITLE: "Our Bucket List",   // big heading at the top
  SUBTITLE: "",                    // optional line under the heading; empty = "Name 1 & Name 2"

  NAME_1: "Name 1",                // ← your name
  NAME_2: "Name 2",                // ← her name

  PASSPHRASE: "",                  // optional shared password; leave "" for no password gate

  CATEGORIES: [
    "Travel",
    "Food",
    "Adventure",
    "Learning",
    "Cute / Date ideas",
    "Wildcard"
  ]
};
