/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * AI 反向审计 —— 七大体系全量数据序列化器
 *
 * 将 FullXMSYReport 中已排好的命盘数据逐体系序列化为 Markdown 段落，
 * 供审计提示词注入。全部函数空值安全（字段缺失用 `数据缺失` 占位，
 * 整个体系缺失时输出一行标记并跳过），不重新排盘、不重算验证，
 * 只做「已有字段 → 文本」的忠实转换。
 */

import type { FullXMSYReport, KnownHistoryEvent } from "../types.ts";

/** 条文默认截断条数（六亲域优先） */
export const DEFAULT_CLAUSE_CAP = 20;

const MISSING = "数据缺失";

/** 空值安全数值格式化 */
function num(v: unknown, digits = 2): string {
  if (typeof v !== "number" || !Number.isFinite(v)) return MISSING;
  return digits > 0 ? v.toFixed(digits) : String(Math.round(v));
}

// ============ 八字（子平） ============

export function serializeBaziFull(report: FullXMSYReport): string {
  const bazi = report.baziChart ?? report.astrometricData?.bazi;
  if (!bazi) return "【八字排盘】数据缺失";
  const lines: string[] = ["【八字排盘】"];
  const pillars: [string, any][] = [
    ["年柱", bazi.year],
    ["月柱", bazi.month],
    ["日柱", bazi.day],
    ["时柱", bazi.hour],
  ];
  for (const [label, p] of pillars) {
    if (!p) continue;
    const parts: string[] = [`${p.ganzhi ?? "—"}（${p.gan ?? ""}${p.zhi ?? ""}）`];
    if (p.nayin) parts.push(`纳音${p.nayin}`);
    if (p.tenDeityGan) parts.push(`十神${p.tenDeityGan}`);
    if (p.twelveChangsheng) parts.push(`长生${p.twelveChangsheng}`);
    if (p.shensha?.length) parts.push(`神煞[${p.shensha.join("、")}]`);
    lines.push(
      `· ${label}：${parts.join("，")}；藏干十神：${p.tenDeityZhiHidden?.join("、") || "—"}`,
    );
  }
  lines.push(
    `· 大运顺逆：${bazi.luckDirection ?? MISSING}；起运岁数：${bazi.luckStartAge ?? MISSING}`,
  );
  if (bazi.kongwang) {
    const k = bazi.kongwang as any;
    lines.push(`· 空亡：${k.positions ? JSON.stringify(k.positions) : MISSING}`);
  }
  if (bazi.taigong) {
    const t = bazi.taigong as any;
    const tail = [
      t.taiYuan ? `胎元${t.taiYuan}` : "",
      t.mingGong ? `命宫${t.mingGong}` : "",
      t.shenGong ? `身宫${t.shenGong}` : "",
    ]
      .filter(Boolean)
      .join("，");
    if (tail) lines.push(`· ${tail}`);
  }
  if (bazi.majorLucks?.length) {
    lines.push(
      `· 大运：${bazi.majorLucks
        .map((m: any) => `${m.age}岁起(${m.startYear})${m.ganzhi}`)
        .join(" → ")}`,
    );
  }

  const s = report.baziScoring;
  if (s) {
    lines.push(
      `【八字旺衰格局】日主${s.wangshuaiLevel}（旺衰分${num(s.wangshuaiScore, 0)}）、格局${s.geJuName}（${num(s.geJuScore, 0)}分）、喜用神[${s.xiElements?.join("、") || "中和"}]、忌神[${s.jiElements?.join("、") || "无"}]、总评分${num(s.score, 0)}`,
    );
    lines.push(
      `· 五维：月令${num(s.yuelingScore, 0)}/根气${num(s.genqiScore, 0)}/透干帮扶${num(s.touganbangfuScore, 0)}/合冲刑害${num(s.hechongxinghaiScore, 0)}/调候${num(s.tiaohouScore, 0)}`,
    );
    if (s.shenshaInteractions?.length) {
      lines.push(`· 神煞交互：${s.shenshaInteractions.slice(0, 10).join("；")}`);
    }
  }

  // 流年逐年精简（仅审计对照用，最多 12 年）
  // 真实形状：AnnualReadingResult[] = { dayunGanzhi, dayunAge, annualReadings: {year, ganzhi, tenGod, score, reading}[] }
  const annualSegments = (report.baziAnnualReadings ?? []).flatMap((seg: any) =>
    (seg.annualReadings ?? []).map((r: any) => ({
      year: r.year,
      ganzhi: r.ganzhi || "",
      tenGod: r.tenGod || "",
      score: r.score,
      dayun: `${seg.dayunGanzhi || "?"}${seg.dayunAge !== undefined ? `${seg.dayunAge}岁起` : ""}`,
    })),
  );
  if (annualSegments.length) {
    const yrs = annualSegments.slice(0, 12).map((r) =>
      [`${r.year}年`, r.ganzhi, r.tenGod, r.score !== undefined ? `${num(r.score, 0)}分` : "", r.dayun ? `（${r.dayun}）` : ""]
        .filter(Boolean)
        .join(" "),
    );
    lines.push(`【八字流年精读】${yrs.join("；")}`);
  }

  return lines.join("\n");
}

// ============ 紫微斗数 ============

export function serializeZiweiFull(report: FullXMSYReport): string {
  const z = report.ziweiChart;
  if (!z?.palaces) return "【紫微命盘】数据缺失";
  const lines: string[] = ["【紫微命盘】"];
  lines.push(
    `· 命宫在${z.palaces[z.mingGong]?.dizhi ?? "—"}（干支${z.mingGanzhi || "—"}、纳音${z.nayin || "—"}、五行局${z.wuxingJu ?? "—"}局）；命主${z.mingzhuStar || "—"}、身主${z.shenzhuStar || "—"}、身宫在${z.palaces[z.shenGong]?.dizhi ?? "—"}`,
  );
  lines.push(
    `· 四化：化禄${z.sihua?.lu || "—"}、化权${z.sihua?.quan || "—"}、化科${z.sihua?.ke || "—"}、化忌${z.sihua?.ji || "—"}`,
  );
  for (const p of z.palaces) {
    const stars = [
      p.mainStars?.join("、"),
      p.auxStars?.length ? `辅[${p.auxStars.join("、")}]` : "",
      p.shaStars?.length ? `煞[${p.shaStars.join("、")}]` : "",
      p.miscStars?.length ? `杂[${p.miscStars.slice(0, 6).join("、")}]` : "",
    ]
      .filter(Boolean)
      .join("，");
    const sihua = p.sihua?.length ? `〔${p.sihua.join("/")}〕` : "";
    lines.push(
      `· ${p.name}（${p.dizhi}）：${p.mainStars?.length ? p.mainStars.join("、") : "空宫"}${sihua} 亮度${p.brightness || "—"}${stars ? `｜${stars}` : ""}`,
    );
  }
  if (z.daxian?.length) {
    lines.push(
      `· 大限：${z.daxian
        .map((d: any) => `${d.startAge}-${d.endAge}岁${z.palaces[d.palace]?.name || "?"}宫`)
        .join(" → ")}`,
    );
  }

  // 格局 / 夹照 / 自化
  if (report.ziweiPatterns?.length) {
    lines.push(
      `· 格局：${report.ziweiPatterns
        .slice(0, 8)
        .map((p: any) => `${p.name || p.ruleName}${p.confidence ? `(${Math.round(p.confidence * 100)}%)` : ""}`)
        .join("、")}`,
    );
  }
  if (report.ziweiJiazhao?.length) {
    lines.push(
      `· 夹照：${report.ziweiJiazhao
        .slice(0, 6)
        .map((j: any) => `${j.palace || j.name || ""}${j.stars?.join("、") || j.star || ""}`)
        .join("；")}`,
    );
  }
  if (report.ziweiZihua?.length) {
    lines.push(
      `· 自化：${report.ziweiZihua
        .slice(0, 6)
        .map((h: any) => `${h.palace || h.name || ""}${h.star || ""}${h.type || h.huaType || ""}`)
        .join("；")}`,
    );
  }
  // 本命飞星（四化流转简表）
  if (report.ziweiFlyingStar) {
    const f = report.ziweiFlyingStar as any;
    const layers = f.layers ?? f;
    if (Array.isArray(layers)) {
      lines.push(
        `· 飞星四化：${layers
          .slice(0, 5)
          .map((l: any) => `${l.palaceName || l.palace || ""}${l.star || ""}${l.hua || ""}`)
          .join("；")}`,
      );
    } else {
      lines.push(`· 飞星四化：${JSON.stringify(layers)?.slice(0, 200) || MISSING}`);
    }
  }
  // 流运（当年流年/流月/流日/流时四层）
  // 真实形状：TransitResult = { liunian/liuyue/liuri/liushi: TransitLayer; summary }
  const transit = report.ziweiTransit as any;
  if (transit) {
    const layers = [
      { key: "liunian", label: "流年" },
      { key: "liuyue", label: "流月" },
      { key: "liuri", label: "流日" },
      { key: "liushi", label: "流时" },
    ];
    const layerText = layers
      .map(({ key, label }) => {
        const l = transit[key];
        return l ? `${label}命宫${l.palaceName || "?"}（${l.dizhi || "—"}，起飞${l.sourceGan || "—"}）` : "";
      })
      .filter(Boolean)
      .join("；");
    if (layerText) lines.push(`· 流运：${layerText}`);
    if (transit.summary) lines.push(`· 流运综合：${transit.summary}`);
  }

  return lines.join("\n");
}

// ============ 七政四余（果老星宗） ============

export function serializeQizhengFull(report: FullXMSYReport): string {
  const ast = report.astrometricData;
  if (!ast?.stars) return "【七政四余】数据缺失";
  const lines: string[] = ["【七政四余（果老星宗）】"];
  lines.push(
    `· 命宫${ast.mingGongName || "—"}（命度${ast.mingDuName || "—"}，命度主${ast.mingDuRuler || "—"}，命宫主${ast.mingGongRuler || "—"}）；身宫${ast.shenGongName || "—"}（身度${ast.shenDuName || "—"}，身度主${ast.shenDuRuler || "—"}，身宫主${ast.shenGongRuler || "—"}）`,
  );
  const starRows = Object.values(ast.stars).map((s: any) => {
    return `· ${s.name}：黄经${num(s.longitude)}°、${s.palaceName || "?"}宫（${s.derivedHouse || s.lifePalaceName || "?"}）、宿度${s.mansionName || "?"}${num(s.mansionDegreeIn宿 ?? s.mansionDegree, 0)}度、亮度${s.brightness || "—"}${s.isRetrograde ? "、逆行" : ""}`;
  });
  lines.push(...starRows);
  const enn = ast.ennYongChouNan ?? report.ennYongChouNan;
  if (enn) {
    lines.push(
      `· 恩用仇难：体${enn.tiStar || "?"}(${enn.tiElement || "?"})；恩[${enn.enStars?.join("、") || "—"}]、用[${enn.yongStars?.join("、") || "—"}]、仇[${enn.chouStars?.join("、") || "—"}]、难[${enn.nanStars?.join("、") || "—"}]`,
    );
  }
  if (ast.seasonalStrength && Object.keys(ast.seasonalStrength).length) {
    const ss = Object.entries(ast.seasonalStrength)
      .map(([k, v]) => `${k}${v}`)
      .slice(0, 12)
      .join("、");
    lines.push(`· 星曜时令旺衰：${ss}`);
  }
  const powers = ast.starPowers ?? report.starPowers;
  if (powers && Object.keys(powers).length) {
    lines.push(
      `· 星曜力量：${Object.values(powers)
        .slice(0, 11)
        .map((p: any) => `${p.starName}${num(p.totalPower, 0)}`)
        .join("、")}`,
    );
  }
  const patterns = ast.guolaoPatterns ?? report.guolaoPatterns;
  if (patterns?.length) {
    lines.push(
      `· 果老格局：${patterns
        .slice(0, 8)
        .map((g: any) => `${g.pattern?.name || g.name || "?"}(${g.pattern?.category || g.category || "?"}${g.confidence ? ` ${Math.round(g.confidence * 100)}%` : ""})`)
        .join("、")}`,
    );
  }
  const conj = ast.conjunctions ?? report.conjunctions;
  if (conj?.length) {
    lines.push(
      `· 交会（前${Math.min(conj.length, 10)}条）：${conj
        .slice(0, 10)
        .map((c: any) => `${c.star1}${c.type}${c.star2}(${num(c.angle)}°${c.effect ? ` ${c.effect === "auspicious" ? "吉" : c.effect === "inauspicious" ? "凶" : "平"}` : ""})`)
        .join("；")}`,
    );
  }
  if (ast.aspects69?.length) {
    lines.push(
      `· 六十九交角（前${Math.min(ast.aspects69.length, 10)}条）：${ast.aspects69
        .slice(0, 10)
        .map((a: any) => `${a.starA}${a.aspectType}${a.starB}(${num(a.angle)}°)`)
        .join("；")}`,
    );
  }
  return lines.join("\n");
}

// ============ 铁板神数 ============

export function serializeTiebanFull(report: FullXMSYReport): string {
  const t = report.tiebanResult;
  if (!t) return "【铁板神数】数据缺失";
  const lines: string[] = ["【铁板神数】"];
  lines.push(
    `· 太玄总数：${t.taixuanTotal ?? MISSING}；先天卦${t.xiantianGua || "—"}→后天卦${t.houtianGua || "—"}（变爻${t.bianYao ?? "—"}，${t.xiantianMethod === "standard" ? "标准法" : "备用法"}）；考刻${(t.kaoKe as any)?.keNumber ?? MISSING}`,
  );
  if (t.clauses?.length) {
    const kins = t.clauses.filter((c: any) => c.domain && /父母|兄弟|夫妻|子女|妻财|官禄/.test(c.domain));
    const rest = t.clauses.filter((c: any) => !kins.includes(c));
    const picked = [...kins, ...rest].slice(0, DEFAULT_CLAUSE_CAP);
    lines.push(
      `· 条文（前${picked.length}条，六亲优先）：${picked
        .map((c: any) => `[${c.id}条${c.domain ? `·${c.domain}` : ""}] ${c.clause}`)
        .join("；")}`,
    );
  } else {
    lines.push("· 条文：无");
  }
  if (t.yearlyClauses?.length) {
    lines.push(
      `· 流年条文：${t.yearlyClauses
        .slice(0, 8)
        .map((y: any) => `${y.year || y.age || "?"}年[${y.clauseId ?? y.id ?? "?"}条]${y.clause || y.verdict || ""}`)
        .join("；")}`,
    );
  }
  return lines.join("\n");
}

// ============ 邵子神数 ============

export function serializeShaoziFull(report: FullXMSYReport): string {
  const s = report.shaoziResult;
  if (!s) return "【邵子神数】数据缺失";
  const lines: string[] = ["【邵子神数】"];
  const gua = s.xiantianMingGua as any;
  lines.push(
    `· FactSum（总数）：${s.factSum ?? MISSING}；刻分基数：${s.minuteBase ?? MISSING}；邵子基数：${s.shaoziBase ?? MISSING}；元会运世：${s.yuanHuiYunShi?.yuan ?? "—"}/${s.yuanHuiYunShi?.hui ?? "—"}/${s.yuanHuiYunShi?.yun ?? "—"}/${s.yuanHuiYunShi?.shi ?? "—"}`,
  );
  if (gua) {
    lines.push(
      `· 先天命卦：${gua.upper || gua.upperGua || "—"}${gua.lower || gua.lowerGua || "—"}${s.houtianMingGua ? `；后天命卦${(s.houtianMingGua as any).upper || "—"}${(s.houtianMingGua as any).lower || "—"}` : ""}`,
    );
  }
  if (s.clauses?.length) {
    const kins = s.clauses.filter((c: any) => c.category && /父母|兄弟|夫妻|子女|妻财|官禄/.test(c.category));
    const rest = s.clauses.filter((c: any) => !kins.includes(c));
    const picked = [...kins, ...rest].slice(0, DEFAULT_CLAUSE_CAP);
    lines.push(
      `· 条文（前${picked.length}条，六亲优先）：${picked
        .map((c: any) => `[${c.id}条${c.category ? `·${c.category}` : ""}] ${c.clause}`)
        .join("；")}`,
    );
  } else {
    lines.push("· 条文：无");
  }
  if (s.yearlyClauses?.length) {
    lines.push(
      `· 流年条文：${s.yearlyClauses
        .slice(0, 8)
        .map((y: any) => `${y.year || y.age || "?"}年[${y.clauseId ?? y.id ?? "?"}条]${y.clause || y.verdict || ""}`)
        .join("；")}`,
    );
  }
  return lines.join("\n");
}

// ============ 皇极经世 ============

export function serializeHuangjiFull(report: FullXMSYReport): string {
  const h = report.huangjiResult;
  if (!h) return "【皇极经世】数据缺失";
  const lines: string[] = ["【皇极经世】"];
  lines.push(
    `· 本命卦${h.natalGua || "—"}（上${h.upperTrigram || "—"}下${h.lowerTrigram || "—"}，卦序${h.guaSequence ?? "—"}）；值年卦${h.annualGua || "—"}（变爻${h.bianYao ?? "—"}，卦气分${num(h.guaEnergy, 0)}）；方位${h.direction || "—"}；最终分值${num(h.finalScore, 0)}`,
  );
  if (h.yearlyScores?.length) {
    lines.push(
      `· 逐年分值（前${Math.min(h.yearlyScores.length, 12)}年）：${h.yearlyScores
        .slice(0, 12)
        .map((y: any) => `${y.year ?? "?"}年${num(y.score ?? y.guaEnergy, 0)}分`)
        .join("、")}`,
    );
  }
  if (h.cosmicCycle) {
    const c = h.cosmicCycle as any;
    lines.push(`· 元会运世位：${c.yuan ?? "—"}会${c.hui ?? "—"}运${c.yun ?? "—"}世${c.shi ?? "—"}`);
  }
  return lines.join("\n");
}

// ============ 大定神数 ============

export function serializeDadingFull(report: FullXMSYReport): string {
  const d = report.dadingResult;
  if (!d) {
    return report.dadingError ? `【大定神数】引擎失败：${report.dadingError}` : "【大定神数】数据缺失";
  }
  const lines: string[] = ["【大定神数】"];
  const p = d.pillars as any;
  lines.push(
    `· 四柱：${p?.year || "—"} ${p?.month || "—"} ${p?.day || "—"} ${p?.hour || "—"}（${d.gender ?? "—"}）`,
  );
  const core = d.core as any;
  if (core) {
    lines.push(
      `· 本命数：${core.total ?? MISSING}（${core.baseName || "—"}${core.base ?? ""}；四位数${core.digits?.join("、") || "—"}）；卦位：${core.guas?.map((g: any) => `${g.seat || "?"}宫${g.gua || "?"}`).join("、") || "—"}；空缺：${core.lacks?.length ? core.lacks.map((l: any) => `${l.name || l.seat || "?"}：${l.desc || l.reason || ""}`).join("、") : "无"}`,
    );
  }
  if (d.duanjue?.length) {
    lines.push(
      `· 格局断诀（前${Math.min(d.duanjue.length, 6)}条）：${d.duanjue
        .slice(0, 6)
        .map((j: any) => `${j.name || "?"}：${j.text || ""}`)
        .join("；")}`,
    );
  }
  const nine = d.nine as any;
  if (nine?.domains?.length) {
    lines.push(
      `· 九域（前${Math.min(nine.domains.length, 6)}域）：${nine.domains
        .slice(0, 6)
        .map((n: any) => `${n.name || n.domain || "?"}：${n.lines?.join("；") || n.verdict || n.summary || ""}`)
        .join("；")}`,
    );
  }
  const yj = d.yongji as any;
  if (yj) {
    lines.push(`· 用神[${yj.yong?.join("、") || yj.using?.join("、") || "—"}]、忌神[${yj.ji?.join("、") || yj.avoid?.join("、") || "—"}]`);
  }
  if (d.luck?.length) {
    lines.push(
      `· 大运四段：${d.luck
        .map((l: any) => `${l.range?.[0] ?? l.age ?? l.startAge ?? "?"}-${l.range?.[1] ?? "?"}岁：${l.verdict || l.level || l.detail || ""}`)
        .join("；")}`,
    );
  }
  if (d.flow?.length) {
    const keys = d.flow!.slice(0, 5);
    lines.push(
      `· 流年抽样（前5）：${keys
        .map((y: any) => `${y.year || y.age || "?"}年${y.gz || ""}${y.qi || ""}${y.yjYear ? `·${y.yjYear}` : ""}`)
        .join("；")}`,
    );
  }
  const ht = d.huntian as any;
  if (ht) {
    lines.push(`· 混天图：身卦${ht.gongGua || "—"}(${ht.gongWx || "—"})；${ht.note || ""}`);
  }
  const k = d.kinship as any;
  if (k?.readings?.length) {
    lines.push(
      `· 六亲：${k.readings
        .map((r: any) => `${r.label || r.relation || "?"}(${r.lines?.join("；") || r.summary || ""})`)
        .join("；")}`,
    );
  }
  return lines.join("\n");
}

// ============ 跨系统交叉验证 ============

export function serializeCrossResults(report: FullXMSYReport): string {
  const lines: string[] = ["【跨系统交叉验证】"];
  const cs = report.crossSystemReport;
  if (cs) {
    lines.push(
      `· 整体一致性：${cs.overallAgreement !== undefined ? `${Math.round(cs.overallAgreement * 100)}%` : MISSING}；最强领域：${cs.strongestDomain || "—"}；最弱领域：${cs.weakestDomain || "—"}`,
    );
    lines.push(`· 总述：${cs.summary || "—"}`);
    // agreement 枚举值 → 中文语义（strong=高 / moderate=中 / weak=低 / conflict=冲突）
    const AGREE_CN: Record<string, string> = { strong: "高", moderate: "中", weak: "低", conflict: "冲突" };
    for (const d of cs.domains ?? []) {
      const conflicts = d.conflicts?.length ? `⚠冲突[${d.conflicts.slice(0, 5).join("；")}]` : "";
      lines.push(
        `· ${d.domain}：一致性${AGREE_CN[d.agreement] || d.agreement || "—"}、置信度${num((d.confidence ?? 0) * 100, 0)}%、五系统共识：${d.consensus || "—"}${conflicts}`,
      );
    }
    const tb = cs.tiebanBaziCrossRef;
    if (tb) {
      lines.push(
        `· 铁板×八字六亲互验：吻合${tb.agreements?.length ?? 0}项、冲突${tb.conflicts?.length ?? 0}项${tb.conflicts?.length ? `（${tb.conflicts.slice(0, 5).join("；")}）` : ""}；结论：${tb.summary || "—"}`,
      );
    }
    const sb = cs.shaoziBaziCrossRef;
    if (sb) {
      lines.push(
        `· 邵子×八字六亲互验：吻合${sb.agreements?.length ?? 0}项、冲突${sb.conflicts?.length ?? 0}项${sb.conflicts?.length ? `（${sb.conflicts.slice(0, 5).join("；")}）` : ""}；结论：${sb.summary || "—"}`,
      );
    }
    const ts = cs.tiebanShaoziJiaze as any;
    if (ts) {
      lines.push(
        `· 铁板×邵子加则法：${ts.summary || ts.conclusion || ts.note || "—"}`,
      );
    }
  } else {
    lines.push("· crossSystemReport：数据缺失");
  }

  const ja = report.jointAnalysisResults;
  if (ja && Object.keys(ja).length) {
    lines.push("· 联合分析（逐域）：");
    for (const [domain, r] of Object.entries(ja)) {
      const arb = r.conflictArbitration;
      const arbText = arb?.hasConflict
        ? `⚠仲裁:${arb.resolution || "—"}（${arb.highScorers?.join("/") || ""}高分 vs ${arb.lowScorers?.join("/") || ""}低分）`
        : "无冲突";
      lines.push(
        `  - ${domain}：融合分${num(r.fusedScore, 0)}、置信度${num((r.confidence ?? 0) * 100, 0)}%、共识：${r.consensus || "—"}；${arbText}`,
      );
    }
  }

  if (report.conflictAuditLogs?.length) {
    lines.push(
      `· 冲突制化日志（前${Math.min(report.conflictAuditLogs.length, 6)}条）：${report.conflictAuditLogs
        .slice(0, 6)
        .map((c: any) => `${c.patternId || c.aspect || "?"}(${c.systemA || "A"} vs ${c.systemB || "B"}):${c.resolutionType || "?"}—${c.resolutionMessage || c.evidenceA || ""}`)
        .join("；")}`,
    );
  }
  return lines.join("\n");
}

// ============ 事件与流年（审计对照） ============

export function serializeEventsForAudit(report: FullXMSYReport, knownEvents?: KnownHistoryEvent[]): string {
  const lines: string[] = ["【流年与事件对照】"];
  let hasData = false;
  if (report.timeline?.length) {
    hasData = true;
    lines.push(
      `· 限运时间轴：${report.timeline
        .slice(0, 10)
        .map((t: any) => `${t.startAge}-${t.endAge}岁 ${t.palaceName || "?"}宫/${t.mansionName || "?"}宿${t.description ? `（${t.description.slice(0, 40)}）` : ""}`)
        .join("；")}`,
    );
  }
  if (report.annualEvidence?.length) {
    hasData = true;
    lines.push(
      `· 流年证据（前${Math.min(report.annualEvidence.length, 10)}年）：${report.annualEvidence
        .slice(0, 10)
        .map((a: any) => `${a.year}年${a.eventType || ""}方向${a.finalDirection || "—"}支撑${num(a.supportScore, 0)}风险${num(a.riskScore, 0)}`)
        .join("；")}`,
    );
  }
  if (report.eventInference?.length) {
    hasData = true;
    lines.push(
      `· 事件推断（前${Math.min(report.eventInference.length, 6)}）：${report.eventInference
        .slice(0, 6)
        .map((e: any) => `${e.year}年${e.title || e.eventType || ""}力量${num((e.probability ?? 0) * 100, 0)}%`)
        .join("；")}`,
    );
  }
  if (Array.isArray(knownEvents) && knownEvents.length) {
    hasData = true;
    lines.push(
      `· 用户已知事件：${knownEvents
        .map((e: any) => `${e.year}年${e.month ? `${e.month}月` : ""}${e.description || e.eventType || ""}(重要度${e.importance ?? "?"}${e.type ? `，${e.type}` : ""}${e.attributes?.relation ? `，${e.attributes.relation}` : ""}${e.attributes?.zodiac ? `属${e.attributes.zodiac}` : ""})`)
        .join("；")}`,
    );
  }
  if (!hasData) lines.push("· 暂无流年/事件数据");
  return lines.join("\n");
}

// ============ 风水（阳宅，C2 fengshui-audit） ============

/** 长文本截断（R-C2：超大户型描述限制，控制审计快照 token 体积） */
function clip(s: string, max = 2000): string {
  if (s.length <= max) return s;
  return `${s.slice(0, max)}…（已截断，共${s.length}字符）`;
}

/**
 * 阳宅风水序列化器：坐向/立向度/宅况/形家特征/各学派得分与吉凶/条文证据/古籍引用。
 * 只取关键字段（R-C2），描述文本截断 2KB，不重新计算。
 */
export function serializeFengshuiFull(report: FullXMSYReport): string {
  const fsr = report.fengshuiResult;
  if (!fsr) return "【风水盘】数据缺失";
  const yang = fsr.yangReport;
  if (!yang) {
    const notes: string[] = ["【风水盘】"];
    if (fsr.yinPending) notes.push("· 阴宅分析：待 DEM 数据异步加载（pending）");
    if (fsr.yinError) notes.push(`· 阴宅错误：${clip(fsr.yinError, 300)}`);
    if (fsr.yangError) notes.push(`· 阳宅错误：${clip(fsr.yangError, 300)}`);
    if (notes.length === 1) notes.push("· 暂无可用风水数据");
    return notes.join("\n");
  }
  const input = yang.input as any;
  const lines: string[] = ["【风水盘】"];
  const sitting = input?.sitting ?? MISSING;
  const facing = input?.facing ?? MISSING;
  const deg = typeof input?.sittingDegree === "number" ? `${input.sittingDegree}°` : "—";
  lines.push(`· 坐向：坐${sitting}（${deg}）朝${facing}`);
  const parts: string[] = [];
  if (input?.floor !== undefined) parts.push(`楼层${input.floor}`);
  if (input?.floorCount !== undefined) parts.push(`总层${input.floorCount}`);
  if (input?.moveInYear) parts.push(`入宅${input.moveInYear}年`);
  if (input?.ownerBirthYear) parts.push(`宅主生年${input.ownerBirthYear}`);
  if (parts.length) lines.push(`· 宅况：${parts.join("，")}`);
  if (Array.isArray(input?.environFeatures) && input.environFeatures.length) {
    lines.push(`· 形家外环境特征：${input.environFeatures.join("、")}`);
  }
  if (input?.buildingDescription) lines.push(`· 建筑描述：${clip(input.buildingDescription)}`);
  if (input?.surroundingDescription) lines.push(`· 环境描述：${clip(input.surroundingDescription)}`);

  if (typeof yang.overallScore === "number") {
    lines.push(
      `· 综合评分：${num(yang.overallScore, 1)}/100${yang.passageScoreAdjustment ? `（条文规则净调${num(yang.passageScoreAdjustment, 1)}）` : ""}`,
    );
  }
  if (yang.results?.length) {
    lines.push("· 各学派评估：");
    for (const r of yang.results) {
      const bits = [`${r.schoolName}：${num(r.score, 1)}分`];
      if (r.auspicious?.length) bits.push(`吉[${r.auspicious.slice(0, 4).join("、")}]`);
      if (r.inauspicious?.length) bits.push(`凶[${r.inauspicious.slice(0, 4).join("、")}]`);
      if (r.recommendations?.length) bits.push(`建议[${r.recommendations.slice(0, 2).join("；")}]`);
      lines.push(`  - ${bits.join("；")}`);
    }
  }
  if (yang.passageEvidence?.length) {
    lines.push(
      `· 条文证据（${yang.passageEvidence.length} 条）：${yang.passageEvidence
        .slice(0, 6)
        .map((p: any) => `${p.passageId ?? p.ruleId ?? "?"}「${p.source ?? ""}」${typeof p.scoreDelta === "number" ? `${num(p.scoreDelta, 1)}分` : ""}（${p.dimension ?? ""}）`)
        .join("；")}`,
    );
  }
  if (yang.ancientReferences?.length) {
    lines.push(
      `· 古籍引用：${yang.ancientReferences.slice(0, 5).join("、")}${yang.ancientReferences.length > 5 ? `…共${yang.ancientReferences.length}条` : ""}`,
    );
  }
  lines.push(`· 数据来源：${yang.sourceVerification ?? "systematic_extrapolation"}｜耗时${num(fsr.timing, 0)}ms`);
  return lines.join("\n");
}
