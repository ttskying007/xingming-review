/**
 * B5613 —— **七政 28 宿宿度表的外部锚**（顺序 / 总跨 / 连续 / 宿主）
 *
 * 与 B5610–B5612 同族：宿度表错了，「单盘仍自洽」——只是所有星曜的入宿判定整体偏移，不报错。
 * 判据（不依赖本仓输出）：
 *  - **顺序**：28 宿恒为 角亢氐房心月尾箕 · 斗牛女虚危室壁 · 奎娄胃昴毕觜参 · 井鬼柳星张翼轸；
 *  - **总跨**：CLASSICAL_LIMIT / MODERN_ECLIPTIC / CHINESE_EQUATORIAL = 360；
 *    GUOLAO_SONG = 359.50；SHOUSHI = 365.25（`mansion_config.ts` 头注释声明的口径）；
 *  - **连续**：首宿 `startArc = 0`；`next.start = prev.start + prev.span`（容差 1e-6）；span > 0；
 *  - **宿主**：每宿 `ruler` ∈ 七政（日月 + 五星）。
 */
export const CLASSIC_MANSION_28 = Object.freeze([
  '角', '亢', '氐', '房', '心', '尾', '箕',
  '斗', '牛', '女', '虚', '危', '室', '壁',
  '奎', '娄', '胃', '昴', '毕', '觜', '参',
  '井', '鬼', '柳', '星', '张', '翼', '轸',
]);

/** 各体系总跨（外部：`mansion_config.ts` 头注释；古度/果老非 360） */
export const CLASSIC_MANSION_TOTALS = Object.freeze({
  CLASSICAL_LIMIT: 360,
  MODERN_ECLIPTIC: 360,
  CHINESE_EQUATORIAL: 360,
  GUOLAO_SONG: 359.5,
  SHOUSHI: 365.25,
});

/**
 * **零宽宿的显式登记**（B5613 实测）：
 * 觜宿在 J2000 黄道 / 中国赤道体系里跨度为 0——这不是抄错，而是「距星赤经边界在 J2000 恰好重合」
 * 的实测特征（`mansion_config.ts:158` 注释同义）。后果是：该体系下**永远没有经度落入觜宿**
 * （`mansionAtArc` 用 `arc >= start && arc < start + span`，0 宽不命中、也不除零）。
 * 因此**允许**零宽，但必须在这里逐条登记；未登记的零宽（新增体系/改坏一宿）一律判红。
 */
export const ZERO_SPAN_ALLOWED = Object.freeze({
  MODERN_ECLIPTIC: Object.freeze(['觜']),
  CHINESE_EQUATORIAL: Object.freeze(['觜']),
});

const SEVEN_RULERS = new Set(['太阳', '太阴', '木星', '火星', '土星', '金星', '水星']);

/**
 * @param {Record<string, Array<{name?:string,startArc?:number,spanArc?:number,ruler?:string}>>} config
 */
export function checkMansionTables(config) {
  const violations = [];
  const stats = {};

  const systems = Object.keys(config ?? {});
  stats.systems = systems.length;
  const expectSystems = Object.keys(CLASSIC_MANSION_TOTALS);
  const missingSys = expectSystems.filter((k) => !systems.includes(k));
  const extraSys = systems.filter((k) => !expectSystems.includes(k));
  if (missingSys.length) violations.push({ rule: 'system_missing', detail: missingSys });
  if (extraSys.length) violations.push({ rule: 'system_extra', detail: extraSys });

  for (const sys of systems) {
    const list = config[sys] ?? [];
    if (list.length !== 28) violations.push({ rule: 'mansion_count', detail: { sys, n: list.length } });
    const names = list.map((m) => String(m?.name ?? ''));
    if (names.join('') !== CLASSIC_MANSION_28.join('')) {
      violations.push({ rule: 'mansion_order', detail: { sys, names: names.join('') } });
    }
    const total = list.reduce((a, m) => a + (Number(m?.spanArc) || 0), 0);
    const wantTotal = CLASSIC_MANSION_TOTALS[sys];
    if (Number.isFinite(wantTotal) && Math.abs(total - wantTotal) > 1e-6) {
      violations.push({ rule: 'mansion_total', detail: { sys, got: Number(total.toFixed(4)), want: wantTotal } });
    }
    let cursor = 0;
    list.forEach((m, i) => {
      const start = Number(m?.startArc);
      const span = Number(m?.spanArc);
      if (!Number.isFinite(start) || Math.abs(start - cursor) > 1e-6) {
        violations.push({ rule: 'mansion_contiguous', detail: { sys, name: m?.name, index: i, got: start, want: Number(cursor.toFixed(4)) } });
      }
      const zeroAllowed = (ZERO_SPAN_ALLOWED[sys] ?? []).includes(String(m?.name ?? ''));
      if (!Number.isFinite(span) || (span < 0) || (span === 0 && !zeroAllowed)) {
        violations.push({ rule: 'mansion_span_positive', detail: { sys, name: m?.name, span, zeroAllowed } });
      }
      if (span === 0 && zeroAllowed) {
        stats.zeroSpan = [...(stats.zeroSpan ?? []), `${sys}/${m?.name}`];
      }
      if (!SEVEN_RULERS.has(String(m?.ruler ?? ''))) {
        violations.push({ rule: 'mansion_ruler', detail: { sys, name: m?.name, ruler: m?.ruler } });
      }
      cursor = (Number.isFinite(start) ? start : cursor) + (Number.isFinite(span) ? span : 0);
    });
  }
  // 首宿起点必须为 0（三个体系都是"从角起算"）
  for (const sys of systems) {
    const first = config[sys]?.[0];
    if (first && Number(first.startArc) !== 0) {
      violations.push({ rule: 'mansion_first_start', detail: { sys, got: first.startArc } });
    }
  }
  return { violations, stats };
}
