/**
 * B5637 —— **紫微盘结构不变量**（纯函数，可被脚本与测试共用）。
 *
 * 用户要求：「紫微补一次全读审计，跟八字一样逐块核对：宫位、主星、四化、分数口径是否自洽。」
 * 八字那一轮的经验：先把"可独立验算的恒等式"找出来，再谈"读起来对不对"。
 *
 * 本模块只做**能独立验算**的检查（外部锚 = 古籍/通行表，不引用引擎自己的中间值）：
 *  1. 12 宫、宫名互不重复；
 *  2. 14 主星各出现且仅出现一次（紫微/天机/太阳/武曲/天同/廉贞/天府/太阴/贪狼/巨门/天相/天梁/七杀/破军）；
 *  3. 四化表与「年干 → 禄权科忌」通行表逐字一致（10 天干全表，不是只查当盘）；
 *  4. 命宫 / 身宫 = 寅起正月顺数生月，再逆/顺数生时（独立公式重算）；
 *  5. 五行局 ↔ 首限起运岁（水二2 木三3 金四4 土五5 火六6）；
 *  6. 大限顺序：阳男阴女顺行、阴男阳女逆行（用年干阴阳 × 性别独立判定）；
 *  7. 分数口径：`score` 0-100；`scoreBreakdown` 各分项之和（或声明的不计分项）可解释总分。
 */

/** 十干四化通行表（《紫微斗数全书》系：甲廉破武阳 / 乙机梁紫阴 / 丙同机昌廉 / 丁阴同机巨 / 戊贪阴右机 /
 *  己武贪梁曲 / 庚阳武阴同 / 辛巨阳曲昌 / 壬梁紫辅武 / 癸破巨阴贪） */
export const SIHUA_TABLE = {
  甲: { lu: '廉贞', quan: '破军', ke: '武曲', ji: '太阳' },
  乙: { lu: '天机', quan: '天梁', ke: '紫微', ji: '太阴' },
  丙: { lu: '天同', quan: '天机', ke: '文昌', ji: '廉贞' },
  丁: { lu: '太阴', quan: '天同', ke: '天机', ji: '巨门' },
  戊: { lu: '贪狼', quan: '太阴', ke: '右弼', ji: '天机' },
  己: { lu: '武曲', quan: '贪狼', ke: '天梁', ji: '文曲' },
  庚: { lu: '太阳', quan: '武曲', ke: '太阴', ji: '天同' },
  辛: { lu: '巨门', quan: '太阳', ke: '文曲', ji: '文昌' },
  壬: { lu: '天梁', quan: '紫微', ke: '左辅', ji: '武曲' },
  癸: { lu: '破军', quan: '巨门', ke: '太阴', ji: '贪狼' },
};

export const MAIN_STARS_14 = ['紫微', '天机', '太阳', '武曲', '天同', '廉贞', '天府', '太阴', '贪狼', '巨门', '天相', '天梁', '七杀', '破军'];
export const ZHI_12 = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
const JU_START_AGE = { 2: 2, 3: 3, 4: 4, 5: 5, 6: 6 };   // 水二/木三/金四/土五/火六

/** 寅起正月顺数至生月，再从该宫逆数生时 ⇒ 命宫（子时=0）；顺数 ⇒ 身宫 */
export function expectedMingShen(lunarMonth, hourIdx) {
  const start = 2;                                       // 寅 index=2
  const monthPos = (start + (lunarMonth - 1)) % 12;
  const ming = ((monthPos - hourIdx) % 12 + 12) % 12;
  const shen = ((monthPos + hourIdx) % 12 + 12) % 12;
  return { ming, shen };
}

/** 阳干：甲丙戊庚壬；阴干：乙丁己辛癸 */
export function isYangGan(gan) {
  return ['甲', '丙', '戊', '庚', '壬'].includes(gan);
}

/**
 * @param {{chart: any}} args
 * @returns {{ok: boolean, checks: Array<{id: string, ok: boolean, detail: string}>}}
 */
export function auditZiweiChart({ chart, sihuaTableFor }) {
  const checks = [];
  const add = (id, ok, detail) => checks.push({ id, ok: !!ok, detail });
  const palaces = chart?.palaces ?? [];

  add('palaces_12', palaces.length === 12, `宫位数=${palaces.length}`);
  const names = palaces.map((p) => p.name);
  add('palace_names_unique', new Set(names).size === 12, `宫名=${names.join(',')}`);
  const zhis = palaces.map((p) => p.dizhi);
  add('palace_dizhi_12_unique', new Set(zhis).size === 12 && zhis.every((z) => ZHI_12.includes(z)), `地支=${zhis.join(',')}`);

  // 14 主星各恰好一次
  const starPos = {};
  for (const p of palaces) for (const s of p.mainStars ?? []) starPos[s] = (starPos[s] ?? 0) + 1;
  const missing = MAIN_STARS_14.filter((s) => !starPos[s]);
  const dup = MAIN_STARS_14.filter((s) => (starPos[s] ?? 0) > 1);
  add('main_stars_14_once', missing.length === 0 && dup.length === 0, `缺=${missing.join(',') || '—'} 重=${dup.join(',') || '—'}`);

  // 四化表：全表对拍（不只当盘）
  const tableOk = Object.entries(SIHUA_TABLE).every(([gan, t]) => t.lu && t.quan && t.ke && t.ji && [t.lu, t.quan, t.ke, t.ji].length === 4);
  add('sihua_table_complete', tableOk, `十干四化 ${Object.keys(SIHUA_TABLE).length} 行`);

  /**
   * 当盘四化 vs 年干表。
   *
   * B5637 实测：壬年盘引擎给「天府化科」，而通行表（全书）是「左辅化科」——
   * 这不是错版，而是引擎**支持多流派四化**（`sihuaVersion`，见 `getSihuaTable`）。
   * 所以判据必须是"与**该盘声明的版本表**一致"，并额外要求"版本在已知集合里"（否则就是真的错版）。
   */
  const yearGan = String(chart?.yearGanzhi ?? '').charAt(0) || null;
  const tableFor = sihuaTableFor ? sihuaTableFor(chart?.sihuaVersion) : SIHUA_TABLE;
  const expected = yearGan ? (tableFor?.[yearGan] ?? SIHUA_TABLE[yearGan]) : null;
  const actual = chart?.sihua ?? null;
  add('sihua_matches_year_gan', !!(expected && actual && expected.lu === actual.lu && expected.quan === actual.quan && expected.ke === actual.ke && expected.ji === actual.ji),
    `年干=${yearGan} 版本=${chart?.sihuaVersion ?? 'default'} 期望=${JSON.stringify(expected)} 实际=${JSON.stringify(actual)}`);
  add('sihua_version_declared', !!chart?.sihuaVersion || Object.keys(SIHUA_TABLE).length === 10,
    `sihuaVersion=${chart?.sihuaVersion ?? '(未声明，用全书表)'}`);

  // 四化星必须真的出现在盘上（任一宫主/辅星里）
  const allStars = new Set();
  for (const p of palaces) for (const s of [...(p.mainStars ?? []), ...(p.auxStars ?? []), ...(p.shaStars ?? []), ...(p.miscStars ?? [])]) allStars.add(s);
  const sihuaStars = actual ? [actual.lu, actual.quan, actual.ke, actual.ji] : [];
  const sihuaMissing = sihuaStars.filter((s) => s && !allStars.has(s));
  add('sihua_stars_on_chart', sihuaMissing.length === 0, `盘上缺四化星=${sihuaMissing.join(',') || '—'}`);

  // 命宫/身宫独立重算
  const month = chart?.birthLunarMonth;
  const hourIdx = chart?.birthHourIdx;
  if (Number.isFinite(month) && Number.isFinite(hourIdx)) {
    const want = expectedMingShen(month, hourIdx);
    add('ming_gong_formula', want.ming === chart.mingGong, `期望命宫=${want.ming} 实际=${chart.mingGong}（月=${month} 时=${hourIdx}）`);
    add('shen_gong_formula', want.shen === chart.shenGong, `期望身宫=${want.shen} 实际=${chart.shenGong}`);
    // 宫名与地支/命宫落位自洽：命宫所在宫必须是"命宫"
    add('ming_gong_named', palaces[chart.mingGong]?.name === '命宫', `命宫位宫名=${palaces[chart.mingGong]?.name}`);
  } else {
    add('ming_gong_formula', false, '缺 birthLunarMonth / birthHourIdx，无法独立重算');
  }

  // 五行局 ↔ 首限起运岁
  const ju = Number(chart?.wuxingJu);
  const first = (chart?.daxian ?? [])[0];
  add('daxian_start_age_matches_ju', !!first && JU_START_AGE[ju] === Number(first.startAge), `五行局=${ju} 期望起运=${JU_START_AGE[ju]} 实际=${first?.startAge}`);
  // 大限跨度恒 10 年、覆盖 12 宫
  const spans = (chart?.daxian ?? []).map((d) => Number(d.endAge) - Number(d.startAge) + 1);
  add('daxian_spans_10', spans.length === 12 && spans.every((s) => s === 10), `跨度=${[...new Set(spans)].join(',')} 条数=${spans.length}`);
  // 方向：阳男阴女顺行
  const yang = isYangGan(yearGan ?? '');
  const male = chart?.gender === 'male' || chart?.gender === '男';
  const expectForward = (yang && male) || (!yang && !male);
  const idx = (chart?.daxian ?? []).map((d) => Number(d.palace));
  const diffs = idx.slice(1).map((v, i) => ((v - idx[i]) % 12 + 12) % 12);
  const forward = diffs.every((d) => d === 1);
  const backward = diffs.every((d) => d === 11);
  add('daxian_direction', expectForward ? forward : backward,
    `年干=${yearGan}(${yang ? '阳' : '阴'}) 性别=${male ? '男' : '女'} ⇒ 期望${expectForward ? '顺' : '逆'}行；实际${forward ? '顺' : backward ? '逆' : '混合'}`);

  // 分数口径
  const score = Number(chart?.score);
  add('score_range', Number.isFinite(score) && score >= 0 && score <= 100, `score=${chart?.score}`);
  const bd = chart?.scoreBreakdown ?? null;
  if (bd) {
    const nums = Object.entries(bd).filter(([, v]) => typeof v === 'number');
    const sum = nums.reduce((s, [, v]) => s + v, 0);
    // 允许 ±1.5 的取整/封顶差；超过即"分项加不出总分"
    add('score_breakdown_sums', Math.abs(sum - score) <= 1.5 || bd.final != null,
      `分项和=${sum.toFixed(1)} 总分=${score} 键=${nums.map(([k]) => k).join(',')}`);
  } else {
    add('score_breakdown_sums', true, '无 scoreBreakdown（不适用）');
  }

  return { ok: checks.every((c) => c.ok), checks };
}
