import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8');

function fixture(localeName = 'en') {
  const effects = [];
  const slots = new Map();
  const events = new Map();
  const docEvents = new Map();
  const requests = [];
  const writes = [];
  const hookStates = [];
  let hookCursor = 0;
  let failBudget = false;
  let rejectRefresh = false;
  const preferences = new Map();
  const react = {
    createElement: (type, props, ...children) => ({ type, props: props ?? {}, children }),
    useState: (value) => {
      const index = hookCursor++;
      if (!(index in hookStates)) hookStates[index] = typeof value === 'function' ? value() : value;
      return [hookStates[index], (next) => {
        hookStates[index] = typeof next === 'function' ? next(hookStates[index]) : next;
      }];
    },
    useMemo: (fn) => fn(),
    useSyncExternalStore: (_subscribe, snapshot) => snapshot(),
  };
  let module;
  let dictionaries;
  let state = { state: 'ready', plan: 'plus', updatedAt: null, models: 2 };
  let authorize = 'https://auth.openai.com/api/accounts/authorize?state=synthetic';
  let opened;
  const fakeWindow = {
    __ModuleLoader__: { load: (entry) => { module = entry.factory(() => react); } },
    addEventListener: (key, fn) => events.set(key, fn),
    removeEventListener: (key) => events.delete(key),
    localStorage: {
      getItem: (key) => preferences.get(key),
      setItem: (key, value) => preferences.set(key, value),
    },
    open: () => (opened = {
      opener: fakeWindow, closed: false,
      close() { this.closed = true; },
      location: { replace: (value) => { opened.url = value; } },
    }),
  };
  const ctx = {
    effect: (effect) => effects.push(effect()),
    locale: {
      register: (_id, locales) => { dictionaries = locales; },
      bind: () => (key) => dictionaries[localeName][key],
      subscribe: () => () => {},
      getSnapshot: () => ({ active: localeName }),
    },
    slots: {
      inject: (_name, register) => register(),
      register: (info, render) => slots.set(info.name, { info, render }),
    },
  };
  vm.runInNewContext(source, {
    window: fakeWindow,
    document: {
      createElement: () => ({ dataset: {}, remove() {} }),
      head: { append() {} },
      addEventListener: (key, fn) => docEvents.set(key, fn),
      removeEventListener: (key) => docEvents.delete(key),
    },
    AbortController, URL, setTimeout, clearTimeout,
    __DSH_TRANSPORT__: {
      fetch: async (target, options) => {
        requests.push([target, options.method]);
        if (target.endsWith('/status') && rejectRefresh && writes.length > 0) return { ok: false };
        if (target.endsWith('/context-budget')) {
          writes.push(JSON.parse(options.body));
          if (failBudget) return { ok: false };
        }
        return {
          ok: true,
          async json() {
            if (target.endsWith('/context-budget')) {
              state = { ...state, contextBudget: writes.at(-1).tokens };
              return { ok: true };
            }
            if (target.endsWith('/sign-in')) {
              state = { state: 'authorizing', plan: null, models: 0 };
              return { ok: true, url: authorize };
            }
            if (target.endsWith('/sign-out')) {
              state = { state: 'signed-out', plan: null, models: 0 };
              return { ok: true, revoked: false };
            }
            return state;
          },
        };
      },
    },
  });
  module.apply(ctx);
  return {
    slot(name) {
      const entry = slots.get(name);
      return { ...entry.info, tree: () => { hookCursor = 0; return entry.render(entry.info.inject()); } };
    },
    requests,
    writes,
    rejectBudget: () => { failBudget = true; },
    rejectPostSaveRead: () => { rejectRefresh = true; },
    runtime: slots.get('settings.section').info.inject().runtime,
    setAuthorize: (value) => { authorize = value; },
    setStatus: (value) => { state = value; },
    popup: () => opened,
    blockPopup: () => { fakeWindow.open = () => null; },
    stop: () => { for (const effect of effects) if (typeof effect === 'function') effect(); },
  };
}

function treeText(node) {
  if (node == null || node === false) return '';
  if (typeof node !== 'object') return String(node);
  return node.children.map(treeText).join(' ');
}

test('native RU settings and footer next to Balance Bar display actual status without a quota percentage', async (t) => {
  const f = fixture('ru');
  t.after(f.stop);
  await f.runtime.refresh();
  const settings = f.slot('settings.section');
  assert.equal(settings.label(), 'Подписка ChatGPT');
  assert.match(treeText(settings.tree()), /Доступные модели.*2/);
  const footer = f.slot('sidebar.footer.action');
  assert.equal(footer.order, 11);
  assert.match(treeText(footer.tree()), /ChatGPT Plus.*Подключено/);
  assert.equal(footer.tree().props.href, 'https://chatgpt.com/settings/usage');
  assert.doesNotMatch(treeText(footer.tree()), /%/);
  f.runtime.setSidebar(false);
  assert.equal(footer.tree(), null);
  assert.deepEqual(f.requests, [['/_dsh/dsh-chatgpt-plan/status', 'GET']]);
});

test('English Pro settings do not attribute a five-hour limit to Pro', async (t) => {
  const f = fixture();
  t.after(f.stop);
  await f.runtime.refresh();
  f.setStatus({ state: 'exhausted', plan: 'pro', models: 1 });
  await f.runtime.refresh();
  const settings = f.slot('settings.section');
  assert.match(treeText(settings.tree()), /does not apply to Pro/);
  assert.match(treeText(settings.tree()), /Usage limit reached/);
  assert.doesNotMatch(treeText(settings.tree()), /%/);
});

test('sign-in accepts only the expected HTTPS OpenAI authorization endpoint and severs opener', async (t) => {
  const f = fixture();
  t.after(f.stop);
  await f.runtime.refresh();
  f.setAuthorize('https://auth.openai.com.example.net/api/accounts/authorize?state=synthetic');
  await f.runtime.act('sign-in');
  assert.equal(f.popup().closed, true);
  assert.equal(f.popup().url, undefined);
  f.setAuthorize('https://auth.openai.com/api/accounts/authorize?state=synthetic');
  await f.runtime.act('sign-in');
  assert.match(f.popup().url, /^https:\/\/auth\.openai\.com\//);
  assert.equal(f.popup().opener, null);
  assert.equal(f.runtime.snapshot().status.state, 'authorizing');
  assert.ok(f.requests.some(([path, method]) => path.endsWith('/sign-in') && method === 'POST'));
});

test('a sign-out with unconfirmed revocation is tracked as a warning', async (t) => {
  const f = fixture();
  t.after(f.stop);
  await f.runtime.refresh();
  await f.runtime.act('sign-out');
  assert.equal(f.runtime.snapshot().status.state, 'signed-out');
  assert.equal(f.runtime.snapshot().note, 'revoke');
});

test('blocked pop-up keeps a transient validated authorization link in settings', async (t) => {
  const f = fixture();
  f.blockPopup();
  t.after(f.stop);
  await f.runtime.refresh();
  await f.runtime.act('sign-in');
  assert.match(f.runtime.snapshot().authorizeUrl, /^https:\/\/auth\.openai\.com\//);
  assert.match(treeText(f.slot('settings.section').tree()), /Continue on OpenAI/);
  f.setStatus({state:'ready',plan:'plus',models:1});
  await f.runtime.refresh();
  assert.equal(f.runtime.snapshot().authorizeUrl,null);
});

test('footer shows an empty quota track, not a 0% reading, when OpenAI provides no percentage', async (t) => {
  for (const language of ['ru', 'en']) {
    const f = fixture(language);
    t.after(f.stop);
    await f.runtime.refresh();
    const card = f.slot('sidebar.footer.action').tree();
    const meter = card.children.find((child) => child?.props?.className === 'dshcp-quota');
    assert.ok(meter);
    const track = meter.children.find((child) => child?.props?.className === 'dshcp-quota-track');
    assert.ok(track);
    assert.equal(track.children.length, 0);
    assert.equal(track.props['aria-valuenow'], undefined);
    assert.match(treeText(meter), /—/);
    assert.doesNotMatch(treeText(meter), /%/);
    assert.match(card.props['aria-label'], language === 'ru' ? /Остаток квоты недоступен/ : /Remaining quota unavailable/);
  }
});

function find(node, predicate) {
  if (!node || typeof node !== 'object') return undefined;
  if (predicate(node)) return node;
  for (const child of node.children) {
    const match = find(child, predicate);
    if (match) return match;
  }
}
const limits = { contextBudget: null, minContextBudget: 65536, maxContextBudget: 1050000 };
const byType = (type, where = () => true) => (n) => n.type === type && where(n);
const byButton = (text) => byType('button', (n) => treeText(n) === text);

test('signed-out RU settings set a custom local context and restore Auto without inventing account quota', async (t) => {
  const f = fixture('ru');
  t.after(f.stop);
  f.setStatus({ state: 'signed-out', plan: null, ...limits });
  await f.runtime.refresh();
  const settings = f.slot('settings.section');
  const input = () => find(settings.tree(), byType('input', (n) => n.props.type === 'number'));
  const save = () => find(settings.tree(), byButton('Сохранить размер'));
  const reset = () => find(settings.tree(), byButton('Вернуть авто'));
  assert.match(treeText(settings.tree()), /Контекст в DeepSeek Harness/);
  assert.match(treeText(settings.tree()), /не подтверждает лимит OpenAI/);
  assert.doesNotMatch(treeText(settings.tree()), /%/);
  assert.equal(input().props.value, '128000');
  assert.equal(input().props.min, 65536);
  assert.equal(input().props.max, 1050000);
  assert.equal(input().props.disabled, false);
  assert.equal(reset().props.disabled, true);
  input().props.onChange({ currentTarget: { value: 'abc' } });
  assert.equal(reset().props.disabled, false);
  await reset().props.onClick();
  assert.equal(input().props.value, '128000');
  assert.deepEqual(f.writes, []);
  input().props.onChange({ currentTarget: { value: '400000' } });
  assert.equal(save().props.disabled, false);
  await save().props.onClick();
  assert.deepEqual(f.writes, [{ tokens: 400000 }]);
  assert.match(treeText(settings.tree()), /Сохранено/);
  assert.equal(input().props.value, '400000');
  assert.equal(reset().props.disabled, false);
  await reset().props.onClick();
  assert.deepEqual(f.writes, [{ tokens: 400000 }, { tokens: null }]);
  assert.equal(input().props.value, '128000');
  assert.equal(reset().props.disabled, true);
});

test('English context control rejects malformed limits and drafts and reports failed persistence without claiming success', async (t) => {
  const f = fixture();
  t.after(f.stop);
  const settings = f.slot('settings.section');
  const input = () => find(settings.tree(), byType('input', (n) => n.props.type === 'number'));
  await f.runtime.refresh();
  assert.equal(input(), undefined);
  assert.match(treeText(settings.tree()), /Local context settings are unavailable/);
  f.setStatus({ state: 'unavailable', ...limits, maxContextBudget: 1230000 });
  await f.runtime.refresh();
  assert.equal(input(), undefined);
  f.setStatus({ state: 'unavailable', ...limits });
  await f.runtime.refresh();
  const save = () => find(settings.tree(), byButton('Save size'));
  for (const value of ['65535', '1e6', '65536.5', '1050001', '']) {
    input().props.onChange({ currentTarget: { value } });
    assert.equal(save().props.disabled, true);
    assert.equal(input().props['aria-invalid'], true);
    await save().props.onClick();
  }
  assert.deepEqual(f.writes, []);
  f.rejectBudget();
  input().props.onChange({ currentTarget: { value: '1050000' } });
  assert.equal(save().props.disabled, false);
  await save().props.onClick();
  assert.deepEqual(f.writes, [{ tokens: 1050000 }]);
  assert.match(treeText(settings.tree()), /Couldn’t save the context size/);
  assert.equal(input().props.value, '1050000');
  assert.doesNotMatch(treeText(settings.tree()), /Context size saved/);
});

test('POST accepted without a confirmed status leaves the draft visible and reports a stale confirmation', async (t) => {
  const f = fixture();
  t.after(f.stop);
  f.setStatus({ state: 'plan-disabled', ...limits });
  await f.runtime.refresh();
  f.rejectPostSaveRead();
  const settings = f.slot('settings.section');
  const input = () => find(settings.tree(), byType('input', (n) => n.props.type === 'number'));
  input().props.onChange({ currentTarget: { value: '65536' } });
  await find(settings.tree(), byButton('Save size')).props.onClick();
  assert.deepEqual(f.writes, [{ tokens: 65536 }]);
  assert.deepEqual(f.requests.slice(-2), [
    ['/_dsh/dsh-chatgpt-plan/context-budget', 'POST'],
    ['/_dsh/dsh-chatgpt-plan/status', 'GET'],
  ]);
  assert.match(treeText(settings.tree()), /accepted, but the latest setting could not be confirmed/);
  assert.doesNotMatch(treeText(settings.tree()), /Context size saved/);
  assert.equal(input().props.value, '65536');
});
