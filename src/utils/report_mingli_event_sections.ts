/**
 * 命理报告重段独立模块（B3006 性能七）：事件应期（events）与跨系统交叉验证
 * （crossValidation）两个 builder 的实现体。
 *
 * 背景：report_section_content.ts 被阳宅/导出/汇总等多面板静态引；其顶层静态引
 * report_event_aggregator（collectReportEventWindows → 四系引擎全家）与
 * cross_system_integration（buildFullCrossValidation → tieban/shaozi 引擎+条文桶）
 * 会把 ~5.9MB 引擎链绑进所有消费面板首开闭包（FengshuiYangPanel 15164KB 主因之一）。
 *
 * 拆法：两个重段实现迁入本文件（仅导出/汇总场景动态加载）；原文件段注册表改
 * 惰性代理（warmupReportEventSections 预热 + 未就绪降级提示），语义保持：
 *  - 已预热：与原实现逐字节一致；
 *  - 未预热：返回 missing 提示并自动触发预热（下一次导出即就绪，不丢数据——
 *    报告导出均由用户点击触发，面板打开时已预热）。
 * 原文一字不改红线：段体 HTML 产出逻辑逐行平移，不增删改任何叙述文本。
 */
import { joinWithNote } from './trunc_note';
import { escapeHtml } from './escape_html';
import { takeWithNote } from './trunc_note';   // B4573：截断必须可见
import { collectReportEventWindows } from '../engine/cross_system/report_event_aggregator';
import { fuseEvents, EVENT_TYPE_LABELS } from '../engine/cross_system/event_fusion';
import { buildFullCrossValidation } from '../engine/cross_system_integration';
import { svgCrossMatrix } from './report_charts';

// ── 小工具副本（纯 HTML 工具，与 report_section_content 同实现，避免回引重模块） ──

const esc = escapeHtml;

function para(text: string): string {
  return `<p>${esc(text)}</p>`;
}

function missing(what: string): string {
  return `<p style="color:#8a7a5c;">（${esc(what)}数据未生成：请先在对应面板完成分析后再导出。）</p>`;
}

function kvTable(rows: Array<[string, string | number | undefined | null]>): string {
  const tr = rows
    .filter(([, v]) => v !== undefined && v !== null && String(v) !== '')
    .map(([k, v]) => `<tr><td style="padding:4px 10px;border:1px solid var(--r-rule);color:var(--r-accent);white-space:nowrap;">${esc(k)}</td><td style="padding:4px 10px;border:1px solid var(--r-rule);">${esc(String(v))}</td></tr>`)
    .join('');
  return tr ? `<table style="border-collapse:collapse;margin:8px 0;">${tr}</table>` : '';
}

function dataTable(headers: string[], rows: Array<Array<string | number>>): string {
  if (rows.length === 0) return '';
  const th = headers.map((h) => `<th style="padding:4px 8px;border:1px solid var(--r-rule);background:rgba(0,0,0,0.04);">${esc(h)}</th>`).join('');
  const trs = rows
    .map((r) => `<tr>${r.map((c) => `<td style="padding:4px 8px;border:1px solid var(--r-rule);">${esc(String(c))}</td>`).join('')}</tr>`)
    .join('');
  return `<table style="border-collapse:collapse;width:100%;margin:8px 0;font-size:9.5pt;">
<thead><tr>${th}</tr></thead><tbody>${trs}</tbody></table>`;
}

function ul(items: string[]): string {
  if (items.length === 0) return '';
  return `<ul>${items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>`;
}

function pick(obj: unknown, ...path: Array<string | number>): unknown {
  let cur: unknown = obj;
  for (const key of path) {
    if (cur === null || cur === undefined || typeof cur !== 'object') return undefined;
    cur = (cur as Record<string | number, unknown>)[key];
  }
  return cur;
}

function pickArr(obj: unknown, ...path: Array<string | number>): unknown[] {
  const v = pick(obj, ...path);
  return Array.isArray(v) ? v : [];
}

function pickStr(obj: unknown, ...path: Array<string | number>): string {
  const v = pick(obj, ...path);
  return v === undefined || v === null ? '' : String(v);
}

/** A 线力量模型机制链表：关键优先，展示「为什么」三层归因（developer_note 性质叙述） */
function mechTable(r: any): string {
  const evs: any[] = Array.isArray(r?.eventInference) ? r.eventInference : [];
  if (evs.length === 0) return '';
  const sorted = [...evs].sort((a, b) => {
    const ta: number = a.tier === 'key' ? 1 : 0;
    const tb: number = b.tier === 'key' ? 1 : 0;
    if (ta !== tb) return tb - ta;
    return (b.strength ?? b.probability) - (a.strength ?? a.probability);
  });
  /** B4573：事件只列前 20，截断必须写出总数（真实盘 200+ 条）——与 report_section_content 同口径 */
  const __ev = takeWithNote(sorted, 20);
  const top = __ev.list;
  const rows = top.map((e) => [
    `${e.year}（${e.age ?? ''}岁）`,
    e.tier === 'key' ? '关键' : '引动',
    `${Math.round((e.strength ?? e.probability) * 100)}%`,
    // dataTable 内部已 esc，此处不预转义（避免双重转义）
    e.mechanism?.verdict ?? String(e.explanation ?? '').slice(0, 160),
  ]);
  return para(`力量模型机制链（八字事件·关键/引动·前 20 条）${__ev.note}`)
    + dataTable(['年份', '档位', '力量', '三层归因（格局→大运→流年）'], rows);
}

// ── 段实现体（逐行平移自 report_section_content.ts，原文不改） ──

/** 事件应期与多系印证（P1：ml_events 节） */
export function buildEventsBody(r: any): string {
  if (!r) return missing('事件应期');
  const entries = collectReportEventWindows(r);
  const all = entries.flatMap((e) => e.events);
  if (all.length === 0) {
    // 无五体系融合数据时，仍可单独呈现 A 线力量模型机制链
    const mech = mechTable(r);
    if (mech) return mech + para('口径：力量模型为格局→大运→流年三层合成，判档为关键/引动两档（经验建模，非古籍原文）。');
    return para('当前报告无可聚合事件数据（需紫微/铁板/邵子/皇极/大定至少一系）。');
  }
  const fused = fuseEvents(all);
  // 排序：关键档优先，再按融合概率降序（经验建模口径：关键档为 AI 力量链/多系同向确认产出）
  const sorted = [...fused].sort((a: any, b: any) => {
    const ta: number = a.eventWindow.tier === 'key' ? 1 : 0;
    const tb: number = b.eventWindow.tier === 'key' ? 1 : 0;
    if (ta !== tb) return tb - ta;
    return b.fusedProbability - a.fusedProbability;
  });
  /** B4573b：融合事件只列前 30，截断必须写出总数 */
  const __fu = takeWithNote(sorted, 30);
  const top = __fu.list;
  const rows: string[][] = top.map((f: any) => [
    EVENT_TYPE_LABELS[f.eventWindow.eventType as keyof typeof EVENT_TYPE_LABELS] ?? f.eventWindow.eventType,
    `${f.eventWindow.year}${f.eventWindow.month ? `/${f.eventWindow.month}` : ''}`,
    `${Math.round(f.fusedProbability * 100)}%`,
    f.crossValidation === 'primary'
      ? `主系互证（${f.eventWindow.sourceSystems.filter((s: string) => ['bazi', 'ziwei', 'qizheng'].includes(s)).length}）`
      : f.crossValidation === 'multiple'
      ? `多系印证（${f.eventWindow.sourceSystems.length}）`
      : f.crossValidation === 'conflict' ? '冲突' : '单系',
    f.validationNote ? esc(f.validationNote) : (f.eventWindow.condition ? esc(f.eventWindow.condition) : '—'),
  ]);
  return para(`融合事件（多系印证·前 30 条）${__fu.note}`)
    + dataTable(['事件', '时间', '融合力量', '印证', '触发条件'], rows)
    + mechTable(r)
    + para('口径：概率为启发式估计（事件基础权重 × 置信度/卦气调制），非必然断语；各体系证据链见对应章节。力量模型为格局→大运→流年三层合成，判档为关键/引动两档（经验建模，非古籍原文）。');
}

/** 跨系统交叉验证段（R9-1 全系统两两矩阵 + 旧版降级） */
export function buildCrossValidationBody(r: any): string {
  if (!r) return missing('跨系统交叉验证');
  // R9-1: 全系统两两（21 对）交叉验证矩阵
  try {
    const full = buildFullCrossValidation(r);
    const pairs = full.pairs ?? [];
    const matrix = svgCrossMatrix(pairs.map((p: any) => ({ a: p.a, b: p.b, agreement: p.agreement })));
    const rows = pairs.map((p: any) => [
      `${p.a} × ${p.b}`,
      p.agreement === null ? '待数据' : `${Math.round(p.agreement * 100)}%`,
      p.level === 'strong' ? '强一致' : p.level === 'moderate' ? '较一致' : p.level === 'weak' ? '弱相关' : p.level === 'conflict' ? '冲突' : '数据不足',
      joinWithNote(p.evidence, 2),   // B4747
      joinWithNote(p.conflicts, 2) || '—',   // B4747
    ]);
    const overall = full.overallAgreement != null
      ? kvTable([['总体一致性', `${Math.round(full.overallAgreement * 100)}%`]])
      : '';
    return (full.summary ? para(full.summary) : '')
      + (matrix ? '<h3>全系统交叉验证矩阵（' + pairs.length + ' 对）</h3>' + matrix : '')
      + (rows.length ? dataTable(['系统对', '一致性', '程度', '证据', '冲突项'], rows) : '')
      + overall;
  } catch {
    // 降级：旧版 crossSystemReport
  }
  const cs = r.crossSystemReport;
  if (!cs) return missing('跨系统交叉验证');
  const summary = pickStr(cs, 'summary') || pickStr(cs, 'overallConclusion');
  const items = pickArr(cs, 'agreements').concat(pickArr(cs, 'conflicts')).map((i: any) => pickStr(i, 'description') || pickStr(i, 'topic')).filter(Boolean);
  return (summary ? para(summary) : '') + (items.length ? ul(items.slice(0, 30)) : '') || para('交叉验证明细见系统面板。');   // trunc-ok: 交叉验证明细只列前 30 条（摘要），完整矩阵在交叉验证面板
}
