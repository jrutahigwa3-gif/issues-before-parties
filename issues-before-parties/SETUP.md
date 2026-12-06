# Issues Before Parties: pilot setup

The website is hosted on Cloudflare Pages. Entries are stored in Supabase. Anyone can read, including unverified entries. Only people you give an account can add; only reviewers can verify.

Menu names on these services can change. If a step does not match your screen, look for the closest name.

## A. Supabase (the database)

1. Create a free account at supabase.com and create a new project.
2. Open **SQL Editor**. Paste all of `1-setup.sql` and run it once.
3. Paste all of `2-starter-data.sql` and run it. This adds the UK and five Labour entries.
4. In the **Authentication** settings, turn off **Allow new users to sign up**.
5. Under **Authentication > Users**, add a user with your email and a strong password, and mark the email as confirmed if asked.
6. In **SQL Editor**, open `3-give-roles.sql`, change the email to yours, and run it.
7. Open the **Connect** dialog and copy the **Project URL** and the **publishable key**.

Never use or share the secret key.

## B. Add your two values

Open `site/config.js` in a text editor. Replace `PASTE_PROJECT_URL` and `PASTE_PUBLISHABLE_KEY`. Save.

## C. GitHub (keeps the files)

1. Create a free account at github.com and a new repository, for example `issues-before-parties`.
2. Choose **Add file > Upload files**. Drag in the `site` folder and the other files, then commit.
3. Check that the repository shows `site/index.html`.

## D. Cloudflare Pages (the website)

1. Create a free account at cloudflare.com.
2. Go to **Workers & Pages > Create application**, then the link to continue to **Pages**.
3. Choose **Import an existing Git repository**, connect GitHub and pick your repository.
4. Set: Production branch `main`; Framework preset none; Build command `exit 0`; Build output directory `site`.
5. Select **Save and Deploy**. Your address ends in `.pages.dev`.

## E. Test before sharing

- Open the site in a private window. You should see the UK and Labour, marked unverified.
- Sign in. Switch to **Editor**, add a test entry, and check it appears in the private window after a reload.
- Open **Waiting list** and verify one entry.
- Sign out. Adding buttons should be disabled.

## Adding people

Create the user (step A5), then run `3-give-roles.sql` with their email and `editor` or `reviewer`. Give them the password privately. This pilot has no password-reset page; reset passwords in the Supabase dashboard.

## Backups and pauses

- The free plan has no automatic backups. Once a week, sign in, select **Download backup (data.json)**, and upload it to GitHub in the `site` folder, replacing the old one.
- That same file is shown to readers if the database cannot be reached.
- A free project pauses after a week without activity. Restore it from the Supabase dashboard.
- The backup holds the entries, reviews and challenges, not the user accounts.

## Limits of this pilot

- Unverified entries are public. Check the waiting list often. **Reject** hides an item.
- To delete something completely, use the Supabase table editor. Older backups may still contain it.
- The database does not stop a reviewer from verifying their own entry. Agree that as a team rule.
- The site loads all countries at once. Before adding much more than the UK and USA, loading should be split by country.
- Tell editors that what they add is public, and check the data protection rules that apply to you.
