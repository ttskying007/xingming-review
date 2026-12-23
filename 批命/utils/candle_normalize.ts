/**
 * 蜡烛图数据归一化（B4276）
 *
 * 背景：`generateLifeCandles()` 把 LLM 返回的 JSON **原样映射**进 `candles` / `events`：
 * `open/close/high/low` 直接取自模型输出，`volatility = |high − low|`。
 * 而 `responseSchema` 只是"请求约束"，模型完全可能给出：
 *   - 缺字段 / `null` / 字符串数字 ⇒ 图表拿到 `undefined`/`NaN`；
 *   - `high < close`、`low > open` ⇒ 蜡烛倒挂（影线画反）；
 *   - 超出 0–100 的分数 ⇒ 纵轴被拉爆、其余年份挤成一条线。
 *
 * 本模块只做**纯函数**归一化，并把"丢弃了几条、修了几条"回报给调用方（可打点，不静默）。
 * 诚实边界：不做"语义校验"（不判断分数是否合理），只保证**类型与几何自洽**。
 */

export interface RawCandle {
  age?: unknown;
  open?: unknown;
  close?: unknown;
  high?: unknown;
  low?: unknown;
  title?: unknown;
  description?: unknown;
}

export interface NormalizedCandle {
  age: string;
  open: number;
  close: number;
  high: number;
  low: number;
  title: string;
  description: string;
  /** high/low 是否被本函数修正过（否则原值自洽） */
  geometryFixed: boolean;
  /** 是否发生过数值裁剪/类型转换 */
  coerced: boolean;
}

export interface NormalizeResult {
  candles: NormalizedCandle[];
  /** 因缺 age 或数值无法转换而丢弃的条数 */
  dropped: number;
  /** 几何被修正（high/low 倒挂）的条数 */
  geometryFixed: number;
  /** 数值越界被裁剪（clamp 到 0–100）的条数 */
  clamped: number;
}

const clamp100 = (n: number) => (n < 0 ? 0 : n > 100 ? 100 : n);

function toNumber(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v === 'string') {
    const t = v.trim();
    if (!t) return null;
    const n = Number(t);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

/** 归一化 LLM 返回的蜡烛数组（输入可以是任意形状） */
export function normalizeCandles(raw: unknown): NormalizeResult {
  const out: NormalizeResult = { candles: [], dropped: 0, geometryFixed: 0, clamped: 0 };
  if (!Array.isArray(raw)) return out;

  for (const item of raw as RawCandle[]) {
    const ageRaw = item?.age;
    const age = typeof ageRaw === 'string' ? ageRaw.trim() : typeof ageRaw === 'number' ? String(ageRaw) : '';
    const open = toNumber(item?.open);
    const close = toNumber(item?.close);
    const high = toNumber(item?.high);
    const low = toNumber(item?.low);
    if (!age || open === null || close === null || high === null || low === null) {
      out.dropped++;
      continue;
    }

    let co = open;
    let cc = close;
    let ch = high;
    let cl = low;
    let coerced = false;
    for (const [k, v] of [['open', co], ['close', cc], ['high', ch], ['low', cl]] as const) {
      const c = clamp100(v);
      if (c !== v) {
        if (k === 'open') co = c; else if (k === 'close') cc = c; else if (k === 'high') ch = c; else cl = c;
        out.clamped++;
        coerced = true;
      }
    }

    // 几何自洽：high ≥ max(open, close)、low ≤ min(open, close)
    let geometryFixed = false;
    const hi = Math.max(ch, co, cc);
    const lo = Math.min(cl, co, cc);
    if (hi !== ch || lo !== cl) {
      ch = hi;
      cl = lo;
      geometryFixed = true;
      out.geometryFixed++;
    }

    out.candles.push({
      age,
      open: co,
      close: cc,
      high: ch,
      low: cl,
      title: typeof item?.title === 'string' ? item.title : '',
      description: typeof item?.description === 'string' ? item.description : '',
      geometryFixed,
      coerced,
    });
  }
  return out;
}
