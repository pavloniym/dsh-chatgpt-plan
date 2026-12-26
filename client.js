window.__ModuleLoader__.load({
  id: 'dsh-chatgpt-plan',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const ID = 'dsh-chatgpt-plan';
    const PREFIX = '/_dsh/' + ID;
    const USAGE = 'https://chatgpt.com/settings/usage';
    const CONNECTIONS = 'https://chatgpt.com/#settings/Connectors';
    const PREFERENCE = ID + '.sidebar.v1';
    const AUTO_CONTEXT = 128000;
    const CONTEXT_FLOOR = 65536;
    const CONTEXT_CEILING = 1050000;
    const STATES = new Set(['signed-out', 'authorizing', 'ready', 'plan-disabled', 'exhausted', 'reauthorize', 'unavailable']);

    const en = {
      title: 'ChatGPT plan',
      subtitle: 'Use your ChatGPT plan for supported models in DeepSeek Harness.',
      reconnect: 'Reload models',
      cache: 'Prompt cache',
      guard: 'Pause after an input exceeds the DSH window',
      guardHint: 'Uses actual input tokens from the response. The first oversized request and concurrent requests can still complete. New requests in this DSH process stop until you resume, disable this option or restart.',
      paused: 'Requests paused locally',
      resume: 'Resume new requests',
      optimize: 'Reuse matching prefixes across local chats and forks',
      optimizeHint: 'For GPT-5.6 and GPT-6, group requests by this installation, sign-in and model. Mark shared instructions and earlier tool results for reuse. Turn off to keep separate DSH chat keys and automatic caching. Changing this setting resets local counters.',
      cacheDetails: 'Cached input / total input as reported by OpenAI. Totals include measured requests since startup or reset, across all chats. These figures do not show your remaining quota.',
      cacheEmpty: 'No responses observed yet.',
      cacheStandard: 'Automatic caching',
      cacheGrouped: 'Shared key',
      cacheMarked: 'Shared key and explicit breakpoints',
      cacheInput: 'Input tokens',
      cacheLatest: 'Last request',
      cacheSeries: 'Last chat and model',
      cacheTotal: 'All chats',
      cacheWrites: 'Written to cache on the last request',
      cacheFresh: 'Input without a cache read',
      cacheMissing: 'Streams without usable cache data',
      cacheRequests: 'Measured requests',
      cacheReset: 'Reset local counters',
      cacheLimited: 'OpenAI rejected a cache marker. New requests for that model use automatic caching until restart or a mode change. The plugin did not resend the request.',
      cacheOversize: 'The reported input exceeded the DSH context window. Check inherited history, attachments and context extensions before continuing.',
      cacheMismatch: 'OpenAI removed reasoning because the replayed prefix changed.',
      cacheTemporary: 'OpenAI could not verify plan availability. Requests are paused briefly.',
      cacheFirst: 'First observation for this chat.',
      cacheUnknown: 'No chat identifier to compare requests.',
      cacheSettings: 'Model or generation settings changed.',
      cacheTools: 'Tool definitions changed.',
      cacheHistory: 'Earlier messages or tool results changed.',
      cacheSame: 'The normalized input is identical.',
      cacheExtended: 'The previous input is intact. New items were appended.',
      account: 'Account',
      usage: 'Usage',
      settings: 'Appearance',
      context: 'Context in DeepSeek Harness',
      contextDetails: 'This controls DSH’s context window and when it compacts chat history. It does not confirm the OpenAI limit or change your plan quotas.',
      contextUnknown: 'Models with no known limit stay at or below 128,000 tokens. Known models may support more; Sign in with ChatGPT does not guarantee their published API window.',
      contextCurrent: 'Current local setting:',
      contextAuto: 'Auto',
      contextCustom: 'Custom cap',
      contextSize: 'Context size (tokens)',
      contextRange: 'Allowed whole tokens:',
      contextSave: 'Save size',
      contextReset: 'Restore Auto',
      contextSaving: 'Saving context size…',
      contextSaved: 'Context size saved.',
      contextSavedStale: 'Context size accepted, but the latest setting could not be confirmed. Refresh the status.',
      contextFailed: 'Couldn’t save the context size. Try again.',
      contextUnavailable: 'Local context settings are unavailable. Reload the plugin or refresh the status.',
      'signed-out': 'Signed out',
      authorizing: 'Waiting for sign-in',
      ready: 'Connected',
      'plan-disabled': 'Plan usage not authorized',
      exhausted: 'Usage limit reached',
      reauthorize: 'Sign in again',
      unavailable: 'Unavailable',
      loading: 'Checking…',
      refreshing: 'Refreshing…',
      signin: 'Sign in with ChatGPT',
      signout: 'Sign out',
      confirmSignout: 'Disconnect this account from the plugin?',
      cancel: 'Cancel',
      refresh: 'Refresh status',
      retry: 'Resume after checking usage',
      officialUsage: 'Open ChatGPT usage',
      quotaUnavailable: 'Remaining quota unavailable',
      officialConnections: 'Open ChatGPT connections',
      models: 'Available models',
      chooser: 'For a new chat, choose a model under ChatGPT Plan in the model picker.',
      sidebar: 'Show ChatGPT status in the sidebar',
      sidebarDetails: 'Show a status card below the balance bar. No account email or token is displayed.',
      quota: 'OpenAI doesn’t provide remaining weekly or five-hour percentages through this integration. For available usage details, open ChatGPT.',
      plus: 'On Plus, the five-hour allowance is shared across apps using your ChatGPT plan.',
      pro: 'The shared five-hour limit for this integration does not apply to Pro.',
      failed: 'Couldn’t complete the action. Try again.',
      popup: 'The sign-in window did not open. Use the link below.',
      authorize: 'Continue on OpenAI',
      disconnected: 'Signed out on this device.',
      revoke: 'Signed out on this device. Remote revocation could not be confirmed; disconnect the app in ChatGPT.',
      stale: 'Couldn’t refresh. The last known status is shown.',
      updated: 'Last checked',
      usageReached: 'Check the applicable limit in ChatGPT before resuming requests.',
      external: 'opens in a new tab',
    };
    const ru = {
      title: 'Подписка ChatGPT',
      subtitle: 'Используй подписку ChatGPT для поддерживаемых моделей в DeepSeek Harness.',
      reconnect: 'Загрузить модели заново',
      cache: 'Кэш промпта',
      guard: 'Приостанавливать запросы после превышения окна DSH',
      guardHint: 'Проверка идёт по числу входных токенов в ответе. Первый большой запрос и уже отправленные параллельные запросы пройдут. Пауза для всех чатов в этом процессе DSH действует до ручного продолжения, отключения защиты или перезапуска.',
      paused: 'Отправка приостановлена локально',
      resume: 'Разрешить новые запросы',
      optimize: 'Повторно использовать общее начало локальных чатов и веток',
      optimizeHint: 'Для GPT‑5.6 и GPT‑6 ключ общий в пределах установки, регистрации и модели. Плагин отмечает начальные инструкции и результаты инструментов для кэширования. При отключении остаются отдельные ключи чатов DSH и автоматический кэш. Смена режима сбрасывает локальные счётчики.',
      cacheDetails: 'Из кэша / всего входных токенов по данным OpenAI. Итог учитывает запросы с известными данными с запуска или сброса. Остаток подписки здесь не учитывается.',
      cacheEmpty: 'Пока нет ответов для анализа.',
      cacheStandard: 'Автоматический кэш',
      cacheGrouped: 'Общий ключ',
      cacheMarked: 'Общий ключ и явные точки кэша',
      cacheInput: 'Входные токены',
      cacheLatest: 'Последний запрос',
      cacheSeries: 'Последний чат и модель',
      cacheTotal: 'Все чаты',
      cacheWrites: 'Записано в кэш в последнем запросе',
      cacheFresh: 'Вход без чтения из кэша',
      cacheMissing: 'Потоки без данных о кэше',
      cacheRequests: 'Запросы с данными',
      cacheReset: 'Сбросить локальную статистику',
      cacheLimited: 'OpenAI отклонил метку кэша. До перезапуска или смены режима для этой модели остаётся автоматическое кэширование. Плагин не повторял запрос.',
      cacheOversize: 'Фактический вход превысил окно DSH. Перед продолжением проверь унаследованную историю, вложения и расширения контекста.',
      cacheMismatch: 'OpenAI исключил часть рассуждений из-за изменения префикса.',
      cacheTemporary: 'OpenAI не смог проверить доступность подписки. Отправка временно приостановлена.',
      cacheFirst: 'Первое наблюдение для этого чата.',
      cacheUnknown: 'Нет идентификатора чата для сравнения.',
      cacheSettings: 'Изменилась модель или настройки генерации.',
      cacheTools: 'Изменились описания или набор инструментов.',
      cacheHistory: 'Изменилась история сообщений или результатов инструментов.',
      cacheSame: 'Нормализованный вход совпадает с предыдущим.',
      cacheExtended: 'Предыдущий вход сохранён. Новые элементы добавлены в конец.',
      account: 'Аккаунт',
      usage: 'Лимиты',
      settings: 'Внешний вид',
      context: 'Контекст в DeepSeek Harness',
      contextDetails: 'Этот размер задаёт окно контекста и влияет на то, когда DSH сжимает историю чата. Он не подтверждает лимит OpenAI и не меняет квоты подписки.',
      contextUnknown: 'У моделей без известного лимита окно не превышает 128 000 токенов. У известных моделей оно может быть больше, но вход через ChatGPT не гарантирует окно, заявленное для API.',
      contextCurrent: 'Текущая локальная настройка:',
      contextAuto: 'Авто',
      contextCustom: 'Свой размер',
      contextSize: 'Размер контекста (токены)',
      contextRange: 'Допустимое целое число токенов:',
      contextSave: 'Сохранить размер',
      contextReset: 'Вернуть авто',
      contextSaving: 'Сохраняем размер контекста…',
      contextSaved: 'Сохранено.',
      contextSavedStale: 'Настройка принята, но новое значение не удалось подтвердить. Обнови статус.',
      contextFailed: 'Не удалось сохранить размер контекста. Попробуй ещё раз.',
      contextUnavailable: 'Локальная настройка контекста недоступна. Перезагрузи плагин или обнови статус.',
      'signed-out': 'Вход не выполнен',
      authorizing: 'Ожидание входа',
      ready: 'Подключено',
      'plan-disabled': 'Нет разрешения на использование подписки',
      exhausted: 'Достигнут лимит',
      reauthorize: 'Нужно войти снова',
      unavailable: 'Недоступно',
      loading: 'Проверяем…',
      refreshing: 'Обновляем…',
      signin: 'Войти через ChatGPT',
      signout: 'Выйти',
      confirmSignout: 'Отключить этот аккаунт от плагина?',
      cancel: 'Отмена',
      refresh: 'Обновить статус',
      retry: 'Возобновить после проверки лимита',
      officialUsage: 'Открыть лимиты в ChatGPT',
      quotaUnavailable: 'Остаток квоты недоступен',
      officialConnections: 'Открыть подключения в ChatGPT',
      models: 'Доступные модели',
      chooser: 'Для нового чата выбери модель провайдера ChatGPT Plan в списке моделей.',
      sidebar: 'Показывать статус ChatGPT в боковой панели',
      sidebarDetails: 'Карточка появится под полоской баланса. Почта и токены не отображаются.',
      quota: 'OpenAI не отдаёт этой интеграции проценты остатка за неделю и за пять часов. Доступные данные об использовании можно посмотреть в ChatGPT.',
      plus: 'На Plus пятичасовой лимит общий для приложений, которые используют твою подписку ChatGPT.',
      pro: 'Общий пятичасовой лимит этой интеграции не применяется на Pro.',
      failed: 'Не удалось выполнить действие. Попробуй ещё раз.',
      popup: 'Окно входа не открылось. Воспользуйся ссылкой ниже.',
      authorize: 'Продолжить на сайте OpenAI',
      disconnected: 'На этом устройстве ты вышел из аккаунта.',
      revoke: 'На этом устройстве ты вышел из аккаунта. Отзыв доступа на сервере не подтверждён: отключи приложение в ChatGPT.',
      stale: 'Не удалось обновить. Показан последний известный статус.',
      updated: 'Последняя проверка',
      usageReached: 'Проверь действующий лимит в ChatGPT, прежде чем возобновлять запросы.',
      external: 'откроется в новой вкладке',
    };

    const css = `
      .dshcp { color: var(--dsw-alias-label-primary, inherit); }
      .dshcp-panel { min-width: 0; max-width: 680px; font-size: 14px; line-height: 1.5; }
      .dshcp-cache { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 170px), 1fr)); gap: 8px; margin: 10px 0; }
      .dshcp-cache div { border: 1px solid var(--dsw-alias-border-l2, #8885); border-radius: var(--dsw-radius-md, 8px); padding: 8px 10px; min-width: 0; overflow-wrap: anywhere; }
      .dshcp-cache dd { margin: 2px 0 0; font-variant-numeric: tabular-nums; }
      .dshcp-cache strong { font-size: 19px; display: block; }
      .dshcp-cache small { font-size: 12px; }
      .dshcp-warning { border-inline-start: 3px solid var(--dsw-alias-state-warning-primary, #ca7b19); padding-inline-start: 8px; }
      .dshcp-panel h2 { margin: 0; font-size: 16px; }
      .dshcp-panel h3 { margin: 20px 0 6px; font-size: 13px; font-weight: 650; }
      .dshcp-panel p { margin: 5px 0; overflow-wrap: anywhere; }
      .dshcp .dshcp-muted { color: var(--dsw-alias-label-secondary, inherit); }
      .dshcp-row { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
      .dshcp-panel .dshcp-row { margin-top: 9px; }
      .dshcp-button { color: inherit; background: transparent; border: 1px solid var(--dsw-alias-border-l2, #8888); border-radius: var(--dsw-radius-md, 8px); padding: 6px 10px; font: inherit; line-height: 1.4; cursor: pointer; text-align: start; text-decoration: none; }
      .dshcp-button:hover:not(:disabled), .dshcp-footer:hover { background-color: var(--dsw-alias-interactive-bg-hover, #8881); }
      .dshcp-button:disabled { opacity: .58; cursor: default; }
      .dshcp-button:focus-visible, .dshcp-footer:focus-visible, .dshcp input:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary, #4d6bfe); outline-offset: 2px; }
      .dshcp-preference { display: flex; gap: 8px; align-items: baseline; }
      .dshcp-preference input { margin-inline: 0; }
      .dshcp-context { margin: 0; padding: 0; border: 0; min-width: 0; }
      .dshcp-context-size { flex: 0 1 11rem; min-width: 0; max-width: 100%; box-sizing: border-box; font-variant-numeric: tabular-nums; }
      .dshcp-context-size[aria-invalid=true] { border-color: var(--dsw-alias-state-error-primary, #c94f4f); }
      .dshcp-context-label { display: block; margin-top: 8px; }
      .dshcp-context .dshcp-row { margin-top: 4px; }
      /* The DSH slot and item wrappers are display:contents. Wrap their
         flex parent only while our full-width card is actually present. */
      :has(> [data-slot="sidebar.footer.action"] .dshcp-footer) { flex-wrap: wrap; }
      .dshcp-footer { flex: 0 0 100%; min-width: 0; box-sizing: border-box; display: grid; grid-template-columns: auto auto minmax(0, 1fr); align-items: center; gap: 3px 6px; width: 100%; padding: 5px 8px; min-height: 36px; border-radius: var(--dsw-radius-md, 8px); color: inherit; font-size: 12px; line-height: 1.35; text-decoration: none; -webkit-app-region: no-drag; }
      .dshcp-footer strong { flex: none; white-space: nowrap; }
      .dshcp-footer .dshcp-muted { min-width: 0; margin-inline-start: auto; text-align: end; overflow-wrap: anywhere; }
      .dshcp-quota { grid-column: 1 / -1; display: flex; align-items: center; gap: 8px; min-width: 0; }
      .dshcp-quota-track { flex: 1; min-width: 0; height: 4px; border-radius: 999px; background: var(--dsw-alias-bg-skeleton, rgba(127, 127, 127, .2)); }
      .dshcp-quota-empty { color: var(--dsw-alias-label-secondary, inherit); font-size: 11px; line-height: 1; }
      .dshcp-indicator { border-radius: 50%; width: 7px; height: 7px; flex: 0 0 7px; background: var(--dsw-alias-label-tertiary, #888); }
      .dshcp-indicator[data-state=ready] { background: var(--dsw-alias-state-success-primary, #32a571); }
      .dshcp-indicator[data-state=exhausted] { background: var(--dsw-alias-state-warning-primary, #ca7b19); }
      .dshcp-indicator[data-state=reauthorize] { background: var(--dsw-alias-state-error-primary, #c94f4f); }
    `;

    function validAuthorization(url) {
      try {
        const parsed = new URL(url);
        return parsed.origin === 'https://auth.openai.com' &&
          parsed.pathname === '/api/accounts/authorize' &&
          !parsed.username && !parsed.password && !parsed.hash
          ? parsed.href : null;
      } catch { return null; }
    }

    function contextFor(body) {
      const { contextBudget: tokens, minContextBudget: min, maxContextBudget: max } = body;
      if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) ||
          min < CONTEXT_FLOOR || min > AUTO_CONTEXT || max < AUTO_CONTEXT || max > CONTEXT_CEILING) return null;
      if (tokens !== null && (!Number.isSafeInteger(tokens) || tokens < min || tokens > max)) return null;
      return { tokens, min, max };
    }

    function parseDraft(value, context) {
      if (!context || !/^\d+$/.test(value ?? '')) return null;
      const tokens = Number(value);
      return Number.isSafeInteger(tokens) && tokens >= context.min && tokens <= context.max ? tokens : null;
    }

    function parseStatus(body) {
      if (!body || !STATES.has(body.state)) throw new Error('Invalid status response');
      return {
        state: body.state,
        context: contextFor(body),
        cache: typeof body.cache?.optimize === 'boolean' && body.cache.totals ? body.cache : null,
        plan: typeof body.plan === 'string' ? body.plan.toLowerCase() : null,
        models: Number.isSafeInteger(body.models) && body.models >= 0 ? body.models : 0,
        updatedAt: Number.isFinite(body.updatedAt) && body.updatedAt > 0 && body.updatedAt <= 8640000000000000
          ? body.updatedAt : null,
      };
    }

    function readPreference() {
      try { return window.localStorage.getItem(PREFERENCE) !== 'hide'; } catch { return true; }
    }

    function createRuntime() {
      const listeners = new Set();
      const requests = new Set();
      let view = { status: null, stale: false, sidebar: readPreference(), refreshing: false, action: null, note: null, contextNote: null, authorizeUrl: null };
      let active = true;
      let poll = null;
      let inFlight = null;
      let awaitingSignInUntil = 0;
      let revision = 0;
      function update(patch) {
        if (!active) return;
        view = { ...view, ...patch };
        for (const listener of listeners) listener();
      }
      async function request(method, action, payload = {}) {
        const controller = new AbortController();
        requests.add(controller);
        const timeout = setTimeout(() => controller.abort(), method === 'POST' ? 60000 : 15000);
        const transport = globalThis.__DSH_TRANSPORT__;
        const options = {
          method, signal: controller.signal, credentials: 'same-origin',
          headers: method === 'POST' ? { 'content-type': 'application/json' } : {},
          body: method === 'POST' ? JSON.stringify(payload) : undefined,
        };
        try {
          const response = await (typeof transport?.fetch === 'function'
            ? transport.fetch(PREFIX + '/' + action, options)
            : fetch(PREFIX + '/' + action, options));
          if (!response.ok) throw new Error('ChatGPT plan request failed');
          return await response.json();
        } finally {
          clearTimeout(timeout);
          requests.delete(controller);
        }
      }
      function refresh() {
        if (!active) return Promise.resolve();
        if (inFlight) return inFlight;
        const requestRevision = revision;
        update({ refreshing: true });
        inFlight = request('GET', 'status').then((body) => {
          if (requestRevision !== revision) return;
          const status = parseStatus(body);
          if (status.state !== 'authorizing') awaitingSignInUntil = 0;
          update({ status, stale: false, ...(status.state!=='authorizing' && view.authorizeUrl ? {authorizeUrl:null,note:null} : {}) });
        }).catch(() => {
          if (requestRevision === revision) update({ stale: true });
        }).finally(() => {
          inFlight = null;
          update({ refreshing: false });
        });
        return inFlight;
      }
      function schedule() {
        if (!active) return;
        clearTimeout(poll);
        poll = setTimeout(() => {
          if (!document.hidden || Date.now() < awaitingSignInUntil) void refresh().finally(schedule);
          else schedule();
        }, Date.now() < awaitingSignInUntil ? 2000 : 30000);
      }
      async function act(action) {
        if (!active || view.action) return;
        let popup = null;
        if (action === 'sign-in') {
          // Reserve the popup synchronously so browser popup blockers accept the click.
          try {
            popup = window.open('about:blank', '_blank');
            if (popup) popup.opener = null;
          } catch { if (popup) popup.close(); popup = null; }
        }
        update({ action, note: null, authorizeUrl: null });
        try {
          const result = await request('POST', action);
          if (result?.ok !== true) throw new Error('ChatGPT plan action failed');
          revision++;
          if (action === 'sign-in') {
            const url = validAuthorization(result.url);
            if (!url) throw new Error('Unexpected authorization URL');
            let opened = false;
            if (popup && !popup.closed) {
              try { popup.location.replace(url); opened = true; } catch { popup.close(); }
            }
            // Keep the fallback URL only in memory until the OAuth attempt ends.
            if (!opened) update({ note: 'popup', authorizeUrl: url });
            awaitingSignInUntil = Date.now() + 5 * 60 * 1000;
            update({ status: { ...view.status, state: 'authorizing', plan: null, models: 0, updatedAt: null }, stale: false });
          } else if (action === 'sign-out') {
            awaitingSignInUntil = 0;
            update({ status: { ...view.status, state: 'signed-out', plan: null, models: 0, updatedAt: null, cache: null }, stale: false, note: result.revoked === true ? 'disconnected' : 'revoke' });
          }
        } catch {
          if (popup && !popup.closed) popup.close();
          update({ note: 'failed' });
        } finally {
          if (inFlight) await inFlight;
          await refresh();
          schedule();
          update({ action: null });
        }
      }
      async function setContextBudget(tokens) {
        const context = view.status?.context;
        if (!active || view.action || !context || tokens === context.tokens ||
            (tokens !== null && (!Number.isSafeInteger(tokens) || tokens < context.min || tokens > context.max))) return false;
        update({ action: 'context-budget', contextNote: null });
        try {
          const result = await request('POST', 'context-budget', { tokens });
          if (result?.ok !== true) throw new Error('Rejected context size');
          revision++;
          if (inFlight) await inFlight;
          await refresh();
          const confirmed = !view.stale && view.status?.context?.tokens === tokens;
          update({ contextNote: confirmed ? 'contextSaved' : 'contextSavedStale' });
          return confirmed;
        } catch {
          update({ contextNote: 'contextFailed' });
          return false;
        } finally {
          update({ action: null });
          schedule();
        }
      }
      const onFocus = () => { void refresh().finally(schedule); };
      const onVisible = () => { if (!document.hidden) onFocus(); };
      const onStorage = (event) => {
        if (event.key === PREFERENCE || event.key === null) update({ sidebar: readPreference() });
      };
      return {
        subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
        snapshot: () => view,
        refresh,
        act,
        setContextBudget,
        clearContextNote() { if (view.contextNote) update({ contextNote: null }); },
        setSidebar(enabled) {
          try { window.localStorage.setItem(PREFERENCE, enabled ? 'show' : 'hide'); } catch { /* preference is still applied for this session */ }
          update({ sidebar: enabled });
        },
        start() {
          active = true;
          window.addEventListener('focus', onFocus);
          window.addEventListener('storage', onStorage);
          document.addEventListener('visibilitychange', onVisible);
          onFocus();
          return () => {
            active = false;
            clearTimeout(poll);
            window.removeEventListener('focus', onFocus);
            window.removeEventListener('storage', onStorage);
            document.removeEventListener('visibilitychange', onVisible);
            for (const controller of requests) controller.abort();
          };
        },
      };
    }

    function useView(runtime, locale) {
      const source = React.useMemo(() => ({
        subscribe: (listener) => locale.subscribe(listener),
        snapshot: () => locale.getSnapshot(),
      }), [locale]);
      React.useSyncExternalStore(source.subscribe, source.snapshot);
      return React.useSyncExternalStore(runtime.subscribe, runtime.snapshot);
    }

    function planName(plan) {
      if (plan === 'plus') return 'Plus';
      if (plan === 'pro' || plan?.startsWith('pro_') || plan?.startsWith('pro-')) return 'Pro';
      return '';
    }

    function Outbound({ to, t, children }) {
      return h('a', { className: 'dshcp-button', href: to, target: '_blank', rel: 'noopener noreferrer',
        'aria-label': children + ' (' + t('external') + ')' }, children, ' ↗');
    }

    const prefixLabels = {
      first: 'cacheFirst', unknown: 'cacheUnknown', settings: 'cacheSettings', tools: 'cacheTools',
      history: 'cacheHistory', same: 'cacheSame', extended: 'cacheExtended',
    };

    function cachePanel(cache, runtime, lang, t, enabled, button) {
      if (!cache) return null;
      const { totals, last, optimize } = cache;
      const format = (n) => Number.isSafeInteger(n) && n >= 0 ? n.toLocaleString(lang) : '—';
      const cell = (label, usage) => {
        const valid = usage && Number.isSafeInteger(usage.input) && usage.input > 0 &&
          Number.isSafeInteger(usage.read) && usage.read >= 0 && usage.read <= usage.input;
        return h('div', null, h('dt', { className: 'dshcp-muted' }, t(label)),
          h('dd', null, h('strong', null, valid
            ? (usage.read / usage.input).toLocaleString(lang, { style: 'percent', maximumFractionDigits: 1 }) : '—'),
          valid && h('small', null, format(usage.read), ' / ', format(usage.input))));
      };
      const sample = last?.sample;
      const timestamp = last?.at > 0 && last.at <= 8640000000000000
        ? new Date(last.at).toLocaleTimeString(lang) : null;
      const warning = (key) => h('p', { className: 'dshcp-warning', role: 'status' }, t(key));
      return h('section', { 'aria-label': t('cache') },
        h('h3', null, t('cache')),
        h('label', { className: 'dshcp-preference' },
          h('input', { type: 'checkbox', checked: optimize, disabled: !enabled,
            onChange: (event) => runtime.act(event.currentTarget.checked ? 'cache-optimized' : 'cache-standard') }),
          t('optimize')),
        h('p', { className: 'dshcp-muted' }, t('optimizeHint')),
        h('label', { className: 'dshcp-preference' },
          h('input', { type: 'checkbox', checked: cache.guard === true, disabled: !enabled,
            onChange: (event) => runtime.act(event.currentTarget.checked ? 'guard-enable' : 'guard-disable') }),
          t('guard')),
        h('p', { className: 'dshcp-muted' }, t('guardHint')),
        cache.paused && h('div', { className: 'dshcp-row' },
          warning('paused'), button('resume', () => runtime.act('guard-resume'), !enabled)),
        cache.limited && warning('cacheLimited'),
        cache.unavailableUntil > Date.now() && warning('cacheTemporary'),
        !last ? h('p', { className: 'dshcp-muted' }, t('cacheEmpty')) : h(React.Fragment, null,
          h('p', null, h('strong', null, last.model), timestamp && ' · ' + timestamp, ' · ',
            t(last.mode === 'standard' ? 'cacheStandard' : last.marked ? 'cacheMarked' : 'cacheGrouped')),
          h('dl', { className: 'dshcp-cache' },
            cell('cacheLatest', sample), last.series && cell('cacheSeries', last.series), cell('cacheTotal', totals)),
          h('p', { className: 'dshcp-muted' }, t('cacheDetails')),
          h('p', null, t('cacheRequests'), ' · ', format(totals.requests),
            totals.missing > 0 && ' · ' + t('cacheMissing') + ' · ' + format(totals.missing)),
          !sample && last.input != null && h('p', null, t('cacheInput'), ' · ', format(last.input)),
          sample && h('p', null, t('cacheFresh'), ' · ', format(sample.input - sample.read),
            sample.write != null && ' · ' + t('cacheWrites') + ' · ' + format(sample.write)),
          h('p', null, t(prefixLabels[last.change] ?? 'cacheUnknown')),
          last.mismatch && warning('cacheMismatch'),
          last.overWindow && warning('cacheOversize'),
          h('div', { className: 'dshcp-row' }, button('cacheReset', () => runtime.act('cache-reset'), !enabled)),
        ),
      );
    }

    function Settings({ runtime, locale, t }) {
      const view = useView(runtime, locale);
      const [confirm, setConfirm] = React.useState(false);
      const [contextDraft, setContextDraft] = React.useState(null);
      const enabled = view.action === null;
      const state = view.status?.state ?? (view.stale ? 'unavailable' : 'loading');
      const plan = planName(view.status?.plan);
      const canConnect = state === 'unavailable' || state === 'signed-out' || state === 'reauthorize' || state === 'plan-disabled';
      const canDisconnect = ['ready', 'plan-disabled', 'exhausted', 'reauthorize', 'unavailable'].includes(state);
      const context = view.status?.context;
      const parsedDraft = parseDraft(contextDraft, context);
      const invalid = contextDraft !== null && parsedDraft === null;
      const canSaveContext = enabled && contextDraft !== null && parsedDraft !== null && parsedDraft !== context?.tokens;
      const setBudget = async (value) => {
        if (await runtime.setContextBudget(value)) setContextDraft(null);
      };
      const restoreAuto = () => {
        if (!enabled || !context) return undefined;
        if (context.tokens !== null) return setBudget(null);
        setContextDraft(null);
        runtime.clearContextNote();
      };
      const lang = locale.getSnapshot().active?.startsWith('ru') ? 'ru' : 'en';
      const tokensLabel = (value) => Number(value).toLocaleString(lang);
      const timestamp = view.status?.updatedAt;
      const time = timestamp ? new Date(timestamp).toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' }) : null;
      const button = (label, fn, disabled = false) => h('button', { type: 'button', className: 'dshcp-button', disabled, onClick: fn }, t(label));
      return h('section', { className: 'dshcp dshcp-panel', 'aria-label': t('title') },
        h('h2', null, t('title')),
        h('p', { className: 'dshcp-muted' }, t('subtitle')),
        h('h3', null, t('account')),
        h('p', { role: 'status' }, t(state), plan ? ' · ' + plan : ''),
        state === 'ready' && h('p', { className: 'dshcp-muted' }, t('models'), ': ', view.status.models, '. ', t('chooser')),
        time && h('p', { className: 'dshcp-muted' }, t('updated'), ': ', h('time', { dateTime: new Date(timestamp).toISOString() }, time)),
        view.stale && view.status && h('p', { className: 'dshcp-muted', role: 'status' }, t('stale')),
        view.note && h('p', { role: ['failed', 'popup', 'revoke'].includes(view.note) ? 'alert' : 'status' },
          t(view.note), view.authorizeUrl && h(React.Fragment, null, ' ', h(Outbound, { to: view.authorizeUrl, t }, t('authorize'))), view.note === 'revoke' && h(React.Fragment, null, ' ', h(Outbound, { to: CONNECTIONS, t }, t('officialConnections')))),
        h('div', { className: 'dshcp-row' },
          state === 'unavailable' && button('reconnect', () => runtime.act('reconnect'), !enabled),
          canConnect && button('signin', () => runtime.act('sign-in'), !enabled),
          canDisconnect && !confirm && button('signout', () => setConfirm(true), !enabled),
          button(view.refreshing ? 'refreshing' : 'refresh', () => runtime.refresh(), view.refreshing || !enabled),
        ),
        confirm && canDisconnect && h('div', { className: 'dshcp-row' },
          h('span', null, t('confirmSignout')),
          button('signout', () => { setConfirm(false); void runtime.act('sign-out'); }, !enabled),
          button('cancel', () => setConfirm(false)),
        ),
        h('h3', null, t('usage')),
        h('p', { className: 'dshcp-muted' }, t('quota')),
        plan && h('p', { className: 'dshcp-muted' }, t(plan.toLowerCase())),
        state === 'exhausted' && h('p', null, t('usageReached')),
        h('div', { className: 'dshcp-row' },
          h(Outbound, { to: USAGE, t }, t('officialUsage')),
          state === 'exhausted' && button('retry', () => runtime.act('retry'), !enabled),
        ),
        cachePanel(view.status?.cache, runtime, lang, t, enabled, button),
        h('h3', null, t('context')),
        h('p', { className: 'dshcp-muted' }, t('contextDetails')),
        h('p', { className: 'dshcp-muted' }, t('contextUnknown')),
        context ? h('fieldset', { className: 'dshcp-context', 'aria-label': t('context'), disabled: !enabled },
          h('p', null, t('contextCurrent'), ' ', h('strong', null, t(context.tokens === null ? 'contextAuto' : 'contextCustom'), ' · ', tokensLabel(context.tokens ?? AUTO_CONTEXT))),
          h('label', { className: 'dshcp-context-label', htmlFor: 'dshcp-context-size' }, t('contextSize')),
          h('div', { className: 'dshcp-row' },
            h('input', {
              id: 'dshcp-context-size', className: 'dshcp-button dshcp-context-size', type: 'number', inputMode: 'numeric',
              min: context.min, max: context.max, step: 1, disabled: !enabled, 'aria-invalid': invalid, 'aria-describedby': 'dshcp-context-range',
              value: contextDraft ?? String(context.tokens ?? AUTO_CONTEXT),
              onChange: (event) => {
                setContextDraft(event.currentTarget.value);
                runtime.clearContextNote();
              },
              onKeyDown: (event) => {
                if (event.key === 'Enter' && canSaveContext) { event.preventDefault(); void setBudget(parsedDraft); }
              },
            }),
            button(view.action === 'context-budget' ? 'contextSaving' : 'contextSave', () => canSaveContext ? setBudget(parsedDraft) : undefined, !canSaveContext),
            button('contextReset', restoreAuto, !enabled || (context.tokens === null && contextDraft === null)),
          ),
          h('p', { className: 'dshcp-muted', id: 'dshcp-context-range' }, t('contextRange'), ' ', tokensLabel(context.min), '–', tokensLabel(context.max), '.'),
        ) : h('p', { className: 'dshcp-muted', role: 'status' }, t(view.refreshing && !view.status ? 'loading' : 'contextUnavailable')),
        view.contextNote && h('p', { role: view.contextNote === 'contextFailed' ? 'alert' : 'status' }, t(view.contextNote)),
        h('h3', null, t('settings')),
        h('label', { className: 'dshcp-preference' },
          h('input', { type: 'checkbox', checked: view.sidebar, onChange: (event) => runtime.setSidebar(event.currentTarget.checked) }),
          t('sidebar'),
        ),
        h('p', { className: 'dshcp-muted' }, t('sidebarDetails')),
      );
    }

    function Footer({ runtime, locale, t, wide }) {
      const view = useView(runtime, locale);
      if (!view.sidebar || wide === false) return null;
      const state = view.status?.state ?? (view.stale ? 'unavailable' : 'loading');
      const plan = planName(view.status?.plan);
      const label = view.status?.cache?.paused && state === 'ready' ? t('paused') : t(state);
      const description = label + ' · ' + t('quotaUnavailable') + ' · ' + t('officialUsage');
      return h('a', { className: 'dshcp dshcp-footer', href: USAGE, target: '_blank', rel: 'noopener noreferrer',
        title: (view.stale && view.status ? t('stale') + ' ' : '') + description, 'aria-label': t('title') + ': ' + description + ' (' + t('external') + ')' },
        h('span', { className: 'dshcp-indicator', 'data-state': view.status?.cache?.paused ? 'exhausted' : state, 'aria-hidden': true }),
        h('strong', null, plan ? 'ChatGPT ' + plan : 'ChatGPT'),
        h('span', { className: 'dshcp-muted' }, label),
        h('span', { className: 'dshcp-quota', 'aria-hidden': 'true' },
          h('span', { className: 'dshcp-quota-track' }),
          h('span', { className: 'dshcp-quota-empty' }, '—'),
        ),
      );
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        const runtime = createRuntime();
        ctx.effect(() => ctx.locale.register(ID, { ru, en }), ID + ': translations');
        const t = ctx.locale.bind(ID);
        const inject = () => ({ runtime, locale: ctx.locale, t });
        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section', id: ID, order: 41, label: () => t('title'), inject,
        }, Settings));
        ctx.slots.inject('sidebar.footer.action', () => ctx.slots.register({
          name: 'sidebar.footer.action', id: ID, order: 11, inject,
        }, Footer));
        ctx.effect(() => {
          const style = document.createElement('style');
          style.dataset.pluginCss = ID;
          style.textContent = css;
          document.head.append(style);
          return () => style.remove();
        }, ID + ': styles');
        ctx.effect(() => runtime.start(), ID + ': live status');
      },
    };
  },
});
