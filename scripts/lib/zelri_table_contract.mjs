/**
 * B5612 —— **风水/择日基础表的外部锚**（二十四山 ↔ 八卦三山 / 二十四山五行 / 黄道十二神 / 建除十二神）
 *
 * 与 B5610/B5611 同族：这些表错了「单盘仍然自洽」（罗盘/择日结论整体偏移，不报错）。
 * 判据只拿经典结构 + 外部锚，不拿本仓输出当答案：
 *  - 二十四山顺序 = 壬子癸·丑艮寅·甲卯乙·辰巽巳·丙午丁·未坤申·庚酉辛·戌乾亥（每三山一卦）；
 *  - `MOUNTAIN_TO_GUA`：24 键齐全、每卦恰 3 山、三山组合与经典一致；
 *  - `MOUNTAIN_WUXING`：24 键、值∈{木火土金水}、5 个锚点（壬水/寅木/巳火/申金/丑土）；
 *  - 黄道十二神：顺序（青龙明堂天刑朱雀金匮天德白虎玉堂天牢玄武司命勾陈）、黄道 6 神集合；
 *  - 建除十二神：顺序（建除满平定执破危成收开闭）。
 *
 * 注：本仓建除「平」记为三档中的 `平`（不是黑道）——这是既有设计（`grade` 三档），
 * 本闸门**只判顺序与名称**，不对黄黑档位做裁决（避免把设计选择当缺陷）。
 */
export const CLASSIC_24_TRIPLES = Object.freeze({
  坎: ['壬', '子', '癸'],
  艮: ['丑', '艮', '寅'],
  震: ['甲', '卯', '乙'],
  巽: ['辰', '巽', '巳'],
  离: ['丙', '午', '丁'],
  坤: ['未', '坤', '申'],
  兑: ['庚', '酉', '辛'],
  乾: ['戌', '乾', '亥'],
});

export const CLASSIC_MOUNTAIN_24 = Object.freeze(
  Object.values(CLASSIC_24_TRIPLES).flat(),
);

export const CLASSIC_MOUNTAIN_WUXING_ANCHORS = Object.freeze({
  壬: '水', 子: '水', 寅: '木', 巳: '火', 申: '金', 丑: '土', 戌: '土',
});

export const CLASSIC_HUANGDAO_12 = Object.freeze([
  '青龙', '明堂', '天刑', '朱雀', '金匮', '天德', '白虎', '玉堂', '天牢', '玄武', '司命', '勾陈',
]);

export const CLASSIC_JIANCHU_12 = Object.freeze([
  '建', '除', '满', '平', '定', '执', '破', '危', '成', '收', '开', '闭',
]);

const WUXING = new Set(['木', '火', '土', '金', '水']);

/**
 * @param {{mountains24?: readonly string[],
 *          mountainToGua?: Record<string,string>,
 *          mountainWuxing?: Record<string,string>,
 *          huangdao?: ReadonlyArray<{name?:string,isYellow?:boolean}>,
 *          jianchu?: ReadonlyArray<{name?:string}>}} tables
 */
export function checkZeriTables(tables) {
  const violations = [];
  const stats = {};

  // ① 二十四山顺序
  const m24 = [...(tables?.mountains24 ?? [])];
  stats.mountains = m24.length;
  if (m24.length !== 24) violations.push({ rule: 'mountain24_count', detail: m24.length });
  if (m24.join('') !== CLASSIC_MOUNTAIN_24.join('')) {
    violations.push({ rule: 'mountain24_order', detail: m24.join('') });
  }

  // ② 山 → 卦
  const m2g = tables?.mountainToGua ?? {};
  stats.mountainToGuaKeys = Object.keys(m2g).length;
  const missing = CLASSIC_MOUNTAIN_24.filter((m) => !(m in m2g));
  const extra = Object.keys(m2g).filter((m) => !CLASSIC_MOUNTAIN_24.includes(m));
  if (missing.length) violations.push({ rule: 'mountainToGua_missing', detail: missing });
  if (extra.length) violations.push({ rule: 'mountainToGua_extra', detail: extra });
  for (const [gua, tri] of Object.entries(CLASSIC_24_TRIPLES)) {
    for (const m of tri) {
      if (m2g[m] !== gua) violations.push({ rule: 'mountainToGua_triad', detail: { mountain: m, got: m2g[m], want: gua } });
    }
  }

  // ③ 二十四山五行
  const mwx = tables?.mountainWuxing ?? {};
  stats.wuxingKeys = Object.keys(mwx).length;
  if (Object.keys(mwx).length !== 24) violations.push({ rule: 'mountainWuxing_count', detail: Object.keys(mwx).length });
  for (const [m, v] of Object.entries(mwx)) {
    if (!WUXING.has(v)) violations.push({ rule: 'mountainWuxing_value', detail: { mountain: m, value: v } });
  }
  for (const [m, want] of Object.entries(CLASSIC_MOUNTAIN_WUXING_ANCHORS)) {
    if (mwx[m] !== want) violations.push({ rule: 'mountainWuxing_anchor', detail: { mountain: m, got: mwx[m], want } });
  }

  // ④ 黄道十二神：顺序 + 黄道集合（6 个）
  const hd = tables?.huangdao ?? [];
  stats.huangdao = hd.length;
  if (hd.length !== 12) violations.push({ rule: 'huangdao_count', detail: hd.length });
  hd.forEach((h, i) => {
    if (CLASSIC_HUANGDAO_12[i] && h?.name !== CLASSIC_HUANGDAO_12[i]) {
      violations.push({ rule: 'huangdao_order', detail: { index: i, got: h?.name, want: CLASSIC_HUANGDAO_12[i] } });
    }
  });
  const yellow = hd.filter((h) => h?.isYellow).map((h) => h?.name);
  const wantYellow = ['青龙', '明堂', '金匮', '天德', '玉堂', '司命'];
  if (yellow.length !== wantYellow.length || wantYellow.some((n) => !yellow.includes(n))) {
    violations.push({ rule: 'huangdao_yellow_set', detail: yellow });
  }

  // ⑤ 建除十二神：顺序
  const jc = (tables?.jianchu ?? []).map((x) => x?.name);
  stats.jianchu = jc.length;
  if (jc.length !== 12) violations.push({ rule: 'jianchu_count', detail: jc.length });
  if (jc.join('') !== CLASSIC_JIANCHU_12.join('')) {
    violations.push({ rule: 'jianchu_order', detail: jc.join('') });
  }

  return { violations, stats };
}
