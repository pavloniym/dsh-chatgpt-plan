# Changelog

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
