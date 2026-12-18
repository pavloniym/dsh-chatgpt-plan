# ChatGPT Plan for DeepSeek Harness

Use eligible ChatGPT plan models as your **primary DSH chat model**, not as a Codex subprocess or subagent. The plugin runs locally, supports English and Russian, and does not ask for an API key.

[Русский](README.md) · [MIT](LICENSE) · [OpenAI documentation](https://developers.openai.com/siwc/token-sharing-open-source)

1. In local DeepSeek Harness, open **Plugins → Add plugin** and enter `https://github.com/pavloniym/dsh-chatgpt-plan`. Restart DSH.
2. Go to **Settings → ChatGPT Plan**, sign in on the official OpenAI page, and authorize plan usage. Both the browser and the DSH host must be on the same machine.
3. Choose a model under **ChatGPT Plan** in DSH's normal model picker. Nothing replaces your default model unless you select it.

The settings entry handles authentication, availability, and an optional status display next to [Balance Bar](https://github.com/pavloniym/dsh-balance-bar) in the sidebar. OpenAI documents a shared five-hour Plus window and no such window for Pro. The public integration does not expose a five-hour or weekly percentage, so the plugin shows observed availability, not estimated quotas. It links to [ChatGPT Usage](https://chatgpt.com/settings/usage) for the actual count and controls. A refresh checks status without running inference. A quota error pauses inference until you manually retry. There is no account rotation, unsupported API use, or fallback to separate API billing.

The controller uses loopback-only OAuth and relay sockets. OpenAI receives DSH's request and attached context, but no access to ChatGPT conversation history is granted to the plugin. OpenAI tokens are stored by the DSH credential service, which may use an owner-only file rather than an encrypted keychain. No Codex credential files, telemetry, custom update client, or remote proxy. Sign out before uninstalling. If revocation cannot be confirmed, disconnect the app in ChatGPT settings. Access is subject to [OpenAI's terms](https://openai.com/policies/sign-in-with-chatgpt-terms/) and preview availability.

## Screenshots

![ChatGPT card below Balance Bar with an empty quota track](docs/images/sidebar.png)

*A dash means the exact remaining quota is unavailable.*

![ChatGPT Plan settings after reaching a usage limit](docs/images/settings-en.png)

![ChatGPT Plan models in the standard DeepSeek Harness model picker](docs/images/model-picker.png)

*The model list depends on your account and plan.*

Run `npm test` for offline fixture tests. No real account or model calls are needed. See [Third-party notices](THIRD_PARTY_NOTICES.md).
