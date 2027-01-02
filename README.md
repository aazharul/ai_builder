# Tulu prototype

Clickable prototype of Tulu: a hospital describes a tool, Tulu builds and tests it, a named person approves it, staff use it. Plain HTML, CSS and JavaScript, no build step.

- [Open on GitHub](https://aazharul.github.io/ai_builder/): no sign-in. Add your own AI key in Settings to build tools
- [Open in Claude](https://claude.ai/artifact/8dtCSau2qQGDPkh9U2y93o): builds with your Claude account, no key needed

> **Not for real patient data.** Every hospital, person and record here is made up. Access rules run in the browser, and hospital connections, sign-in and messages are simulated.

## Run it

```bash
npm start
```

Then open the address it prints.

Syncing between devices works only in the Claude version. Elsewhere, everything stays in your browser.

## Build with your own key

Open **Settings**, choose a provider and paste an API key. OpenAI is the default. Google Gemini, Anthropic, OpenRouter and any provider that accepts OpenAI-style requests from a web page also work.

- The key stays in your browser: until you close the tab, or until you remove it if you tick "Remember on this device".
- The page sends it straight to the provider you chose. There is no Tulu server.
- Tools written by AI run in a locked frame and cannot read it.
- Use a key made for this, with a monthly spending limit. Never put a key in this repository.

## Where things are

| File | What it does |
| --- | --- |
| `js/brand.js` | The hospital's name, logo and colour. Every screen and tool follows it |
| `js/team.js` | Home, problem list, two people side by side, monthly review |
| `js/app.js` | Routing, the builder, approval, access, security answers, settings, syncing |
| `js/platform.js` | Made-up hospital, roles, hospital policy, and the gate every record request goes through |
| `js/sandbox.js` | Locked frame that AI-written tools run in, and the safety checks |
| `js/samples.js` | The five ready tools |
| `js/builder.js` | AI prompts and reading the answers |
| `js/llm.js` | Settings form for your own key, and calls to each AI provider |
| `js/data.js`, `js/datapage.js` | File import, patient matching, data sources |
| `js/qr.js` | QR codes (third party, MIT, see the notice in the file) |

## Rules worth keeping

- AI-written code never gets network access or direct data access. It can only call `tulu.*` and `ui.*`.
- Hospital policy in `platform.js` caps what any tool can give a role.
- The tool never diagnoses, suggests treatment or ranks patients.
- Never show a test score. List what passed, what failed and what nobody tested.
- Any change to a tool clears its tests. Access can be taken away at once, but giving it needs approval.
- Never commit a customer's name or logo. This repository is public.
- Keep copy short: one headline and one line per screen.

## Test

```bash
npm install
npx playwright install chromium
npm test
```

The scripts drive a real browser, print what they find and save screenshots to `shots/`. The AI steps use scripted answers from `test/mock.js`, and `test/key.js` fakes the provider, so no real key is needed.

## Work on it

Create a branch, open a pull request, and never commit real patient data, passwords or keys. After changing any file in `js/` or `style.css`, run `npm run stamp` before you commit, so returning visitors get the new files. Merging here updates the GitHub version within a few minutes. The Claude version is published separately.
