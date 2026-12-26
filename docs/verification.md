# Verification

## 0.2.0

Static review and distribution packaging only. No plugin execution, fixture suite, model requests, sign-in or live DSH smoke run. Cache reuse on the ChatGPT plan route needs confirmation from server-reported usage during ordinary work.

## Earlier releases

- Run `node --test` for the offline suite: native client slots (RU and EN), popup safety and fallback, signed synthetic OAuth, model catalog, streaming, token refresh, quota failures, relay credential separation, revocation and host admission.
- Local Web runtime: DeepSeek Harness 0.3.0-rc.4 loaded the plugin alongside Balance Bar. Anonymous settings requests got HTTP 401; authenticated requests succeeded. The UI was exercised in Chromium. A local fixture stood in for OpenAI, with real signature verification against a fixture JWKS. The native settings section displayed the connection; the toggle hid and restored the footer; the DSH Models page listed the custom ChatGPT Plan provider. The README sidebar image is from a Chromium run with a fixture connection status. The settings and model picker screenshots were provided separately and illustrate the real UI, not the offline test inputs.
- No live OpenAI subscription, real prompts, quota charges, or native Electron build were tested. The browser profile and credentials used for checking were disposable.
