# JamesEdition poll for Royal LePage Real Estate Associates

A short mobile poll for the brokerage's luxury agents, ahead of a brokerage-paid JamesEdition membership for 2027. It is a static site (HTML, CSS, JS) on GitHub Pages. Answers are stored in n8n. This repo is public, so it holds no secrets and no answers.

| Page | What it does |
|---|---|
| `index.html` | The poll. Renders every screen from `questions.json`. |
| `index.html?preview=1` | Preview for Gina: gold "Preview" ribbon, a "Suggest a change" link on every screen, answers stored as previews and never counted. |
| `index.html?a=<token>` | Personal link: pre-fills name, email and team from the agent list in n8n. |
| `results.html?key=<key>` | Results. Without the right key it shows nothing. The key is not in this repo. |

## Edit the questions

Everything is in `questions.json`. Each screen has:

- `id`: unique, never reused. Answers are stored under it.
- `type`: `welcome`, `info`, `single`, `multi`, `text` or `end`.
- `title`, `body`: the copy.
- `options`: list of answers (`single` and `multi`).
- `max`: most picks allowed (`multi`). `exclusive`: options that clear the others, such as "None".
- `required`: `true` or `false`.
- `maxLength`: limit for `text` answers.
- `visual`: the drawing on an `info` screen (`stats`, `threshold`, `listing`, `promoted`, `newsletter`).
- `image`: an image URL that replaces the drawing, for example the real newsletter example on `info_newsletter`.
- `estimate` (on the listing-count questions): bucket values used by the results page for the listing estimate.

To add, remove or reorder a screen, edit the list and push. No code change is needed. The n8n workflow checks every answer against the live `questions.json`, so it follows your edit too. If you rename an option after people have voted, their old answer no longer matches. Add a new option instead.

## Redeploy

Commit and push to `main`. GitHub Pages republishes in about a minute. Check that `questions.json` is still valid JSON first, for example with `python3 -m json.tool questions.json`.

## Where the data lives

All of it is in n8n (james-edition.app.n8n.cloud, Perlin's personal project):

| Workflow | Webhook | Purpose |
|---|---|---|
| RLP poll · submit | `POST /webhook/rlp-poll-submit` | Checks and saves votes and preview notes |
| RLP poll · results | `GET /webhook/rlp-poll-results?key=` | Data for `results.html` |
| RLP poll · agent lookup | `GET /webhook/rlp-poll-agent?a=` | Pre-fills personal links |

| Data table | Holds |
|---|---|
| `rlp_poll_responses` | One row per email (`response_key` is `live:<email>`; previews are `preview:<email>`). Answers in `answers_json`. |
| `rlp_poll_feedback` | Gina's preview notes, by screen. |
| `rlp_poll_agents` | Optional agent list for personal links: `token`, `name`, `email`, `team`. |

Voting again from the same email replaces the earlier answers. IP addresses are not used: agents on the office Wi-Fi share one.

## Personal links

Add one row per agent to `rlp_poll_agents` with a random token of 12 characters or more (for example from `python3 -c "import secrets; print(secrets.token_urlsafe(9))"`). Send each agent `https://<site>/?a=<token>`. The results page then also lists who hasn't voted.

## QR code

`assets/qr-poll.png` points to the live poll. Rebuild it if the address changes:

```
python3 -m pip install qrcode pillow
python3 -c "import qrcode; qrcode.make('<live url>', box_size=16, border=2).save('assets/qr-poll.png')"
```
