# ChatGPT Plan for DeepSeek Harness

Use eligible ChatGPT plan models as your **primary DSH chat model**, not as a Codex subprocess or subagent. The plugin runs locally, supports English and Russian, and does not ask for an API key.

[Русский](README.md) · [MIT](LICENSE) · [OpenAI documentation](https://developers.openai.com/siwc/token-sharing-open-source)

1. In local DeepSeek Harness, open **Plugins → Add plugin** and enter `https://github.com/pavloniym/dsh-chatgpt-plan`. Restart DSH.
2. Go to **Settings → ChatGPT Plan**, sign in on the official OpenAI page, and authorize plan usage. Both the browser and the DSH host must be on the same machine.
3. Choose a model under **ChatGPT Plan** in DSH's normal model picker. Nothing replaces your default model unless you select it.

Requires DSH **0.3.0-rc.4** with local credentials and the runtime provider registry. Fully restart DSH after upgrading from 0.1.2; the stale relay route is removed without signing you out. A separate ACP process needs the plugin in its own profile and the same local DSH home.

The settings entry handles authentication, availability, and an optional status display next to [Balance Bar](https://github.com/pavloniym/dsh-balance-bar) in the sidebar. OpenAI documents a shared five-hour Plus window and no such window for Pro. The public integration does not expose a five-hour or weekly percentage, so the plugin shows observed availability, not estimated quotas. It links to [ChatGPT Usage](https://chatgpt.com/settings/usage) for the usage information and controls OpenAI makes available. A refresh checks status without running inference. An official app or plan usage-limit error pauses inference until you manually retry. There is no account rotation, unsupported API use, or fallback to separate API billing.

The controller uses loopback-only OAuth and relay sockets. OpenAI receives DSH's request and attached context, but no access to ChatGPT conversation history is granted to the plugin. OpenAI tokens are stored by the DSH credential service, which may use an owner-only file rather than an encrypted keychain. No Codex credential files, telemetry, custom update client, or remote proxy. Sign out before uninstalling. If revocation cannot be confirmed, disconnect the app in ChatGPT settings. Access is subject to [OpenAI's terms](https://openai.com/policies/sign-in-with-chatgpt-terms/) and preview availability.

## Context window

Open **Settings → ChatGPT Plan → DSH context window**. Auto keeps 128,000 tokens. The manual range, 65,536–1,050,000, sets the local model window DSH uses to decide when to compact the conversation. DSH reserves space for the reply, so this is not a single-message limit. Values above 128,000 apply only to exact [GPT‑6.3 Astra](https://developers.openai.com/api/docs/models/gpt-6.3-astra), [GPT‑6.2 Astra](https://developers.openai.com/api/docs/models/gpt-6.2-astra), and [GPT‑6.2 Sol](https://developers.openai.com/api/docs/models/gpt-6.2-sol) IDs, bounded by their published API limits. Sign in with ChatGPT does not guarantee those windows; lower the value if OpenAI rejects a long request. Other models remain at 128,000 or below. This does not change the output limit or plan quotas.

## Screenshots

![ChatGPT card below Balance Bar with an empty quota track](docs/images/sidebar.png)

*A dash means the exact remaining quota is unavailable.*

![ChatGPT Plan settings after reaching a usage limit](docs/images/settings-en.png)

![ChatGPT Plan models in the standard DeepSeek Harness model picker](docs/images/model-picker.png)

*The model list depends on your account and plan.*

Run `npm test` for offline fixture tests. No real account or model calls are needed. Use `node scripts/smoke-acp.mjs /path/to/dsh` in a Linux loopback-only network namespace for the native ACP smoke test. See [Third-party notices](THIRD_PARTY_NOTICES.md).
