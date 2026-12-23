/**
 * B4493 —— "跨盘恒定"检测器（纯函数，供 `scripts/audit_degenerate_fields.mjs` 与锁共用）
 *
 * ## 为什么需要
 * B4482/4483/4488/4489/4490/4491 六批都是同一类缺陷：**字段存在，但值不随盘/评级变化**——
 * 恒 `C/60/可断`、恒 98 分、恒 0 分、"75 分和 30 分同一段宽裕"。之前只能靠人肉扫（B4492 台账 §三）。
 *
 * ## 三种"恒定"必须分开（B4492 口径）
 * 1. `defect`  —— 默认值/单位错（`score: 0`、`98/100` 顶格、`C/60` 恒档）
 * 2. `structural` —— 结构使然（"大限命宫与本命命宫重叠"对任何盘都成立）
 * 3. `evidence-driven` —— 证据驱动（`reportGates` 无回测样本 ⇒ 关闸）
 *
 * 只有 ① 要报；②③ 必须进 `KNOWN_STRUCTURAL` 白名单**并给理由**（含理由的机器核对，B3872 同族）。
 */

/** 值看起来像"结论"的键名（跨盘相同才可疑） */
export const VERDICT_KEY_RE =
  /(verdict|judg(e)?ment|grade|level|rating|confidence|advice|suggest|recommend|overalltrend|tone|canconclude)/i;

/** 值看起来像"分数"的键名（零方差 / 顶格可疑） */
export const SCORE_KEY_RE = /(score|rating|confidence|percentage|percent)/i;

/** 已知"结构使然/证据驱动"的恒定项：`<path>` → 理由（≥10 字）。新增项必须有理由（机器核对）。 */
export const KNOWN_STRUCTURAL = {
  /**
   * B4874 —— 原 `ziweiDayunReports[0].dayunSummary` 的键**已不存在**（该字段在
   * `ziwei_dayun_report.ts` 里叫 `yearlyOverview`），但白名单里一直挂着
   * ⇒ 「多余登记」检查（`findExtraRegistrations`）一上来就抓到它。
   * 说明保留在这里，键删掉 —— **白名单不许给不存在的字段背书**（B3860）。
   */
  'reportGates.userMessage':
    '证据驱动：无回测样本时一律输出同一句"严格证据不足"，reasonCodes 才是差异所在',
  // ↓ 以下 4 条是"静态标签/清单"，不含数据断语（B4493 首跑分类）
  'synthesisJudgement.question':
    '静态问句（"人生大运流年专项精密评估"），是本次评估的标题而非结论',
  'synthesisJudgement.mainHouse':
    '静态枚举（"命宫/身宫/夫妻/官禄/财帛"），说明评估覆盖哪些宫位，不随盘变',
  'synthesisJudgement.limitInteraction':
    '静态方法论描述（行限/流年/大运如何交织），不是对某张盘的判断',
  'synthesisJudgement.evidenceChain[0]':
    '五步证据清单的条目名（相位网络/余奴校验等），是"查了什么"而非"查出什么"',
  // ↓ 以下 5 条是"证据驱动"：所有盘都没给回测样本 ⇒ 同一句提示（B4482/B4495 口径）
  'synthesisJudgement.suggestedAction':
    '证据驱动：accuracy=null（0 条回测样本）时一律给同一句"先录入 ≥2 条大事"的操作指引',
  'synthesisJudgement.cannotConcludeReason':
    '证据驱动：无回测样本时同一句"未提供历史回测样本 ⇒ 不作定盘判断"（B4494 已区分"低于阈值"）',
  'diagnosis.recommendedAction[0]':
    '证据驱动：诊断建议清单取自固定的排查动作表，具体问题在 diagnosis.issues/status 上',
  'detailedReading[0].monthlyJudgement':
    '证据驱动：流月证据不足时一律"暂不输出高峰月"，有证据后该句消失',
  'detailedReading[0].backtestJudgement':
    '证据驱动：未提供该域回测样本时一律"不进行偏离修正"，有样本后改为偏差百分比',
  'rectificationReport.verdictReason':
    '证据驱动：0 个大事样本时同一句"回测大事样本不足（当前共 0 个）"',
  /**
   * B4872 —— `flattenScalars` 改成**带索引**后，同一份数据会冒出 `[1]` / `[2]` 位置的恒定项。
   * 它们与 `[0]` 是**同一性质**（同一段固定文案/同一档固定值），必须逐项登记，
   * 否则"索引化"只会让未登记数从 0 涨到 12。
   */
  'synthesisJudgement.evidenceChain[1]': '同上：五步证据清单的第 2 条条目名',
  'synthesisJudgement.evidenceChain[2]': '同上：五步证据清单的第 3 条条目名',
  'diagnosis.recommendedAction[1]': '同上：固定排查动作表第 2 条',
  'detailedReading[0].backtestJudgement': '同上：无回测样本时的固定说明',
  'detailedReading[1].monthlyJudgement': '同上：流月证据不足时的固定说明',
  'detailedReading[1].backtestJudgement': '同上：无回测样本时的固定说明',
  'detailedReading[1].natalJudgement': '证据驱动：该域本命证据不足时一律"暂不作细断"，有证据后改为具体断语',
  'detailedReading[2].monthlyJudgement': '同上：流月证据不足时的固定说明',
  'detailedReading[2].backtestJudgement': '同上：无回测样本时的固定说明',
  /**
   * 紫微格局的 `level` 是**古籍定义的格局等第**（如"紫府同宫=上格"），不是评分推导值
   * ⇒ 同格局名必然同等级；四盘前两个格局恰好都命中上格（结构性，不是缺陷）。
   */
  'ziweiPatterns[0].level': '结构使然：格局等第由古籍定义（按格局名查表），非评分推导',
  'ziweiPatterns[1].level': '结构使然：同上——格局等第按格局名查古籍表，非评分推导',
  /**
   * `eventInference[].confidence` 按 **tier 分档**赋值（isKey⇒0.8 / 其余⇒0.6 / 有干扰⇒≤0.45），
   * 不是精确概率 ⇒ 同一档必然同值。四盘首事件都不是关键事件 ⇒ 恒 0.6。
   */
  'eventInference[0].confidence': '结构使然：置信度按 tier 分档（0.8/0.6/≤0.45），非精确概率',
  /**
   * B5350 —— `annualEvidence[].confidence` = 年层证据集均值（保留两位小数）。
   * 归一化后 0.845–0.854 都落到 0.85，四盘首两年恰好同值；是**取整精度**不是兜底。
   */
  'annualEvidence[0].confidence':
    '计算派生：年层置信度=年规则集均值，保留两位小数（0.845–0.854 均落 0.85），不是默认值',
  'annualEvidence[1].confidence':
    '计算派生：同上（年规则集均值取两位小数），与 [0] 同性质',

  'rectificationReport.advice':
    '证据驱动：未做格点搜索时同一句"仅提供原局大事吻合率"说明',
  // ↓ 以下 6 条是"计算派生/设计常数"：值恒定来自数据巧合或公式，不是默认值兜底
  'diagnosis.scores.rule_coverage':
    '计算派生：min(1, 已核验规则数/30) ⇒ 本批四盘均 ≥30 条规则 ⇒ 100；规则不足时会下降',
  'diagnosis.scores.ruleCatalogCoverage':
    '计算派生：min(1, 规则目录/30)，与 rule_coverage 同源，达上限即 100',
  'diagnosis.scores.chartEvidenceCoverage':
    '计算派生：min(1, 已激活证据数/3)，本批四盘均 ≥3 条 ⇒ 100',
  'sensitivity.moon.confidence_penalty':
    '计算派生：近宫界 10 / 近宿界 5 / 其余 0（processor.ts:112），本批四盘都不在边界 ⇒ 0',
  'rawScoreSummary.baseScore':
    '设计常数：总分基线 60，最终分 = baseScore + totalDelta（processor.ts:592），恒定是设计而非兜底',
  'domainDetailsMap.奴仆.confidence':
    '计算派生：主星亮度二级派生（明=0.85 / 其余=0.65，processor.ts:675），本批奴仆宫主星均明 ⇒ 巧合恒定',
  'domainDetailsMap.夫妻.confidence':
    '计算派生：同上（明=0.85 / 其余=0.65），本批夫妻宫主星均明 ⇒ 巧合恒定',
  'starPowers.火星.brightnessScore':
    '数据巧合：取值只有 庙95/旺85/明75/平50/半40/暗30 六档，本批四盘火星同档；跨 12 盘实测出现 40 与 75',
  /**
   * B4874 —— 原占位键 `starPowers.紫气.brightnessScore__moved_to_KNOWN_GAPS` 是**编出来的**
   * （不是真实路径），只为写一句"见 KNOWN_GAPS，不许在此背书"。
   * 改成注释即可：**占位不该占用键名**，否则「多余登记」检查会把它当真。
   * 真实缺口在 `KNOWN_GAPS['starPowers.紫气.brightnessScore']`（四余不参与庙/垣/殿，B4498）。
   */
  // ↓ B4498：以下 6 条经多盘复核为"分支选择/数据巧合"，不是默认值兜底
  'ziweiXiantianHoutian.analysis.advice':
    '分支话术：4 句固定建议按"先天>后天 / 后天>先天 / 平衡 / 同宫"选择（ziwei_xiantian_houtian.ts balance 分支），本批三盘同为"先天优越"',
  'domainDetailsMap.福德.confidence':
    '计算派生：主星亮度二级派生（明=0.85 / 其余=0.65，processor.ts:675），本批福德宫主星皆明 ⇒ 巧合恒定',
  'huangjiResult.annualScore':
    '同一年主导：值年卦卦气与变爻修正对该年所有盘相同，个人差异只经方位修正（±5）体现；本批三盘方位修正皆 0 ⇒ 67',
  'baziScoring.tenGodScores.正官':
    '数据巧合：六盘实测 0/0/0/6/0/5（会变化），本批三盘无正官透干 ⇒ 0',
  'starPowers.水星.brightnessScore':
    '数据巧合：亮度六档取值，本批三盘水星同档（40）',
  'hourSensitivity.certaintyScore':
    '计算派生：low 档公式 `Math.max(10, gap*3)`（bazi_hour_sensitivity.ts:419），本批三盘 gap<4 ⇒ 都落到下限 10',
};

/**
 * **已确认的缺口**（不是"正常"，而是"知道它不对、但改它要连带重定基线/需裁定"）。
 *
 * 与 `KNOWN_STRUCTURAL` 的区别：后者是"恒定是正确的"；这里是"恒定是缺陷，暂不动"。
 * 闸门**不因它们失败**（否则只要存在已知缺口，闸门就永远红，会被人关掉），
 * 但每次输出都会打印它们，且要求理由写明"为什么暂不动 + 动了会怎样"。
 */
export const KNOWN_GAPS = {
  'starPowers.紫气.brightnessScore':
    '四余不参与庙/垣/殿判定（紫气在申其庙也判半=40）。语证表已备（qizheng_miao_table rumiao 三源对拍），'
    + '但实测纳入后紫气 40→75，连带 qizheng 月限命中窗与"长驻星"触发变化（b1142/b1145 真值基线失配）⇒ 需先裁定四余亮度是否进入月限，再连同基线重定',
};

const isFiniteNum = (v) => typeof v === 'number' && Number.isFinite(v);
const isText = (v) => typeof v === 'string' && v.trim().length >= 8;

/**
 * 把报告摊平成 `{path: value}`（深度 ≤ maxDepth，数组取前 3 项并归一到 `[]`）。
 * 只收集"标量 + 字符串"，对象/数组继续下钻。
 */
export function flattenScalars(report, maxDepth = 3, maxArrayItems = 3) {
  const out = new Map();
  const walk = (node, pathStr, depth) => {
    if (depth > maxDepth || node === null || node === undefined) return;
    if (typeof node === 'string' || isFiniteNum(node)) {
      out.set(pathStr, node);
      return;
    }
    if (typeof node !== 'object') return;
    if (Array.isArray(node)) {
      /**
       * B4872 —— **数组项要带索引**（原来全部压到 `xxx[]`，`Map.set` 只留末项）。
       *
       * 后果（B4862 实测）：`recommendations[]` 的"恒定"实际只比了**末项**
       * （往往是通用建议，如"入户玄关宜放鞋柜"），而**首项确实随坐向变**
       * （"五黄煞位(宫3)/(宫1)/(宫4)"）⇒ 判据看起来在工作、其实只看了 1/N。
       *
       * 改为 `recommendations[0]` / `[1]` / `[2]` ⇒ 每一项独立参与"跨样本恒定"比较。
       * 代价：`KNOWN_STRUCTURAL` 的键要从 `xxx[]` 改成 `xxx[0]`…（本批同步迁移）。
       */
      for (let i = 0; i < Math.min(node.length, maxArrayItems); i++) {
        walk(node[i], pathStr ? `${pathStr}[${i}]` : `[${i}]`, depth + 1);
      }
      return;
    }
    for (const [k, v] of Object.entries(node)) walk(v, pathStr ? `${pathStr}.${k}` : k, depth + 1);
  };
  walk(report, '', 0);
  return out;
}

/**
 * 跨盘比对。
 * @param {Array<{label:string, report:any}>} reports ≥2 份
 * @param {{maxDepth?:number, knownStructural?:Record<string,string>}} opts
 * @returns {{constants:Array, saturated:Array, zeroVariance:Array, unknownConstants:Array, summaries:object}}
 */
export function detectDegenerate(reports, opts = {}) {
  const maxDepth = opts.maxDepth ?? 3;
  const known = opts.knownStructural ?? KNOWN_STRUCTURAL;
  const gaps = opts.knownGaps ?? KNOWN_GAPS;
  const flat = reports.map((r) => flattenScalars(r.report, maxDepth));
  const keys = new Set();
  for (const f of flat) for (const k of f.keys()) keys.add(k);

  const constants = [];
  const saturated = [];
  const zeroVariance = [];

  for (const key of keys) {
    const vals = flat.map((f) => f.get(key));
    if (vals.some((v) => v === undefined)) continue; // 只在所有盘都出现时才判"恒定"
    const first = vals[0];

    if (isText(first)) {
      if (!VERDICT_KEY_RE.test(key)) continue;
      if (vals.every((v) => v === first)) {
        constants.push({ path: key, value: String(first).slice(0, 80), reason: known[key] ?? null });
      }
      continue;
    }

    if (isFiniteNum(first)) {
      if (!SCORE_KEY_RE.test(key)) continue;
      const nums = vals;
      const min = Math.min(...nums), max = Math.max(...nums);
      if (min === max) {
        zeroVariance.push({ path: key, value: min, reason: known[key] ?? null });
        // 只有 0–100 量纲才谈"顶格"（supportScore=284 这类累加值不适用，B4493 首跑误报）
        if (min === 0 && max <= 100) saturated.push({ path: key, value: min, reason: known[key] ?? null });
        else if (min >= 98 && max <= 100) saturated.push({ path: key, value: min, reason: known[key] ?? null });
      } else if (max <= 100 && min >= 98) {
        saturated.push({ path: key, value: max, reason: known[key] ?? null });
      }
    }
  }

  const all = [
    ...constants.map((c) => ({ ...c, kind: 'constant-text' })),
    ...zeroVariance.map((c) => ({ ...c, kind: 'zero-variance' })),
    ...saturated.map((c) => ({ ...c, kind: 'saturated' })),
  ];
  // 已确认缺口：不参与闸门判定，但单独列出（"知道它不对"和"它是正常"必须分开，B3860）
  const knownGapsHit = all.filter((c) => gaps[c.path] && !c.reason)
    .map((c) => ({ ...c, gapReason: gaps[c.path] }));
  const unknown = all.filter((c) => !c.reason && !gaps[c.path]);

  return {
    constants, saturated, zeroVariance, unknownConstants: unknown, knownGapsHit,
    summaries: {
      reports: reports.length,
      keysSeen: keys.size,
      constants: constants.length,
      zeroVariance: zeroVariance.length,
      saturated: saturated.length,
      unknown: unknown.length,
      knownGaps: knownGapsHit.length,
    },
  };
}

/**
 * B4874 —— **"多余登记"检查**（白名单腐化，B3860 的机器化）。
 *
 * 为什么需要：`auditKnownReasons()` 只查"理由够不够长"，查不出"登记了一个根本不存在的键"。
 * 实测：`KNOWN_STRUCTURAL` 里 39 条有 **2 条**在本域从未出现（一个字段已改名、一个是占位键）
 * —— 白名单可以这样腐化成"看起来都交代过了"。
 *
 * @param {Record<string,string>} known  白名单（键 → 理由）
 * @param {Set<string>|Iterable<string>} seenKeys 本次实际扫到的键
 * @returns {string[]} 在本域从未出现过的登记键
 */
export function findExtraRegistrations(known, seenKeys) {
  const seen = seenKeys instanceof Set ? seenKeys : new Set(seenKeys ?? []);
  return Object.keys(known ?? {}).filter((k) => !seen.has(k));
}

/** 白名单理由必须"点到具体位置"（禁止"仅用于展示"这类含糊话，B3860 口径） */
export function auditKnownReasons(known = KNOWN_STRUCTURAL) {
  const bad = [];
  for (const [k, v] of Object.entries(known)) {
    const r = String(v ?? '').trim();
    if (r.length < 10) bad.push({ path: k, reason: r, why: '理由过短（<10 字）' });
    else if (/仅用于展示|仅供参考|暂无/.test(r)) bad.push({ path: k, reason: r, why: '含糊话（B3860）' });
  }
  return bad;
}
