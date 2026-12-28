# Tulu prototype

Clickable prototype of Tulu Health's "Your hospital's AI team". Plain HTML, CSS and JavaScript, no build step.

- [Open on GitHub](https://aazharul.github.io/ai_builder/): no sign-in, no AI building
- [Open in Claude](https://claude.ai/artifact/8dtCSau2qQGDPkh9U2y93o): everything, including AI building

> **Not for real patient data.** Every hospital, person and record here is made up. Access rules run in the browser, and hospital connections, sign-in and messages are simulated.

## Run it

```bash
npm start
```

Then open the address it prints.

Two things work only in the Claude version, because they use Claude's page features:

- **Building or changing a tool with AI**, and the in-app assistant. The AI prompts are in `js/builder.js`.
- **Syncing between devices.** Elsewhere, everything stays in your browser.

## Where things are

| File | What it does |
| --- | --- |
| `js/team.js` | Home, workshop, catalogue, two people side by side, monthly review, who runs it |
| `js/app.js` | Routing, the app builder, going live, access screen, syncing |
| `js/platform.js` | Made-up hospital, roles, hospital policy, and the gate every record request goes through |
| `js/sandbox.js` | Locked frame that AI-written tools run in, and the safety checks |
| `js/samples.js` | The four example tools |
| `js/builder.js` | AI prompts and reading the answers |
| `js/data.js`, `js/datapage.js` | File import, patient matching, data sources |
| `js/qr.js` | QR codes (third party, MIT, see the notice in the file) |

## Rules worth keeping

- AI-written code never gets network access or direct data access. It can only call `tulu.*` and `ui.*`.
- Hospital policy in `platform.js` caps what any tool can give a role.
- The tool never diagnoses, suggests treatment or ranks patients.
- Keep copy short: one headline and one line per screen.

## Test

```bash
npm install
npx playwright install chromium
npm test
```

The scripts drive a real browser, print what they find and save screenshots to `shots/`. The AI steps use scripted answers from `test/mock.js`.

## Work on it

Create a branch, open a pull request, and never commit real patient data, passwords or keys. Merging here updates the GitHub version once GitHub Pages is on. The Claude version is published separately.
