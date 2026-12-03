[![Netlify Status](https://api.netlify.com/api/v1/badges/73a97107-1d28-4aed-83e2-5e1dcb0ecdfe/deploy-status)](https://app.netlify.com/projects/onlineonesite/deploys)

# Online One Consulting website

One-page sales site for Online One Consulting (OnlineOne LLC): websites, AI tools and IT for Indiana small businesses.

It is plain HTML, CSS and JavaScript. The only build step copies `site/` to `dist/` and fills in the site URL.

| File | What it is |
|---|---|
| `site/index.html` | All page content: headline, pricing, AI services, FAQ, contact form |
| `site/styles.css` | Styles (colors are at the top under `:root`) |
| `site/main.js` | Phone number setting, contact form (EmailJS REST API, spam checks) |
| `site/chat.js` | AI chat widget (talks to `/api/chat`) |
| `netlify/functions/chat.mjs` | AI chat backend: Claude API call, system prompt, lead capture, rate limits |
| `netlify.toml` | Runs `scripts/build.mjs`, publishes `dist/`, sets security headers (CSP, HSTS, etc.) |
| `scripts/build.mjs` | Copies `site/` to `dist/` and fills in the site URL |
| `tests/` | Tests for the chat function (`npm test`) |

## AI chat setup

The chat needs one environment variable in Netlify (Project configuration > Environment variables):

- `ANTHROPIC_API_KEY`: an API key from console.anthropic.com. Scope it to Functions. Never put it in any file in `site/`.
- `CHAT_MODEL` (optional): defaults to `claude-haiku-5-5` (low cost, fast). Set `claude-opus-5-5` for smarter but slower and pricier answers.

Also set a monthly spend limit in the Anthropic Console. Without the key, the chat politely tells visitors to call.
Leads the bot collects are emailed through the same EmailJS template as the contact form.

## Common edits

- **Show the Call buttons:** set `PHONE` at the top of `site/main.js` (digits only).
- **Change packages:** edit the `#pricing` section in `site/index.html`. Prices are not shown on purpose; visitors call or request a quote.
- **Change the phone number:** update `PHONE` in `site/main.js` and the `tel:` links and `telephone` in `site/index.html`.
- **Site URL / custom domain:** source files use the placeholder `https://SITE_URL`. The Netlify build (`scripts/build.mjs`) fills in Netlify's primary URL, so connecting a custom domain in Netlify updates the canonical, Open Graph, JSON-LD, robots and sitemap URLs on the next deploy. Set a `SITE_URL` env var only to override it.
- **Chat answers:** edit `SYSTEM_PROMPT` in `netlify/functions/chat.mjs` when services change.

## Preview locally

```sh
npx serve site          # static preview; the chat shows "offline"
npx netlify-cli dev     # full preview including the chat (needs ANTHROPIC_API_KEY)
```
