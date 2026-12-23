/**
 * B5614 —— **六爻基础表的外部锚**（八卦爻码 / 八宫六十四卦 / 纳甲 / 六神 / 五行生克）
 *
 * 与 B5610–B5613 同族：这些表错了「单盘仍自洽」——排出的是**另一卦**（卦名/纳甲/六神整盘偏移），
 * 报告上看不出异常。判据只拿**独立抄写的经典**，不拿本仓输出当答案：
 *  - 八卦爻码（自下而上 1=阳 0=阴）：乾111 兑011 离101 震001 巽110 坎010 艮100 坤000；五行、卦符；
 *  - 六十四卦：64 个「上卦-下卦」对**恰好各一次**（8×8 全表），64 个卦名互不重复；
 *    64 条经典锚（卦名 → 上下卦）；八宫：本宫卦上=下=宫名、宫五行 = 该卦五行；
 *  - 纳甲：乾甲壬/坤乙癸/震庚/巽辛/坎戊/离己/艮丙/兑丁；纳支内外卦（阳卦顺行、阴卦逆行）逐爻；
 *  - 六神：顺序（青龙朱雀勾陈腾蛇白虎玄武）+ 日干起神（甲乙青龙…壬癸玄武）；
 *  - 五行：`SHENG_MAP` 相生环、`KE_MAP` 相克环，且**克 = 生∘生**（隔一位）。
 */
export const CLASSIC_TRIGRAMS = Object.freeze({
  乾: { code: 0b111, element: '金', symbol: '☰' },
  兑: { code: 0b011, element: '金', symbol: '☱' },
  离: { code: 0b101, element: '火', symbol: '☲' },
  震: { code: 0b001, element: '木', symbol: '☳' },
  巽: { code: 0b110, element: '木', symbol: '☴' },
  坎: { code: 0b010, element: '水', symbol: '☵' },
  艮: { code: 0b100, element: '土', symbol: '☶' },
  坤: { code: 0b000, element: '土', symbol: '☷' },
});

/** 64 卦经典锚：卦名 → [上卦, 下卦]（独立抄写：序卦传顺序） */
export const CLASSIC_HEXAGRAM_TRIGRAMS = Object.freeze({
  乾为天: ['乾', '乾'], 坤为地: ['坤', '坤'], 水雷屯: ['坎', '震'], 山水蒙: ['艮', '坎'],
  水天需: ['坎', '乾'], 天水讼: ['乾', '坎'], 地水师: ['坤', '坎'], 水地比: ['坎', '坤'],
  风天小畜: ['巽', '乾'], 天泽履: ['乾', '兑'], 地天泰: ['坤', '乾'], 天地否: ['乾', '坤'],
  天火同人: ['乾', '离'], 火天大有: ['离', '乾'], 地山谦: ['坤', '艮'], 雷地豫: ['震', '坤'],
  泽雷随: ['兑', '震'], 山风蛊: ['艮', '巽'], 地泽临: ['坤', '兑'], 风地观: ['巽', '坤'],
  火雷噬嗑: ['离', '震'], 山火贲: ['艮', '离'], 山地剥: ['艮', '坤'], 地雷复: ['坤', '震'],
  天雷无妄: ['乾', '震'], 山天大畜: ['艮', '乾'], 山雷颐: ['艮', '震'], 泽风大过: ['兑', '巽'],
  坎为水: ['坎', '坎'], 离为火: ['离', '离'], 泽山咸: ['兑', '艮'], 雷风恒: ['震', '巽'],
  天山遁: ['乾', '艮'], 雷天大壮: ['震', '乾'], 火地晋: ['离', '坤'], 地火明夷: ['坤', '离'],
  风火家人: ['巽', '离'], 火泽睽: ['离', '兑'], 水山蹇: ['坎', '艮'], 雷水解: ['震', '坎'],
  山泽损: ['艮', '兑'], 风雷益: ['巽', '震'], 泽天夬: ['兑', '乾'], 天风姤: ['乾', '巽'],
  泽地萃: ['兑', '坤'], 地风升: ['坤', '巽'], 泽水困: ['兑', '坎'], 水风井: ['坎', '巽'],
  泽火革: ['兑', '离'], 火风鼎: ['离', '巽'], 震为雷: ['震', '震'], 艮为山: ['艮', '艮'],
  风山渐: ['巽', '艮'], 雷泽归妹: ['震', '兑'], 雷火丰: ['震', '离'], 火山旅: ['离', '艮'],
  巽为风: ['巽', '巽'], 兑为泽: ['兑', '兑'], 风水涣: ['巽', '坎'], 水泽节: ['坎', '兑'],
  风泽中孚: ['巽', '兑'], 雷山小过: ['震', '艮'], 水火既济: ['坎', '离'], 火水未济: ['离', '坎'],
});

/** 八宫 → 宫五行（八纯卦五行） */
export const CLASSIC_PALACE_ELEMENT = Object.freeze({
  乾宫: '金', 坎宫: '水', 艮宫: '土', 震宫: '木', 巽宫: '木', 离宫: '火', 坤宫: '土', 兑宫: '金',
});

/** 纳甲天干：[内卦干, 外卦干] */
export const CLASSIC_NAYIN_GAN = Object.freeze({
  乾: ['甲', '壬'], 坤: ['乙', '癸'], 震: ['庚', '庚'], 巽: ['辛', '辛'],
  坎: ['戊', '戊'], 离: ['己', '己'], 艮: ['丙', '丙'], 兑: ['丁', '丁'],
});

/** 纳支（内卦，初爻→三爻）；阳卦顺行、阴卦逆行 */
export const CLASSIC_NAYIN_ZHI_LOWER = Object.freeze({
  乾: ['子', '寅', '辰'], 坤: ['未', '巳', '卯'], 震: ['子', '寅', '辰'], 巽: ['丑', '亥', '酉'],
  坎: ['寅', '辰', '午'], 离: ['卯', '丑', '亥'], 艮: ['辰', '午', '申'], 兑: ['巳', '卯', '丑'],
});

/** 纳支（外卦，四爻→上爻） */
export const CLASSIC_NAYIN_ZHI_UPPER = Object.freeze({
  乾: ['午', '申', '戌'], 坤: ['丑', '亥', '酉'], 震: ['午', '申', '戌'], 巽: ['未', '巳', '卯'],
  坎: ['申', '戌', '子'], 离: ['酉', '未', '巳'], 艮: ['戌', '子', '寅'], 兑: ['亥', '酉', '未'],
});

export const CLASSIC_LIUSHEN = Object.freeze(['青龙', '朱雀', '勾陈', '腾蛇', '白虎', '玄武']);

/** 日干 → 初爻六神（甲乙青龙 丙丁朱雀 戊勾陈 己腾蛇 庚辛白虎 壬癸玄武） */
export const CLASSIC_DAY_GAN_LIUSHEN = Object.freeze({
  甲: 0, 乙: 0, 丙: 1, 丁: 1, 戊: 2, 己: 3, 庚: 4, 辛: 4, 壬: 5, 癸: 5,
});

/** 五行相生 / 相克（外部） */
export const CLASSIC_SHENG = Object.freeze({ 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' });
export const CLASSIC_KE = Object.freeze({ 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' });

const TRIGRAM_NAMES = Object.keys(CLASSIC_TRIGRAMS);

/**
 * @param {object} t
 * @param {Record<string,{code:number,element?:string,symbol?:string}>} t.trigrams
 * @param {Record<string,{element:string,hexagrams:Array<[string,string,string]>}>} t.palaces
 * @param {Record<string,string[]>} t.nayinGan
 * @param {Record<string,string[]>} t.nayinZhiLower
 * @param {Record<string,string[]>} t.nayinZhiUpper
 * @param {ReadonlyArray<string>} t.liuShen
 * @param {Record<string,number>} t.dayGanLiuShen
 * @param {Record<string,string>} t.sheng
 * @param {Record<string,string>} t.ke
 * @param {() => number[]} [t.codeGaps]
 */
export function checkLiuyaoTables(t) {
  const violations = [];
  const stats = {};

  // ① 八卦
  const tri = t?.trigrams ?? {};
  stats.trigrams = Object.keys(tri).length;
  const triMissing = TRIGRAM_NAMES.filter((n) => !(n in tri));
  const triExtra = Object.keys(tri).filter((n) => !TRIGRAM_NAMES.includes(n));
  if (triMissing.length) violations.push({ rule: 'trigram_missing', detail: triMissing });
  if (triExtra.length) violations.push({ rule: 'trigram_extra', detail: triExtra });
  for (const [name, exp] of Object.entries(CLASSIC_TRIGRAMS)) {
    const got = tri[name] ?? {};
    if (got.code !== exp.code) violations.push({ rule: 'trigram_code', detail: { name, got: got.code, want: exp.code } });
    if (exp.element && got.element !== exp.element) violations.push({ rule: 'trigram_element', detail: { name, got: got.element, want: exp.element } });
    if (exp.symbol && got.symbol !== exp.symbol) violations.push({ rule: 'trigram_symbol', detail: { name, got: got.symbol, want: exp.symbol } });
  }
  const codes = new Set(Object.values(tri).map((v) => v?.code));
  stats.trigramCodes = codes.size;
  if (codes.size !== 8) violations.push({ rule: 'trigram_code_bijection', detail: [...codes] });
  if (typeof t?.codeGaps === 'function') {
    const gaps = t.codeGaps();
    stats.codeGaps = gaps;
    if (gaps.length) violations.push({ rule: 'trigram_code_gaps', detail: gaps });
  }

  // ② 八宫六十四卦
  const palaces = t?.palaces ?? {};
  const palaceNames = Object.keys(palaces);
  stats.palaces = palaceNames.length;
  if (palaceNames.length !== 8) violations.push({ rule: 'palace_count', detail: palaceNames.length });
  const seenNames = [];
  const seenPairs = [];
  for (const [pName, info] of Object.entries(palaces)) {
    const list = info?.hexagrams ?? [];
    stats[`${pName}_n`] = list.length;
    if (list.length !== 8) violations.push({ rule: 'palace_hexagrams_count', detail: { palace: pName, n: list.length } });
    if (CLASSIC_PALACE_ELEMENT[pName] !== info?.element) {
      violations.push({ rule: 'palace_element', detail: { palace: pName, got: info?.element, want: CLASSIC_PALACE_ELEMENT[pName] } });
    }
    const first = list[0];
    if (first) {
      const gua = pName.replace(/宫$/, '');
      if (first[1] !== gua || first[2] !== gua) {
        violations.push({ rule: 'palace_self_hexagram', detail: { palace: pName, got: [first[1], first[2]], want: gua } });
      }
      if (tri[gua] && info?.element !== tri[gua].element) {
        violations.push({ rule: 'palace_element_vs_trigram', detail: { palace: pName, got: info?.element, trigram: tri[gua]?.element } });
      }
    }
    for (const row of list) {
      const [hName, upper, lower] = row ?? [];
      seenNames.push(hName);
      seenPairs.push(`${upper}-${lower}`);
      if (!tri[upper]) violations.push({ rule: 'hexagram_upper_unknown', detail: { hexagram: hName, upper } });
      if (!tri[lower]) violations.push({ rule: 'hexagram_lower_unknown', detail: { hexagram: hName, lower } });
    }
  }
  stats.hexagrams = seenNames.length;
  stats.uniqueNames = new Set(seenNames).size;
  if (stats.uniqueNames !== 64) violations.push({ rule: 'hexagram_names_unique', detail: stats.uniqueNames });
  const expectPairs = TRIGRAM_NAMES.flatMap((u) => TRIGRAM_NAMES.map((l) => `${u}-${l}`));
  const missingPairs = expectPairs.filter((p) => !seenPairs.includes(p));
  const dupPairs = seenPairs.filter((p, i) => seenPairs.indexOf(p) !== i);
  if (missingPairs.length || dupPairs.length) {
    violations.push({ rule: 'hexagram_pairs_cover', detail: { missing: missingPairs.slice(0, 8), dup: [...new Set(dupPairs)].slice(0, 8) } });
  }

  // ③ 64 条经典锚
  const anchorNames = Object.keys(CLASSIC_HEXAGRAM_TRIGRAMS);
  stats.anchors = anchorNames.length;
  const byPair = new Map(seenPairs.map((p, i) => [p, seenNames[i]]));
  for (const [hName, [upper, lower]] of Object.entries(CLASSIC_HEXAGRAM_TRIGRAMS)) {
    const got = byPair.get(`${upper}-${lower}`);
    if (got !== hName) violations.push({ rule: 'hexagram_anchor', detail: { pair: `${upper}-${lower}`, got: got ?? null, want: hName } });
  }

  // ④ 纳甲
  for (const g of TRIGRAM_NAMES) {
    const expGan = CLASSIC_NAYIN_GAN[g];
    if (JSON.stringify(t?.nayinGan?.[g]) !== JSON.stringify(expGan)) {
      violations.push({ rule: 'nayin_gan', detail: { gua: g, got: t?.nayinGan?.[g], want: expGan } });
    }
    for (const [key, exp] of [['nayinZhiLower', CLASSIC_NAYIN_ZHI_LOWER], ['nayinZhiUpper', CLASSIC_NAYIN_ZHI_UPPER]]) {
      const got = t?.[key]?.[g];
      if (JSON.stringify(got) !== JSON.stringify(exp[g])) {
        violations.push({ rule: key, detail: { gua: g, got, want: exp[g] } });
      }
    }
  }

  // ⑤ 六神
  if (JSON.stringify([...(t?.liuShen ?? [])]) !== JSON.stringify([...CLASSIC_LIUSHEN])) {
    violations.push({ rule: 'liushen_order', detail: t?.liuShen });
  }
  for (const [gan, idx] of Object.entries(CLASSIC_DAY_GAN_LIUSHEN)) {
    if (t?.dayGanLiuShen?.[gan] !== idx) {
      violations.push({ rule: 'liushen_day_gan', detail: { gan, got: t?.dayGanLiuShen?.[gan], want: idx } });
    }
  }

  // ⑥ 五行生克：环 + 克=生∘生
  for (const [k, v] of Object.entries(CLASSIC_SHENG)) {
    if (t?.sheng?.[k] !== v) violations.push({ rule: 'sheng_map', detail: { k, got: t?.sheng?.[k], want: v } });
    if (t?.ke?.[k] !== CLASSIC_KE[k]) violations.push({ rule: 'ke_map', detail: { k, got: t?.ke?.[k], want: CLASSIC_KE[k] } });
    const viaSheng = t?.sheng?.[t?.sheng?.[k]];
    if (viaSheng !== t?.ke?.[k]) violations.push({ rule: 'ke_equals_sheng_sheng', detail: { k, viaSheng, ke: t?.ke?.[k] } });
  }
  return { violations, stats };
}
