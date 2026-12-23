/**
 * B5593 —— **择日报告（导出/打印）内容构建器**：完整、不截断、风格与命理/风水报告一致。
 *
 * 由来（用户反馈，2026-12-08）：
 * > 「优化各类报告，包括命理、风水、**择日**…导出 PDF/WORD 要完整，所有内容都要导出；
 * >   局部要优化，版面要优化，字体、风格等」
 *
 * 现场：择日面板此前**没有任何导出**；面板本身也只列前 15 / 前 10。
 * 本模块给出"完整版"章节（导出/打印共用）：
 *  ① 择日概况（事由/范围/坐向/命主四柱/流派/口径）
 *  ② 综合推荐：**全部** N 日（不是前 15）
 *  ③ 家属适配（有则列，含资料不全提示）
 *  ④ 古籍条文依据（义例/宜忌 ±3 调整的来处）
 *  ⑤ 各流派明细：每派**全部**候选日（不是前 10）
 *  ⑥ 冲突裁决（全部）
 *  ⑦ 口径与免责
 *
 * 设计：纯函数、零 DOM 依赖（node 可直接测）；HTML 用报告主题的 CSS 变量（`--r-rule` 等），
 * 与命理/风水导出同一套排版；表格 `page-break-inside: avoid` 由 `report_html` 的打印样式统一管。
 */
import type { ComprehensiveResult, DateCandidate } from '../engine/date_selection/types';

export interface ZeriReportMeta {
  /** 事由（中文，如「开业」「嫁娶」） */
  eventType: string;
  /** 坐山/朝向（二十四山名或度数文本） */
  sitting: string;
  facing: string;
  yearRange: [number, number];
  monthRange: [number, number];
  /** 命主四柱（有则写；导出不臆造） */
  ownerBazi?: {
    year: { stem: string; branch: string };
    month: { stem: string; branch: string };
    day: { stem: string; branch: string };
    hour: { stem: string; branch: string };
  };
  /** 参与评分的流派名（用于概况，不用于过滤） */
  methodNames?: string[];
  /** 喜用五行（可空） */
  favorableElements?: string[];
  generatedAt?: string;
  disclaimer?: string;
}

export interface ZeriReportSection {
  id: string;
  title: string;
  description?: string;
  bodyHtml: string;
}

const esc = (s: unknown): string =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const CELL = 'padding:4px 8px;border:1px solid var(--r-rule);vertical-align:top;';
const TH = `${CELL}background:rgba(0,0,0,0.04);font-weight:600;`;

/**
 * 表格。`numeric` 指定"数字/日期列"（0-based），这些单元格会套 `.num`
 * （`report_html` 的 `font-variant-numeric: tabular-nums`）—— 31 行日期/分数不再左右抖动。
 */
function table(headers: string[], rows: string[][], numeric: number[] = []): string {
  if (rows.length === 0) return '<p>（本次无数据）</p>';
  const num = new Set(numeric);
  const th = headers.map((h) => `<th style="${TH}">${esc(h)}</th>`).join('');
  const trs = rows
    .map((r) => `<tr>${r.map((c, i) => `<td style="${CELL}"${num.has(i) ? ' class="num"' : ''}>${c}</td>`).join('')}</tr>`)
    .join('');
  return `<table style="border-collapse:collapse;width:100%;margin:8px 0;font-size:9.5pt;">`
    + `<thead><tr>${th}</tr></thead><tbody>${trs}</tbody></table>`;
}

function kv(rows: Array<[string, unknown]>): string {
  const trs = rows
    .filter(([, v]) => v !== undefined && v !== null && String(v) !== '')
    .map(([k, v]) => `<tr><td style="${CELL}color:var(--r-accent);white-space:nowrap;">${esc(k)}</td>`
      + `<td style="${CELL}">${esc(v)}</td></tr>`)
    .join('');
  return trs ? `<table style="border-collapse:collapse;margin:8px 0;">${trs}</table>` : '';
}

/** 分值 → 文字（带参考分对比；都没有写「—」） */
function scoreText(c: DateCandidate): string {
  const base = Number.isFinite(Number(c.score)) ? String(Math.round(Number(c.score))) : '—';
  const adj = (c as { adjustedScore?: number }).adjustedScore;
  if (!Number.isFinite(Number(adj)) || Number(adj) === c.score) return base;
  const delta = Math.round(Number(adj) - Number(c.score));
  return `${base}（参考 ${Math.round(Number(adj))}，${delta > 0 ? '+' : ''}${delta}）`;
}

const listText = (arr: string[] | undefined): string => {
  const items = (arr ?? []).map((x) => String(x ?? '').trim()).filter(Boolean);
  return items.length ? items.map(esc).join('、') : '—';
};

/** 家属适配：每一日的成员级提示（含"资料不全"） */
function familyCell(c: DateCandidate): string {
  const fit = (c as { familyFit?: { members?: Array<{ label?: string; state?: string; note?: string }>; unresolved?: Array<{ label?: string; reason?: string }> } }).familyFit;
  if (!fit) return '—';
  const parts: string[] = [];
  for (const m of fit.members ?? []) {
    parts.push(`${m.label ?? '家人'}：${m.state ?? ''}${m.note ? `（${m.note}）` : ''}`);
  }
  for (const u of fit.unresolved ?? []) {
    parts.push(`${u.label ?? '家人'}：资料不全${u.reason ? `（${u.reason}）` : ''}`);
  }
  return parts.length ? parts.map(esc).join('<br>') : '—';
}

const baziText = (b: ZeriReportMeta['ownerBazi']): string =>
  b ? `${b.year.stem}${b.year.branch}／${b.month.stem}${b.month.branch}／${b.day.stem}${b.day.branch}／${b.hour.stem}${b.hour.branch}` : '';

/** 全部候选日（优先 `allCandidates`；旧缓存没有时退回 `candidates` 并注明） */
function allDays(result: ComprehensiveResult): { days: DateCandidate[]; truncated: boolean } {
  const all = result.allCandidates;
  if (Array.isArray(all) && all.length > 0) return { days: all, truncated: false };
  return { days: result.candidates ?? [], truncated: true };
}

/**
 * 构建择日报告章节（**完整版**：导出 PDF/WORD/HTML 与打印共用）。
 */
export function buildZeriSections(result: ComprehensiveResult | null, meta: ZeriReportMeta): ZeriReportSection[] {
  if (!result) return [];
  const { days, truncated } = allDays(result);
  const sections: ZeriReportSection[] = [];

  // ① 概况
  sections.push({
    id: 'zeri_overview',
    title: '择日概况',
    description: '事由、范围、坐向与命主信息',
    bodyHtml:
      kv([
        ['事由', meta.eventType],
        ['范围', `${meta.yearRange[0]} 年 ${meta.monthRange[0]} 月 — ${meta.yearRange[1]} 年 ${meta.monthRange[1]} 月`],
        ['坐向', [meta.sitting, meta.facing].filter(Boolean).join(' / ')],
        ['命主四柱', baziText(meta.ownerBazi)],
        ['喜用五行', (meta.favorableElements ?? []).join('、')],
        ['参与流派', (meta.methodNames ?? []).length ? `${meta.methodNames!.length} 派：${meta.methodNames!.join('、')}` : ''],
        ['评过天数', `${result.totalDays ?? days.length} 天（本报告全部列出）`],
        ['综合均分', Number.isFinite(Number(result.overallScore)) ? `${Math.round(Number(result.overallScore))} 分` : '—'],
      ])
      + '<p style="font-size:9.5pt;color:#8a7a5c;">口径：综合分为各派当日期评分的简单平均（0–100）；'
      + '「参考」分是《協紀辨方書》义例/宜忌的 ±3 限幅调整，<b>排序仍按原分</b>；'
      + '家属冲煞只提示、不计分。</p>',
  });

  // ② 综合推荐（全部）
  sections.push({
    id: 'zeri_ranking',
    title: `综合推荐（全部 ${days.length} 日）`,
    description: '按综合分降序，逐日列干支、吉忌与命中流派',
    bodyHtml:
      (truncated
        ? '<p style="color:#b45309;">注意：本次结果来自旧缓存（只有前 15 日），请重新排盘后导出完整版。</p>'
        : '')
      + table(
        ['#', '日期', '农历', '日柱', '时柱', '综合分', '命中流派（名）', '吉因', '忌因'],
        days.map((c, i) => [
          String(i + 1),
          esc(c.date),
          esc(c.lunarDate),
          `${esc(c.dayPillar?.stem ?? '')}${esc(c.dayPillar?.branch ?? '')}`,
          c.hourPillar ? `${esc(c.hourPillar.stem)}${esc(c.hourPillar.branch)}` : '—',
          scoreText(c),
          (c.methods ?? []).length ? `${(c.methods ?? []).length}：${listText(c.methods)}` : '—',
          listText(c.auspiciousFactors),
          listText(c.inauspiciousFactors),
        ]),
        [0, 1, 4, 5],
      ),
  });

  // ③ 家属适配
  if (days.some((c) => (c as { familyFit?: unknown }).familyFit)) {
    sections.push({
      id: 'zeri_family',
      title: '家属适配提示',
      description: '按成员列举冲煞/相合（只提示，不计分）',
      bodyHtml: table(
        ['日期', '日柱', '成员适配'],
        days
          .filter((c) => (c as { familyFit?: unknown }).familyFit)
          .map((c) => [esc(c.date), `${esc(c.dayPillar?.stem ?? '')}${esc(c.dayPillar?.branch ?? '')}`, familyCell(c)]),
        [0],
      ),
    });
  }

  // ④ 古籍条文依据
  const withClauses = days.filter((c) => (c.clauses ?? []).length > 0 || typeof (c as { adjustedScore?: number }).adjustedScore === 'number');
  if (withClauses.length > 0) {
    sections.push({
      id: 'zeri_classics',
      title: '古籍条文依据',
      description: '《協紀辨方書》义例/宜忌命中的条目与调整幅度',
      bodyHtml: table(
        ['日期', '原分', '参考分', '条文'],
        withClauses.map((c) => {
          const adj = (c as { adjustedScore?: number }).adjustedScore;
          const delta = Number.isFinite(Number(adj)) ? Math.round(Number(adj) - Number(c.score)) : 0;
          return [
            esc(c.date),
            String(Math.round(Number(c.score) || 0)),
            Number.isFinite(Number(adj)) ? `${Math.round(Number(adj))}（${delta > 0 ? '+' : ''}${delta}）` : '—',
            listText(c.clauses),
          ];
        }),
        [0, 1, 2],
      ),
    });
  }

  // ⑤ 各流派明细（每派全部候选日）
  for (const m of result.methodResults ?? []) {
    const full = Array.isArray(m.allCandidates) && m.allCandidates.length > 0 ? m.allCandidates : m.candidates;
    sections.push({
      id: `zeri_method_${m.methodId}`,
      title: `流派明细 · ${m.methodName}`,
      description: m.description,
      bodyHtml:
        `<p style="font-size:9.5pt;">流派总体评分：<b>${Number.isFinite(Number(m.overallScore)) ? Math.round(Number(m.overallScore)) : '—'}</b> 分`
        + `　评过 ${m.totalCandidates ?? full.length} 天（全部列出）</p>`
        + table(
          ['#', '日期', '分数', '吉因', '忌因'],
          full.map((c, i) => [String(i + 1), esc(c.date), scoreText(c), listText(c.auspiciousFactors), listText(c.inauspiciousFactors)]),
          [0, 1, 2],
        ),
    });
  }

  // ⑤b 逐日详批（全部日）：推荐时辰全量 / 综合分析 / 条文 / 家属提示
  sections.push({
    id: 'zeri_daily',
    title: `逐日详批（全部 ${days.length} 日）`,
    description: '每日推荐时辰（全量）、综合分析、古籍条文与家属提示',
    bodyHtml: days.map((c, i) => {
      const head = `<h3>${i + 1}. ${esc(c.date)}　${esc(c.dayPillar?.stem ?? '')}${esc(c.dayPillar?.branch ?? '')} 日`
        + `${c.hourPillar ? `　${esc(c.hourPillar.stem)}${esc(c.hourPillar.branch)} 时` : ''}　${scoreText(c)} 分</h3>`;
      const hours = (c.recommendedHours ?? []).map((h) => [
        esc(h.branch ?? ''), esc(h.hour ?? ''), esc(h.timeRange ?? ''),
        Number.isFinite(Number(h.score)) ? String(Math.round(Number(h.score))) : '—',
        esc(h.reason ?? ''),
      ]);
      const hourTable = hours.length
        ? `<h4>推荐时辰（${hours.length} 个，按分数）</h4>` + table(['地支', '时辰', '时段', '评分', '理由'], hours, [3])
        : '<p>（该日无时辰级推荐）</p>';
      const analysis = c.overallAnalysis ? `<p><b>综合分析：</b>${esc(c.overallAnalysis)}</p>` : '';
      const clauses = (c.clauses ?? []).length
        ? `<p><b>古籍条文：</b>${listText(c.clauses)}</p>` : '';
      const fam = familyCell(c);
      const famHtml = fam !== '—' ? `<p><b>家属提示：</b>${fam}</p>` : '';
      return `<div class="zeri-day">${head}${analysis}${hourTable}${clauses}${famHtml}</div>`;
    }).join(''),
  });

  // ⑥ 冲突裁决（全部）
  const conflicts = result.conflicts ?? [];
  if (conflicts.length > 0) {
    sections.push({
      id: 'zeri_conflicts',
      title: `流派冲突裁决（${conflicts.length} 日）`,
      description: '同日既有推荐（≥60）又有反对（<40）的日期',
      bodyHtml: table(
        ['日期', '各派评分', '说明'],
        conflicts.map((c) => [
          esc(c.date),
          esc((c.methods ?? []).map((m) => `${m.id}:${m.score}`).join('、')),
          esc(c.reason),
        ]),
      ),
    });
  }

  // ⑦ 口径与免责
  sections.push({
    id: 'zeri_disclaimer',
    title: '口径与免责',
    description: '分数含义、调整限幅与使用边界',
    bodyHtml:
      '<ul style="font-size:9.5pt;line-height:1.9;">'
      + '<li>综合分 = 各派当日评分平均（0–100），仅用于同批次内横向比较，不与其它事由/地区比较。</li>'
      + '<li>「参考」分 = 综合分 + 古籍义例/宜忌调整（限幅 ±3），<b>只影响参考展示</b>，不改排序。</li>'
      + '<li>家属冲煞为提示项：<b>不计分、不改结论</b>；资料不全者单独标「资料不全」。</li>'
      + '<li>择日为传统民俗参考，重大事项请结合现实条件与专业人士意见。</li>'
      + (meta.disclaimer ? `<li>${esc(meta.disclaimer)}</li>` : '')
      + '</ul>',
  });

  return sections;
}

/** 转换为 `report_html` 的入参（与命理/风水导出共用排版与三格式导出） */
export function buildZeriReportOptions(result: ComprehensiveResult | null, meta: ZeriReportMeta) {
  const sections = buildZeriSections(result, meta);
  const stamp = meta.generatedAt ?? new Date().toISOString().slice(0, 19).replace('T', ' ');
  return {
    title: `择日报告 · ${meta.eventType}`,
    subtitle: '协纪辨方 · 多流派综合择日',
    // 复用现有三类主题（subtitle 已覆盖封面类别文案；不新增 category 以免牵动注册表/导出面板分类）
    category: 'mingli' as const,
    meta: [
      { label: '事由', value: meta.eventType },
      { label: '范围', value: `${meta.yearRange[0]}年${meta.monthRange[0]}月–${meta.yearRange[1]}年${meta.monthRange[1]}月` },
      { label: '坐向', value: [meta.sitting, meta.facing].filter(Boolean).join(' / ') || '未填' },
      { label: '评过天数', value: `${result?.totalDays ?? (result?.candidates?.length ?? 0)} 天（全部列出）` },
    ],
    sections: sections.map((s) => ({ id: s.id, title: s.title, description: s.description, bodyHtml: s.bodyHtml })),
    theme: 'ink' as const,
    generatedAt: stamp,
    disclaimer: '本报告由星命溯源命盘分析系统生成：择日结论为传统民俗参考，不构成现实决策依据。',
  };
}
