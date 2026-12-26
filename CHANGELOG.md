# Changelog

## 0.2.0

- Group matching GPT-5.6–5.9 and GPT-6 prefixes by installation, registration and model. Keep implicit caching, mark stable instructions and earlier tool batches, and support switching back to separate chat keys.
- Stabilize DSH function order, preserve forced tool choices, encrypted reasoning replay and hosted tools. Stop adding markers for a model after a specific marker rejection. Never prewarm or automatically resend inference.
- Show weighted read ratios, input and optional write counts, prefix changes and missing usage in English and Russian. Keep diagnostic digests in memory only.
- Add an optional local pause after a reported input exceeds its DSH window. Recheck cancellation and plan blocks before sending. Back off after temporary plan checks and token refresh failures. Preserve upstream request and retry headers.
- This release was reviewed statically. Runtime behavior and cache improvements have not been measured.

## 0.1.3

- Register ChatGPT Plan against the live DeepSeek Harness provider registry instead of saving the relay's temporary loopback port. Remove the plugin's own stale 0.1.2 route even if model discovery is offline; keep the existing sign-in.
- Add an optional DSH context window override, separate from the provider's actual request limit and plan quotas. Auto keeps 128,000; manual values above that only apply to exact model IDs with a published upper bound.
- Add regression tests for restart, stale routes, unavailable upstream and recovery. Verify native ACP model selection and Responses streaming using an offline fixture on DSH 0.3.0-rc.4.

## 0.1.2

- Add a compact usage track under the ChatGPT status. When OpenAI does not provide the remaining quota, show an unfilled track and a dash, never 0%.

## 0.1.1

- Place the ChatGPT status in a compact, full-width row below Balance Bar instead of sharing its horizontal space.
- Use an OpenAI-compatible UUID URN for Sign in with ChatGPT, persist it before first authorization, and normalize any legacy UUID without changing the saved account registration.
- Verified native footer geometry in DSH 0.3.0-rc.4 at 264 px and 185 px, and the live OpenAI redirect to sign-in without logging in.
