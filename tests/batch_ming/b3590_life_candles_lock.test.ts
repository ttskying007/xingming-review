/**
 * B3590 锁：**批命子项目（`批命/`）的核心映射逻辑此前零测试**
 *
 * `批命/` 是独立部署的 K 线批命应用（React 18 + Vite 5），它的"趋势图数据"来自
 * `services/geminiService.ts` 的 `generateLifeCandles()`——AI 返回 JSON，代码把它映射成
 * `events`（编年简表）与 `candles`（蜡烛图）。这里有三条**直接影响用户所见**的不变量：
 *
 *   1. `volatility = |high − low|`（振幅，图表用它画影线）；
 *   2. **星标稀疏化**：只有 `|close − 50| ≥ 25` 的年份才在蜡烛上挂 `event`，否则星标铺满全图、
 *      关键事件反而看不见（events 数组仍完整，供编年简表列全部）；
 *   3. `type = close ≥ open ? 'milestone' : 'setback'`，`score = close`（涨绿跌红由这两个字段驱动）。
 *
 * 另有两条**故障语义**：AI 返回文本里夹带散文（不是纯 JSON）要能抠出来；AI 调用失败/无 key
 * 必须**返回空数组而不是抛错**（页面否则整块崩掉）。
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';

/**
 * 为什么 mock `fetch` 而不是 mock `@google/genai`：
 * `批命/` 有自己的一份 SDK（`批命/node_modules/@google/genai`），`vi.mock('@google/genai')`
 * 命中的是主仓库那一份、不是被测代码实际加载的那一份 → 首版 mock 静默失效，测试真的去连了 Google（10s 超时）。
 * SDK 走的是 REST + 全局 fetch，直接拦 fetch 最可靠，也与"SDK 升级"解耦。
 */
const responses = { text: '', throws: null as Error | null };
/**
 * **B5194 —— 加载时取全局 fetch 要先解除别人的 stub。**
 *
 * 现场（B5193）：`b4359` 在模块加载时 `const realFetch = globalThis.fetch`，而全仓 39 个测试文件
 * 用 `vi.stubGlobal('fetch', …)`；同一 worker 里先跑的文件若还没恢复全局，抓到的是**那个 stub**
 * ⇒ 偶发、且无法用任何窗口参数解释。本文件同一写法，同批一并加保护。
 */
vi.unstubAllGlobals();
const realFetch = globalThis.fetch;
beforeEach(() => {
  globalThis.fetch = (async () => {
    if (responses.throws) throw responses.throws;
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: responses.text }] }, finishReason: 'STOP' }] }), {
      status: 200, headers: { 'content-type': 'application/json' },
    });
  }) as unknown as typeof fetch;
});
afterEach(() => { globalThis.fetch = realFetch; });

const META = { pillars: [{ stem: '甲', branch: '子' }, { stem: '乙', branch: '丑' }], longitude: 116.4 } as any;

beforeEach(() => {
  process.env.GEMINI_API_KEY = 'test-key';
  responses.text = '';
  responses.throws = null;
});

describe('B3590 批命 generateLifeCandles 映射契约', () => {
  it('锁1：volatility / type / score / 星标稀疏化 四条不变量', async () => {
    const { generateLifeCandles } = await import('../../批命/services/geminiService.ts');
    responses.text = JSON.stringify([
      // close 52 → 距中值 2，不该挂星标
      { age: '30', open: 48, close: 52, high: 60, low: 40, title: '平稳', description: 'd1' },
      // close 80 → 距中值 30 ≥ 25，必须挂星标；且 close>open → milestone
      { age: '31', open: 60, close: 80, high: 85, low: 55, title: '大吉', description: 'd2' },
      // close 20 → 距中值 30，挂星标；close<open → setback
      { age: '32', open: 40, close: 20, high: 42, low: 18, title: '大凶', description: 'd3' },
      // 边界：close 75 → 距中值恰好 25 → 按 `>= 25` 必须挂星标
      { age: '33', open: 70, close: 75, high: 78, low: 66, title: '边界', description: 'd4' },
    ]);
    const { events, candles } = await generateLifeCandles('输入', '100years' as any, META);

    expect(events).toHaveLength(4);
    expect(candles).toHaveLength(4);

    // 1) 振幅
    expect(candles.map((c) => c.volatility)).toEqual([20, 30, 24, 12]);
    // 2) score 与 type
    expect(events.map((e) => e.score)).toEqual([52, 80, 20, 75]);
    expect(events.map((e) => e.type)).toEqual(['milestone', 'milestone', 'setback', 'milestone']);
    // 3) 星标稀疏化（含 25 的边界）
    expect(candles[0].event, '52 距中值 2 → 不该挂星标').toBeUndefined();
    expect(candles[1].event?.title).toBe('大吉');
    expect(candles[2].event?.title).toBe('大凶');
    expect(candles[3].event?.title, '恰好 25 应挂星标（>= 语义）').toBe('边界');
    // 4) events 保持完整（编年简表要列全部，不因稀疏化丢条目）
    expect(events.map((e) => e.age)).toEqual(['30', '31', '32', '33']);
    expect(new Set(events.map((e) => e.id)).size).toBe(4);
  });

  it('锁2：AI 文本夹带散文也能抠出 JSON（不是纯 JSON 的常态）', async () => {
    const { generateLifeCandles } = await import('../../批命/services/geminiService.ts');
    responses.text = '好的，下面是数据：\n```json\n[{"age":"40","open":30,"close":35,"high":38,"low":28,"title":"t","description":"d"}]\n```\n请查收。';
    const { candles } = await generateLifeCandles('输入', '100years' as any, META);
    expect(candles).toHaveLength(1);
    expect(candles[0].volatility).toBe(10);
  });

  it('锁3：AI 不可用 / 返回垃圾 → 返回空数组，绝不抛错（否则整页崩）', async () => {
    const { generateLifeCandles } = await import('../../批命/services/geminiService.ts');

    responses.throws = new Error('network down');
    await expect(generateLifeCandles('输入', '100years' as any, META)).resolves.toEqual({ events: [], candles: [] });

    responses.throws = null;
    responses.text = '完全不是 JSON 的一段话';
    await expect(generateLifeCandles('输入', '100years' as any, META)).resolves.toEqual({ events: [], candles: [] });

    // 无 key：getAIClient 抛错，也必须被兜住
    delete process.env.GEMINI_API_KEY;
    responses.text = '[{"age":"1","open":1,"close":2,"high":3,"low":0,"title":"t","description":"d"}]';
    await expect(generateLifeCandles('输入', '100years' as any, META)).resolves.toEqual({ events: [], candles: [] });
  });


  /**
   * **B5194 —— 同族保护必须也在场。**（B5193 在 `b4359` 发现的根因：加载时抓到别人的 fetch stub）
   */
  it('守卫：取真 fetch 之前先 unstubAllGlobals()', () => {
    const src = readFileSync(new URL('./b3590_life_candles_lock.test.ts', import.meta.url), 'utf8');
    // 行首锚定：注释里也会出现这两个串（本次就是这么假红的）
    const iGuard = src.indexOf(String.fromCharCode(10) + 'vi.unstubAllGlobals();');
    const iTake = src.indexOf(String.fromCharCode(10) + 'const realFetch = globalThis.fetch;');
    expect(iGuard).toBeGreaterThan(-1);
    expect(iTake).toBeGreaterThan(iGuard);      // 顺序必须"先解除再取"
  });
});
