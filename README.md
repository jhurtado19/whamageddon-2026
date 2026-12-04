# Whamageddon 2026

A mobile holiday game for a group of friends. Open the same site on each phone to join with a nickname and photo, report hearing Wham!’s original “Last Christmas,” and see who is still standing. Home and roster screens refresh every 15 seconds while visible.

## Launch on Netlify

1. Unzip the project. Add its contents to a GitHub repository, with `netlify.toml`, `package.json`, `public/` and `netlify/` at the repository root.
2. In Netlify, choose **Add new project → Import an existing project → GitHub** and select that repository. Leave the base directory and build command blank. The included configuration selects the publish directory (`public`) and functions directory (`netlify/functions`).
3. Add a secret environment variable named `ADMIN_PASSWORD`, available to Functions in the production context. Use a unique password. Deploy, or redeploy if you added the variable after the first deployment.
4. Open the generated Netlify URL on two phones. If Netlify enabled team-only access, change visitor access so your group can open the site. Join from one phone, verify the survivor appears on the other, and try reporting the player. The **Game host** link in the footer lets you restore or remove that test player.

The complete project must be deployed with Functions. A static upload of the public folder alone can display the interface but cannot access the roster. Netlify Blobs stores game data and compressed photos in a site-wide store that persists across deployments. Use a separate Netlify site for test games if you want to isolate test data.

## Run locally

Use Node.js 22.12 or newer. From the project root, run `npm ci`, set `ADMIN_PASSWORD` in a local `.env` file, then run `npx netlify-cli dev` and open the local address it prints. Keep the password out of Git. The backend reads the password on the server.

## Game rules used in this build

- Each season runs December 1–24, using Europe/Stockholm for the game calendar. Players can enter their actual elimination date even if they report late. The tombstone counts completed calendar days, so a December 3 elimination shows two days survived.
- Reporting uses the honor system. Anyone with visitor access can view pictures and names and select a survivor to report. Only the host can restore or remove players or start a new season.
- Starting a later season archives the current roster in the data store and opens a fresh roster. The player-facing screens show the active season.

## Hosting references

- [GitHub guide to adding local code](https://docs.github.com/en/migrations/importing-source-code/using-the-command-line-to-import-source-code/adding-locally-hosted-code-to-github)
- [Deploy a repository on Netlify](https://docs.netlify.com/start/quickstarts/deploy-from-repository/)
- [Netlify Blobs](https://docs.netlify.com/build/data-and-storage/netlify-blobs/)
