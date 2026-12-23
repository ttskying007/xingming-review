/**
 * B5578 —— **导出正文的"泄漏标记"判据（唯一来源）**。
 *
 * 由来：`docs/evidence/_tmp_b5293_report.html`（B5293 生成）里皇极天书条文表有 **5 个 `[object Object]`**，
 * 前两列恒空 —— B5325 已修，但**陈旧证据文件留着缺陷**，本轮我先把它当成"现网缺陷"查了一轮。
 * 真正的缺口是：命理 13+ 章的**导出正文**（`buildSectionBlocks`）
 * 只有**浏览器探针**（`probe_b5276` 看屏幕文本），没有 SSR 判据；阳宅/阴宅反而各有覆盖闸。
 * ⇒ 屏幕看得见 ≠ 导出看得见（B4460 同族）。
 *
 * 口径：这些 token 出现在正文里**一律是显示缺陷**（不是文案）：
 *   - `[object Object]`：把对象当字符串（B5325 那 5 处）
 *   - `NaN` / `Infinity`：非有限数直出
 *   - `undefined`：缺值直出（应为「—」或「本次未产出」）
 *   - `\uFFFD`：编码损坏（B5293 那份证据文件整份都是，说明探针写盘也可能坏）
 */
export const LEAK_TOKENS = Object.freeze(['[object Object]', 'NaN', 'Infinity', 'undefined', '\uFFFD']);

/** 逐 token 计数（返回只含命中的项，便于报告）。 */
export function findLeaks(html) {
  const text = String(html ?? '');
  const hits = {};
  for (const tok of LEAK_TOKENS) {
    const n = text.split(tok).length - 1;
    if (n > 0) hits[tok] = n;
  }
  return { hits, total: Object.values(hits).reduce((a, b) => a + b, 0) };
}

/** 「本次未产出 / 缺数据」类占位（允许短，不算空壳）。判据只认明确的诚实占位词。 */
const PLACEHOLDER_RE = /本次未产出|本次分析未产出|数据未生成|暂无数据|缺数据|未提供|正在加载|未署名|不适用|无法判定|无手动干预|以各派结论为准/;

export function isPlaceholder(html) {
  return PLACEHOLDER_RE.test(String(html ?? ''));
}

/**
 * 章节体检：长度 + 泄漏 + 是否占位。
 * `minLen` 默认 40 —— 非占位章节短于这个基本就是空壳（标题 + 空表）。
 */
export function inspectBlocks(blocks, minLen = 40) {
  const rows = (blocks ?? []).map((b) => {
    const html = String(b?.bodyHtml ?? '');
    const { hits, total } = findLeaks(html);
    const placeholder = isPlaceholder(html);
    return {
      id: String(b?.id ?? '?'),
      len: html.length,
      leaks: hits,
      leakTotal: total,
      placeholder,
      // B5580：**0 正文**是"空壳章"里最严重的一种（标题在、正文一个字都没有）
      empty: html.length === 0,
      tooShort: !placeholder && html.length < minLen,
    };
  });
  return {
    rows,
    leaks: rows.reduce((a, r) => a + r.leakTotal, 0),
    sections: rows.length,
    placeholders: rows.filter((r) => r.placeholder).length,
    tooShort: rows.filter((r) => r.tooShort).map((r) => r.id),
    empty: rows.filter((r) => r.empty).map((r) => r.id),
  };
}

/**
 * B5589 —— **导出正文里"未中文化的键名"**：通用摘要渲染时会把对象展开成 `key=value`，
 * 键若没进 `FS_KEY_LABEL` 就直出英文（阳宅实测 37 个：`houseType`/`mingGuaName`/`shangShanXiaShui`…）。
 * 判据只看**正文文本**（先剥 HTML 标签），按 `xxx=` 形态抽键，再排除 HTML 属性名。
 *
 * @param {string} html 导出 HTML
 * @param {string[]} [allow] 允许保留的键（例如确实需要英文的技术字段）
 * @returns {{keys: string[], total: number}}
 */
const HTML_ATTRS = new Set([
  'style', 'class', 'fill', 'stroke', 'width', 'height', 'view', 'x', 'y', 'cx', 'cy', 'r', 'd',
  'opacity', 'font', 'text', 'dy', 'rx', 'ry', 'href', 'data', 'transform', 'points', 'xmlns',
]);

export function findRawKeyLabels(html, allow = []) {
  const text = String(html ?? '').replace(/<[^>]*>/g, ' ').replace(/&[a-z]+;/g, ' ');
  const allowSet = new Set(allow);
  const keys = new Set();
  for (const m of text.matchAll(/(?<![A-Za-z0-9_\-])([a-z][A-Za-z0-9_]{2,})=/g)) {
    const k = m[1];
    if (HTML_ATTRS.has(k) || allowSet.has(k)) continue;
    keys.add(k);
  }
  const out = [...keys].sort();
  return { keys: out, total: out.length };
}

/**
 * B5621 —— **表格行里裸出的英文键名**（`findRawKeyLabels` 的盲区）。
 *
 * 现场：阳宅导出「八宅派 · 71 分」把 details 展开成表格，第一列是**键名单独成格**：
 * `<td>chart</td><td>嵌套 9 项：宅型=东四宅…</td>`。
 * `findRawKeyLabels` 只按 `key=value` 抽，**看不到这种形态** ⇒ 86 个英文键名上纸没人管。
 *
 * 判据（精确、不猜）：**单元格文本整格等于某个 details 键名** ⇒ 记一条。
 * 传 `keys` 而不是全量英文词，避免把正文里的英文术语（如 `E`/`N` 罗盘标记）误伤。
 *
 * @param {string} html
 * @param {Iterable<string>} keys 报告里真实存在的键（通常取 `results[*].details` 的键）
 * @returns {{keys: string[], total: number, cells: number}}
 */
export function findBareKeyCells(html, keys) {
  const cellTexts = [...String(html ?? '').matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g)]
    .map((m) => m[1].replace(/<[^>]*>/g, '').trim());
  const cellSet = new Set(cellTexts);
  // 只判"英文标识符"：含 CJK 的键本来就是中文名（传错也不会假红）
  const keySet = new Set([...keys].filter((k) => typeof k === 'string' && k.length > 0 && !/[\u4e00-\u9fff]/.test(k)));
  const hits = [...keySet].filter((k) => cellSet.has(k)).sort();
  return { keys: hits, total: hits.length, cells: cellTexts.length };
}

/**
 * B5590 —— **导出正文里的英文"值"**（不是键）：`宅型=east4`、`出生月=assumed-1`、`性别=absent`。
 *
 * 与 `findRawKeyLabels` 成对使用：键中文化了但值没映射，同样会印英文。
 * 判据取"像代码的值"（宁可少报也不误伤日期/数字）：
 *  - 带分隔符的 `assumed-1` / `parallel-average` / `assumed-facing`；
 *  - 字母+数字的 `east4` / `mt1`；
 *  - 少量哨兵词 `absent/assumed/unknown/none/male/female/true/false`。
 * 纯数字、中文、日期（`2026-12-08` 以数字开头）都不在内。
 */
const SENTINELS = new Set(['absent', 'assumed', 'unknown', 'none', 'null', 'male', 'female', 'true', 'false']);
const VALUE_CODE_PATTERNS = [
  /^[a-z][a-z0-9]*(?:[_-][a-z0-9]+)+$/, // assumed-1 / parallel-average
  /^[a-z]+\d+$/,                       // east4
];

export function findRawValueCodes(html, allow = []) {
  const text = String(html ?? '').replace(/<[^>]*>/g, ' ').replace(/&[a-z]+;/g, ' ');
  const allowSet = new Set(allow);
  const hits = new Set();
  for (const m of text.matchAll(/([^=，,\s<]{1,24})=([a-z][a-z0-9_-]{1,})/g)) {
    const v = m[2];
    if (allowSet.has(v)) continue;
    if (SENTINELS.has(v) || VALUE_CODE_PATTERNS.some((re) => re.test(v))) hits.add(v);
  }
  const out = [...hits].sort();
  return { values: out, total: out.length };
}

/**
 * B5606 —— **浮点尾巴**：导出里出现 `34.623421446804535`（14 位）这类原始浮点。
 * 面板坐标统一 `toFixed(5)`，导出必须同精度；>5 位小数一律视为"没格式化"。
 * 判据只看正文里的数字（剥标签后），整数/≤5 位小数不报（纬经 5 位≈1m，够用且与面板一致）。
 */
export function findOverPreciseNumbers(html, maxDecimals = 5) {
  const text = String(html ?? '').replace(/<[^>]*>/g, ' ').replace(/&[a-z]+;/g, ' ');
  const re = new RegExp(`\\d+\\.\\d{${maxDecimals + 1},}`, 'g');
  const hits = [...new Set(text.match(re) ?? [])];
  return { numbers: hits, total: hits.length };
}
