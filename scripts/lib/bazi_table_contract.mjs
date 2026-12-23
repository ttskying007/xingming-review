/**
 * B5611 —— **八字基础表的"跨表 / 外部锚"校验**（纯函数，可反证）
 *
 * 由来：B5610 用跨表恒等式抓紫微两系表；八字侧同类的"一错全错"表还没有外部判据：
 *  - `CHANGSHENG_START`（十干长生起点 + 方向）
 *  - `NAYIN_MAP`（60 甲子纳音）
 * 这两张表错了，**单盘仍然自洽**（只是结论整体偏移），只有对"经典锚点/结构恒等式"才能发现。
 *
 * 本模块只做纯判定，表由调用方传入（脚本读引擎、测试喂坏数据）。
 */

/** 十干长生起点（外部：三命通会/子平真诠通行本；与源码独立抄写） */
export const CLASSIC_CHANGSHENG = Object.freeze({
  甲: { zhi: '亥', dir: 1 }, 丙: { zhi: '寅', dir: 1 }, 戊: { zhi: '寅', dir: 1 },
  庚: { zhi: '巳', dir: 1 }, 壬: { zhi: '申', dir: 1 },
  乙: { zhi: '午', dir: -1 }, 丁: { zhi: '酉', dir: -1 }, 己: { zhi: '酉', dir: -1 },
  辛: { zhi: '子', dir: -1 }, 癸: { zhi: '卯', dir: -1 },
});

/**
 * 纳音锚点（外部：六十甲子纳音歌；抽 8 组、覆盖首尾与转折）
 * 甲子海中金 / 丙寅炉中火 / 戊辰大林木 / 庚午路旁土 / 壬申剑锋金 /
 * 丙子涧下水 / 壬午杨柳木 / 癸亥大海水
 */
export const NAYIN_ANCHORS = Object.freeze({
  甲子: '海中金', 丙寅: '炉中火', 戊辰: '大林木', 庚午: '路旁土',
  壬申: '剑锋金', 丙子: '涧下水', 壬午: '杨柳木', 癸亥: '大海水',
});

const STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

/** 60 甲子（同阴同阳配对，从甲子起） */
export function sexagenaryKeys() {
  const out = [];
  for (let i = 0; i < 60; i += 1) out.push(STEMS[i % 10] + BRANCHES[i % 12]);
  return out;
}

/**
 * @param {{changSheng?: Record<string,{startZhi?:string,direction?:number}>,
 *          nayin?: Record<string,string>}} tables
 * @returns {{violations: Array<{rule:string, detail?:unknown}>, stats: Record<string, unknown>}}
 */
export function checkBaziTables(tables) {
  const violations = [];
  const stats = {};

  // ① 十干长生：键集合、方向、起点（外部锚）
  const cs = tables?.changSheng ?? {};
  const csKeys = Object.keys(cs);
  stats.changShengKeys = csKeys.length;
  if (csKeys.length !== 10) violations.push({ rule: 'changSheng_key_count', detail: csKeys.length });
  for (const [gan, expect] of Object.entries(CLASSIC_CHANGSHENG)) {
    const got = cs[gan];
    if (!got) { violations.push({ rule: 'changSheng_missing', detail: gan }); continue; }
    if (got.direction !== expect.dir) violations.push({ rule: 'changSheng_direction', detail: { gan, got: got.direction, want: expect.dir } });
    if (got.startZhi !== expect.zhi) violations.push({ rule: 'changSheng_start', detail: { gan, got: got.startZhi, want: expect.zhi } });
  }

  // ② 纳音：60 键、每名 2 次、锚点
  const ny = tables?.nayin ?? {};
  const keys = Object.keys(ny);
  stats.nayinKeys = keys.length;
  const expected = sexagenaryKeys();
  const missing = expected.filter((k) => !(k in ny));
  const extra = keys.filter((k) => !expected.includes(k));
  if (missing.length) violations.push({ rule: 'nayin_missing_keys', detail: missing.slice(0, 5) });
  if (extra.length) violations.push({ rule: 'nayin_extra_keys', detail: extra.slice(0, 5) });
  const counts = new Map();
  for (const v of Object.values(ny)) counts.set(v, (counts.get(v) ?? 0) + 1);
  stats.nayinNames = counts.size;
  const badCounts = [...counts.entries()].filter(([, n]) => n !== 2);
  if (counts.size !== 30) violations.push({ rule: 'nayin_name_count', detail: counts.size });
  if (badCounts.length) violations.push({ rule: 'nayin_each_name_twice', detail: badCounts.slice(0, 5) });
  for (const [k, want] of Object.entries(NAYIN_ANCHORS)) {
    if (ny[k] !== want) violations.push({ rule: 'nayin_anchor', detail: { key: k, got: ny[k], want } });
  }

  return { violations, stats };
}
