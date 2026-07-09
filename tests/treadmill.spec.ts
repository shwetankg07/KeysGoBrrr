import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AddressInfo } from 'node:net';
import type { Page } from '@playwright/test';
import { test, expect } from './fixtures';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// ── Dummy page server ─────────────────────────────────────────────────────────
// Content scripts don't reliably run on file:// or about:blank, so we serve a
// real http:// page the extension can inject into, matching production.

let server: http.Server;
let baseURL: string;

test.beforeAll(async () => {
  const html = fs.readFileSync(path.join(__dirname, 'fixtures', 'dummy.html'));
  server = http.createServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(html);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  baseURL = `http://127.0.0.1:${port}/`;
});

test.afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

// ── Helpers ───────────────────────────────────────────────────────────────────

// The Shadow DOM host that Treadmill.tsx creates has no id/class, so we have
// to locate it by walking document.body's children and checking .shadowRoot.
// This runs in the page's main world; it can still see the shadow root because
// shadow-DOM encapsulation is a CSS/selector concern, not a JS-realm boundary —
// content-script and main-world JS share the same live DOM tree.
async function readEngineState(page: Page) {
  return page.evaluate(() => {
    const host = Array.from(document.body.children).find(
      (el): el is HTMLElement => !!(el as HTMLElement).shadowRoot,
    );
    const sr = host?.shadowRoot;
    const trackEl = sr?.getElementById('tm-track') as HTMLElement | undefined;
    const barEl = sr?.getElementById('tm-bar') as HTMLElement | undefined;
    if (!trackEl || !barEl) return null;

    const spans = Array.from(trackEl.children) as HTMLElement[];
    const activeIdx = spans.findIndex((s) => s.dataset.s === 'a');
    const active = spans[activeIdx];

    return {
      transform: trackEl.style.transform,
      barWidth: barEl.offsetWidth,
      charW: spans[0]?.getBoundingClientRect().width ?? 0,
      spanCount: spans.length,
      activeIdx,
      activeChar: active?.textContent ?? null,
      activeState: active?.dataset.s ?? null,
      dpr: window.devicePixelRatio || 1,
    };
  });
}

// DOM space chars are rendered as U+00A0 (nbsp) so inline-block spans don't
// collapse — map that back to a real keyboard "Space" press.
function keyNameFor(domChar: string): string {
  return /^[\s ]$/.test(domChar) ? 'Space' : domChar;
}

function parseTranslateX(transform: string): number {
  const m = transform.match(/translate3d\(\s*(-?[\d.]+)px/);
  if (!m) throw new Error(`Unexpected transform value: "${transform}"`);
  return parseFloat(m[1]);
}

// The content script's loadInitialSettings() awaits getSettings() then
// fetchWordList(), which only resolves (and calls resetEngine) after that
// async chain settles — readEngineState() can return non-null (shadow DOM
// mounted) well before the engine actually has spans. Wait for the engine
// itself, not just the shadow host.
async function waitForEngineReady(page: Page) {
  await expect
    .poll(
      async () => {
        const state = await readEngineState(page);
        return state !== null && state.spanCount > 0 && state.activeIdx >= 0;
      },
      { timeout: 5000 },
    )
    .toBe(true);
  return (await readEngineState(page))!;
}

// DECAY_RATE = 20/s and SNAP_THRESHOLD = 0.1px in useTreadmill.ts mean even a
// huge (~1000px) jump fully decays in under 500ms: t = ln(delta/0.1) / 20.
// A naive "two consecutive equal reads" poll is unsafe here — immediately
// after a keystroke the transform hasn't moved *yet* (still equal to its
// pre-keystroke value), so an early poll can mistake "hasn't started" for
// "finished". Wait out the decay deterministically instead.
const DECAY_SETTLE_MS = 800;

async function waitForSettledTransform(page: Page): Promise<string> {
  await page.waitForTimeout(DECAY_SETTLE_MS);
  const state = await readEngineState(page);
  return state!.transform;
}

// ── Tests ─────────────────────────────────────────────────────────────────────

test.describe('Treadmill Typer extension', () => {
  test.beforeEach(async ({ context }) => {
    // fetchWordList() hits raw.githubusercontent.com before falling back to
    // FALLBACK_WORDS. Abort it so every test takes the deterministic
    // fallback path instantly instead of depending on real network
    // reachability/latency from inside the browser under test.
    await context.route('https://raw.githubusercontent.com/**', (route) => route.abort());
  });

  test('loads as an unpacked extension with a live background service worker', async ({
    extensionId,
  }) => {
    // Chrome extension IDs are exactly 32 lowercase letters a-p.
    expect(extensionId).toMatch(/^[a-p]{32}$/);
  });

  test('content script injects the treadmill overlay into an arbitrary page', async ({
    context,
  }) => {
    const page = await context.newPage();
    await page.bringToFront(); // keep the tab foregrounded so rAF isn't throttled
    await page.goto(baseURL);

    const state = await waitForEngineReady(page);

    expect(state.spanCount).toBeGreaterThan(0); // CHAR_BUFFER pre-seeded
    expect(state.activeIdx).toBe(0); // cursor starts at the first span
    expect(state.activeState).toBe('a');
  });

  test('a correct keystroke marks the span "typed" (t) and advances the cursor', async ({
    context,
  }) => {
    const page = await context.newPage();
    await page.bringToFront(); // keep the tab foregrounded so rAF isn't throttled
    await page.goto(baseURL);

    const before = await waitForEngineReady(page);
    await page.keyboard.press(keyNameFor(before!.activeChar!));

    const after = await readEngineState(page);
    expect(after!.activeIdx).toBe(before!.activeIdx + 1); // cursor moved on

    // Re-read the span that was active before the keystroke directly, since
    // the "active" span is now a different element.
    const prevSpanState = await page.evaluate((idx: number) => {
      const host = Array.from(document.body.children).find(
        (el): el is HTMLElement => !!(el as HTMLElement).shadowRoot,
      )!;
      const trackEl = host.shadowRoot!.getElementById('tm-track')!;
      return (trackEl.children[idx] as HTMLElement).dataset.s;
    }, before!.activeIdx);

    expect(prevSpanState).toBe('t');
  });

  test('an incorrect keystroke marks the span "error" (e) but still advances the cursor', async ({
    context,
  }) => {
    const page = await context.newPage();
    await page.bringToFront(); // keep the tab foregrounded so rAF isn't throttled
    await page.goto(baseURL);

    const before = await waitForEngineReady(page);
    const correctKey = keyNameFor(before.activeChar!);
    const wrongKey = correctKey === 'q' ? 'z' : 'q'; // guaranteed mismatch

    await page.keyboard.press(wrongKey);

    const after = await readEngineState(page);
    expect(after!.activeIdx).toBe(before!.activeIdx + 1); // errors still advance

    const prevSpanState = await page.evaluate((idx: number) => {
      const host = Array.from(document.body.children).find(
        (el): el is HTMLElement => !!(el as HTMLElement).shadowRoot,
      )!;
      const trackEl = host.shadowRoot!.getElementById('tm-track')!;
      return (trackEl.children[idx] as HTMLElement).dataset.s;
    }, before!.activeIdx);

    expect(prevSpanState).toBe('e');
  });

  test('the track transform mathematically matches the DPR-snapped cursor position', async ({
    context,
  }) => {
    const page = await context.newPage();
    await page.bringToFront(); // keep the tab foregrounded so rAF isn't throttled
    await page.goto(baseURL);

    const initial = await waitForEngineReady(page);
    const initialX = parseTranslateX(initial.transform);

    // Drive several keystrokes so the cursor — and therefore targetX — moves.
    const KEYSTROKES = 6;
    for (let i = 0; i < KEYSTROKES; i++) {
      const state = await readEngineState(page);
      await page.keyboard.press(keyNameFor(state!.activeChar!));
    }

    // Let the exponential-decay rAF loop fully settle (SNAP_THRESHOLD = 0.1px).
    const settledTransform = await waitForSettledTransform(page);
    const actualX = parseTranslateX(settledTransform);

    const final = await readEngineState(page);
    expect(final!.activeIdx).toBe(initial!.activeIdx + KEYSTROKES);

    // Independently recompute the expected position from raw DOM measurements
    // using the same formula as computeTargetX() in useTreadmill.ts:
    //   targetX = barWidth / 2 - relCursor * charW - charW / 2
    // then apply the same physical-pixel snap as snapToDevicePixel().
    const expectedRawX = final!.barWidth / 2 - final!.activeIdx * final!.charW - final!.charW / 2;
    const dpr = final!.dpr;
    const expectedSnappedX = Math.round(expectedRawX * dpr) / dpr;

    expect(actualX).not.toBeCloseTo(initialX, 0); // it actually moved
    expect(actualX).toBeCloseTo(expectedSnappedX, 0); // and landed on the right physical pixel

    // The applied transform must always sit exactly on the device pixel grid.
    expect(Number.isInteger(actualX * dpr)).toBe(true);
  });
});
