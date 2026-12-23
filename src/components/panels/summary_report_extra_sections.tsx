/**
 * B5275 —— 「综合报告」补充体系面板（七政 / 神数 / 大定 / 奇门·六爻 / 六亲神煞 / 完整性）
 *
 * 由来（用户反馈）：「报告内容优化一下，布局、面板、内容，把我们改的许多内容加进去，要详细、要全面、便于导出观看」。
 *
 * 现状：`SummaryReportPanel` 只呈现 八字 / 紫微 / 大运 / 交叉验证 / 人生维度 / 关键年份 六块；
 * 引擎早已产出的 **七政四余、铁板、邵子、皇极、大定、奇门、六爻、六亲深化、神煞、格局、
 * 未参与模块、报告闸门** 只能到「深度数据」的原始 JSON 里翻，或者干脆看不到。
 *
 * 本文件的定位：**只做展示**，不重算、不改分、不臆造解释。
 * 每条数据都来自 `FullXMSYReport` 的既有字段，缺失时明确写「本次未产出」，
 * 并把「共 N 条，此处列前 M」写在标题里（B4571/B4749 同口径）。
 */
import React from 'react';
import {
  Compass, Hash, Layers, LayoutGrid, Users, ShieldAlert,
} from 'lucide-react';
import type { FullXMSYReport } from '../../engine/types.ts';
import type { PillarData } from '../../engine/bazi/bazi_engine.ts';
import { formatMansionSystem, formatSiyuAlgorithm, formatDateTimeZh, formatGateReason } from '../../utils/display_labels';   // B5342/B5345

// ────────────────────────────── 基础工具 ──────────────────────────────

/**
 * **B5278 —— 「体系完整度」只允许一份清单。**
 * 现场：抬头写「体系 N/9」（9 个命理体系），完整性面板却列了 10 行（多一个「风水」）——
 * 同一份报告里两个计数不一样，读者只会以为其中一个错了。
 * ⇒ 清单抽到这里，抬头与完整性面板都读它；`CORE_SYSTEMS.length` 就是分母。
 */
/** B5342：紫微闰月策略枚举 → 中文（`solar_term`/`split`/`next`） */
const ZIWEI_LEAP_LABEL: Record<string, string> = {
  solar_term: '节气分界（15 日界）',
  split: '对半切分（15 日界）',
  next: '整月归下月',
};

export const CORE_SYSTEMS: Array<{ name: string; present: (r: FullXMSYReport) => boolean }> = [
  { name: '八字', present: (r) => Boolean(r.baziChart) },
  { name: '紫微', present: (r) => Boolean(r.ziweiChart) },
  { name: '七政四余', present: (r) => Boolean(r.astrometricData?.stars) },
  { name: '铁板', present: (r) => Boolean(r.tiebanResult) },
  { name: '邵子', present: (r) => Boolean(r.shaoziResult) },
  { name: '皇极', present: (r) => Boolean(r.huangjiResult) },
  { name: '大定', present: (r) => Boolean(r.dadingResult) },
  { name: '奇门', present: (r) => Boolean(r.qimenChart ?? r.qimenResult?.chart) },
  { name: '六爻', present: (r) => Boolean(r.liuyaoChart) },
];

/** 本次真正产出的体系名（抬头与完整性面板共用） */
export function producedCoreSystems(r: FullXMSYReport): string[] {
  return CORE_SYSTEMS.filter((s) => s.present(r)).map((s) => s.name);
}

const DIM = 'text-slate-500';
const TXT = 'text-slate-300';

function joinText(v: unknown, sep = '、'): string {
  if (Array.isArray(v)) return v.map((x) => String(x)).filter(Boolean).join(sep);
  if (v == null || v === '') return '—';
  return String(v);
}

/** 「共 N 条，此处列前 M」——截断必须写在标题里（B4571/B4749 同口径） */
function takeWithNote<T>(arr: T[], max: number): { list: T[]; note: string } {
  if (arr.length <= max) return { list: arr, note: '' };
  return { list: arr.slice(0, max), note: `（共 ${arr.length} 条，此处列前 ${max}）` };
}

function KV({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <span className={`inline-flex items-baseline gap-1 text-[11px] ${DIM}`}>
      <span>{label}</span>
      <span className={`${TXT} font-medium`}>{value}</span>
    </span>
  );
}

function KVRow({ items }: { items: Array<[string, React.ReactNode]> }) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1">
      {items.map(([k, v], i) => <KV key={`${k}-${i}`} label={k} value={v ?? '—'} />)}
    </div>
  );
}

function Table({
  headers, rows, align,
}: {
  headers: string[];
  rows: Array<Array<React.ReactNode>>;
  align?: Array<'left' | 'center' | 'right'>;
}) {
  if (rows.length === 0) return <p className={`text-[11px] ${DIM} italic`}>本次未产出</p>;
  return (
    <div className="overflow-x-auto custom-scrollbar report-print-keep">
      <table className="w-full text-[11px] border-collapse">
        <thead>
          <tr className={`${DIM} border-b border-[#1a1a3e] bg-[#111127]`}>
            {headers.map((h, i) => (
              <th key={h} className="py-1.5 px-2 font-sans font-medium whitespace-nowrap" style={{ textAlign: align?.[i] ?? 'left' }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, ri) => (
            <tr key={ri} className="border-b border-[#111127]">
              {row.map((cell, ci) => (
                <td key={ci} className={`py-1.5 px-2 ${TXT}`} style={{ textAlign: align?.[ci] ?? 'left' }}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5 report-print-keep">
      <h4 className="text-[11px] font-bold text-amber-300/90">{title}</h4>
      {children}
    </div>
  );
}

function Missing({ what }: { what: string }) {
  return <p className={`text-[11px] ${DIM} italic`}>{what}：本次分析未产出该体系结果（不代表吉凶为零）。</p>;
}

function levelColor(level: string): string {
  if (level === 'good' || level === '吉' || level === '小吉') return '#22c55e';
  if (level === 'bad' || level === '凶' || level === '小凶') return '#ef4444';
  return '#eab308';
}

// ────────────────────────────── 一、七政四余 ──────────────────────────────

function SevenGovernBody({ report }: { report: FullXMSYReport }) {
  const astro = report.astrometricData;
  if (!astro) return <Missing what="七政四余" />;

  const stars = Object.values(astro.stars ?? {});
  const xian = report.qizhengXianShensha;
  const recent = report.qizhengRecentYears ?? [];
  const recentTake = takeWithNote(recent, 10);
  const stepsWithNotes = (xian?.steps ?? []).filter((s) => (s.notes?.length ?? 0) > 0);

  return (
    <div className="flex flex-col gap-4 mt-1">
      <KVRow items={[
        ['命宫', `${astro.mingGongName}（${astro.mingDuName}）`],
        ['身宫', `${astro.shenGongName}（${astro.shenDuName}）`],
        ['命度主', astro.mingDuRuler],
        ['身度主', astro.shenDuRuler],
        ['命宫主', astro.mingGongRuler],
        ['昼夜', astro.isDaytime ? '昼（日盘）' : '夜（月盘）'],
        ['真太阳时', formatDateTimeZh(astro.solarTime)],
      ]} />

      <Block title={`星曜落宫（${stars.length} 曜）`}>
        <Table
          headers={['星曜', '黄经', '宫', '宿', '宿度', '明暗', '行度', '所主宫']}
          rows={stars.map((st) => [
            st.name,
            `${st.longitude.toFixed(2)}°`,
            st.palaceName,
            st.mansionName,
            `${st.mansionDegree.toFixed(2)}°`,
            st.brightness,
            st.isRetrograde ? '逆' : '顺',
            st.derivedHouse ?? st.lifePalaceName ?? '—',
          ])}
        />
      </Block>

      {(() => {
        const eyn = astro.ennYongChouNan;
        if (!eyn) return null;
        const basis = eyn.basis ?? [];
        return (
          <Block title="恩用仇难（体用宾主）">
            <KVRow items={[
              ['体星', `${eyn.tiStar}（${eyn.tiElement}）`],
              ['恩星', joinText(eyn.enStars)],
              ['用星', joinText(eyn.yongStars)],
              ['泄星', joinText(eyn.xieStars)],
              ['仇星', joinText(eyn.chouStars)],
              ['难星', joinText(eyn.nanStars)],
            ]} />
            {basis.length > 0 && (
              <Table
                headers={['角色', '星曜', '五行', '依据']}
                rows={basis.map((b) => [b.role, b.star, b.element, b.reason])}
              />
            )}
          </Block>
        );
      })()}

      {(() => {
        const powers = report.starPowers ?? astro.starPowers ?? {};
        const rows = Object.values(powers).sort((a, b) => b.totalPower - a.totalPower);
        if (rows.length === 0) return null;
        return (
          <Block title={`星曜力量量化（${rows.length} 曜）`}>
            <Table
              headers={['星曜', '力量', '构成']}
              rows={rows.map((p) => [p.starName, String(p.totalPower), p.breakdown || '—'])}
            />
          </Block>
        );
      })()}

      {(() => {
        const conj = report.conjunctions ?? astro.conjunctions ?? [];
        if (conj.length === 0) return null;
        const t = takeWithNote(conj, 8);
        const effectCn: Record<string, string> = { auspicious: '吉', inauspicious: '凶', neutral: '平' };
        return (
          <Block title={`星曜会合（${conj.length} 组）${t.note}`}>
            <ul className="flex flex-col gap-1">
              {t.list.map((c, i) => (
                <li key={i} className="text-[11px] text-slate-400 leading-relaxed">
                  <span className="text-amber-300/80">{c.star1}—{c.star2}</span>
                  <span className={`${DIM} ml-1`}>（{c.type} · 差 {c.angle.toFixed(1)}° · {effectCn[c.effect] ?? c.effect}）</span>
                  ：{c.description}
                </li>
              ))}
            </ul>
          </Block>
        );
      })()}

      {astro && report.sensitivity?.boundaryAnalysis && (
        <Block title="太阴边界敏感性">
          <KVRow items={[
            ['距宫界', `${report.sensitivity.moonDistanceToBoundary.toFixed(2)}°`],
            ['近界', report.sensitivity.isMoonNearBoundary ? '是' : '否'],
            ['受影响宫位', joinText(report.sensitivity.affectedPalaces)],
          ]} />
          <p className={`text-[11px] ${TXT} leading-relaxed`}>{report.sensitivity.boundaryAnalysis}</p>
        </Block>
      )}

      <Block title={`限运神煞（22 条判据）${xian ? ` · 有注记 ${xian.stepsWithNotes}/${xian.totalSteps} 大限，共 ${xian.totalNotes} 条` : ''}`}>
        {!xian || stepsWithNotes.length === 0 ? (
          <p className={`text-[11px] ${DIM} italic`}>本次大限没有触发限运神煞注记（判据命中为空，不是「无神煞」）。</p>
        ) : (
          <div className="flex flex-col gap-2">
            {stepsWithNotes.slice(0, 6).map((s, i) => (
              <div key={i} className="rounded border border-[#1a1a3e] bg-[#0d0d1a] px-2.5 py-2">
                <p className="text-[11px] text-slate-300 font-mono">
                  {s.startAge}-{s.endAge} 岁 · {s.ganzhi} · {s.palace}
                  <span className={`${DIM} ml-2`}>（{s.total} 条注记）</span>
                </p>
                <ul className="mt-1 flex flex-col gap-0.5">
                  {s.notes.map((n, j) => (
                    <li key={j} className="text-[11px] text-slate-400 leading-relaxed">
                      <span className="text-amber-300/80">{n.rule}</span>：{n.verdict}
                      {n.quote ? <span className={`${DIM}`}>（{n.quote}）</span> : null}
                    </li>
                  ))}
                  {/* B5278：引擎每步最多带 6 条注记，但 total 是真实条数 ⇒ 截断必须写出来 */}
                  {s.total > s.notes.length && (
                    <li className={`text-[10px] ${DIM}`}>（共 {s.total} 条注记，此处列前 {s.notes.length} 条）</li>
                  )}
                </ul>
              </div>
            ))}
            {stepsWithNotes.length > 6 && (
              <p className={`text-[10px] ${DIM}`}>（共 {stepsWithNotes.length} 个大限有注记，此处列前 6）</p>
            )}
          </div>
        )}
      </Block>

      <Block title={`近 10 年流年（行年小限 · 大限宫 · 分数 · 神煞）${recentTake.note}`}>
        <Table
          headers={['年份', '干支', '小限支', '大限宫', '分数', '神煞']}
          rows={recentTake.list.map((r) => [
            String(r.year),
            r.ganZhi,
            r.xiaoxianBranch ?? '—',
            r.limitPalace || '—',
            String(r.score),
            r.shenshaCount > 0 ? `${r.shenshaNames.join('、')}${r.shenshaCount > r.shenshaNames.length ? ` 等 ${r.shenshaCount} 个` : ''}` : '—',
          ])}
        />
      </Block>
    </div>
  );
}

// ────────────────────────────── 二、三大神数 ──────────────────────────────

function NumerologyBody({ report }: { report: FullXMSYReport }) {
  const tb = report.tiebanResult;
  const sz = report.shaoziResult;
  const hj = report.huangjiResult;

  const tbClauses = takeWithNote(tb?.clauses ?? [], 8);
  const szClauses = takeWithNote(sz?.clauses ?? [], 8);
  const hjClauses = takeWithNote(hj?.matchedClauses ?? [], 8);

  return (
    <div className="flex flex-col gap-4 mt-1">
      <Block title="铁板神数（太玄数 · 先后天卦 · 考刻 · 条文）">
        {!tb ? <Missing what="铁板神数" /> : (
          <>
            <KVRow items={[
              ['太玄数', tb.taixuanTotal],
              ['先天卦', tb.xiantianGua],
              ['后天卦', tb.houtianGua],
              ['变爻', `第 ${tb.bianYao} 爻`],
              ['先天法', tb.xiantianMethod === 'standard' ? '标准法' : '备设法'],
              ['考刻', `第 ${tb.kaoKe?.keNumber ?? '—'} 刻${tb.kaoKe?.verified ? '（已核）' : ''}`],
              ['综合评分', tb.score],
            ]} />
            {/* B5289：考刻/加则/条文规模（引擎有、面板此前只显示一行考刻刻号） */}
            <KVRow items={[
              ['考刻法', tb.kaoKe?.method ?? '—'],
              ['考刻核验', tb.kaoKe?.verified ? '已核（六亲反推）' : '未核'],
              ['加则基数', tb.baguaJiaze?.baseId ?? '—'],
              ['加则条文', `${tb.baguaJiaze?.clauseIds?.length ?? 0} 条`],
              ['本命条文', `${tb.clauses.length} 条`],
              ['流年条文', `${tb.yearlyClauses?.length ?? 0} 年`],
            ]} />
            <Table
              headers={['#', '门类', '条文', '置信']}
              rows={tbClauses.list.map((c, i) => [String(i + 1), c.domain || '—', c.clause, `${Math.round((c.confidence ?? 0) * 100)}%`])}
            />
            {tbClauses.note && <p className={`text-[10px] ${DIM}`}>{tbClauses.note}</p>}
          </>
        )}
      </Block>

      <Block title="邵子神数（天地人三命数 · 元会运世 · 条文）">
        {!sz ? <Missing what="邵子神数" /> : (
          <>
            <KVRow items={[
              ['天数', sz.tianshuDishu?.tianshu],
              ['地数', sz.tianshuDishu?.dishu],
              ['总数', sz.tianshuDishu?.total],
              ['天命数', sz.sanMingShu?.tianmingShu],
              ['地命数', sz.sanMingShu?.dimingShu],
              ['人命数', sz.sanMingShu?.renmingShu],
              ['先天卦', `${sz.xiantianMingGua?.upper ?? ''}${sz.xiantianMingGua?.lower ?? ''}`],
              ['元会运世', `${sz.yuanHuiYunShi?.yuan}元 ${sz.yuanHuiYunShi?.hui}会 ${sz.yuanHuiYunShi?.yun}运 ${sz.yuanHuiYunShi?.shi}世`],
              ['综合评分', sz.score],
            ]} />
            {/* B5289：后天命卦/考刻结论/条文规模 */}
            <KVRow items={[
              ['后天命卦', sz.houtianMingGua ? `${sz.houtianMingGua.upper}${sz.houtianMingGua.lower}（动 ${sz.houtianMingGua.dongYao} 爻）` : '—'],
              ['考刻结论', sz.kaoKe ? `最优 ${sz.kaoKe.bestHourGan}${sz.kaoKe.bestHourZhi} · 命中 ${sz.kaoKe.hitCount} 条` : '未做'],
              ['当前排名', sz.kaoKe ? `${sz.kaoKe.currentRank}/${sz.kaoKe.total}` : '—'],
              ['混天四推', sz.huntianResult ? '已产出' : '未产出'],
              ['本命条文', `${sz.clauses.length} 条`],
              ['流年条文', `${sz.yearlyClauses?.length ?? 0} 年`],
            ]} />
            <Table
              headers={['#', '类目', '条文', '出处']}
              rows={szClauses.list.map((c, i) => [String(i + 1), c.subcategory || c.category || '—', c.clause, c.source || '—'])}
            />
            {szClauses.note && <p className={`text-[10px] ${DIM}`}>{szClauses.note}</p>}
          </>
        )}
      </Block>

      <Block title="皇极经世（本命卦 · 值年卦 · 皇极天书条文）">
        {!hj ? <Missing what="皇极经世" /> : (
          <>
            <KVRow items={[
              ['本命卦', hj.natalGua],
              ['值年卦', hj.annualGua],
              ['卦序', hj.guaSequence],
              ['变爻', `第 ${hj.bianYao} 爻`],
              ['方位', hj.direction],
              ['综合评分', hj.score],
            ]} />
            {/* B5289：元会运世/逐年卦气/天书命中/四盘分数 */}
            <KVRow items={[
              ['元会运世', hj.cosmicCycle
                ? `${hj.cosmicCycle.yuan}元 ${hj.cosmicCycle.hui}会 ${hj.cosmicCycle.yun}运 ${hj.cosmicCycle.shi}世`
                : '—'],
              ['会内运/运内世/世内年', hj.cosmicCycle
                ? `${hj.cosmicCycle.yunInHui}/${hj.cosmicCycle.shiInYun}/${hj.cosmicCycle.yearInShi}`
                : '—'],
              ['逐年卦气', `${hj.yearlyScores?.length ?? 0} 年`],
              ['天书条文', `${hj.matchedClauses?.length ?? 0} 条`],
              ['本命/值年/月/日分', [
                hj.natalScore ?? '—', hj.annualScore ?? '—', hj.monthScore ?? '—', hj.dayScore ?? '—',
              ].join(' / ')],
            ]} />
            <Table
              headers={['条文号', '来源', '条文', '置信']}
              rows={hjClauses.list.map((c) => [String(c.clauseId), c.guaSource || '—', c.clauseText, `${Math.round((c.confidence ?? 0) * 100)}%`])}
            />
            {hjClauses.note && <p className={`text-[10px] ${DIM}`}>{hjClauses.note}</p>}
          </>
        )}
      </Block>
    </div>
  );
}

// ────────────────────────────── 三、大定数 ──────────────────────────────

function DadingBody({ report }: { report: FullXMSYReport }) {
  const d = report.dadingResult;
  if (!d) {
    return <p className={`text-[11px] ${DIM} italic`}>
      大定数：本次未产出{report.dadingError ? `（${report.dadingError}）` : ''}。
    </p>;
  }

  const flow = takeWithNote(d.flow ?? [], 12);
  const domains = d.nine?.domains ?? [];

  return (
    <div className="flex flex-col gap-4 mt-1">
      <KVRow items={[
        ['基数', `${d.core.base}（${d.core.baseName}）`],
        ['大定总数', d.core.total],
        ['四位数', d.core.digits.join(' · ')],
        ['性别', d.gender],
        ['用神', joinText(d.yongji?.yong)],
        ['忌神', joinText(d.yongji?.ji)],
      ]} />

      {d.core.items?.length > 0 && (
        <Block title="四柱取数（大定数）">
          <Table
            headers={['柱', '卦', '京房八宫', '纳音', '大定数']}
            rows={d.core.items.map((it) => [it.gz, it.gua, it.gong, it.nayin, String(it.n)])}
          />
        </Block>
      )}

      {(d.arch?.lines?.length ?? 0) > 0 && (
        <Block title="四宫拱照">
          <ul className="flex flex-col gap-0.5">
            {d.arch.lines.map((line, i) => (
              <li key={i} className="text-[11px] text-slate-400 leading-relaxed">▸ {line}</li>
            ))}
          </ul>
        </Block>
      )}

      <Block title="元会运世四宫卦">
        <Table
          headers={['宫', '数', '卦', '季', '所主']}
          rows={(d.core.guas ?? []).map((g) => [g.seat, String(g.digit), g.gua, g.season, g.manage])}
        />
        {(d.core.lacks ?? []).length > 0 && (
          <ul className="flex flex-col gap-0.5">
            {d.core.lacks.map((l, i) => (
              <li key={i} className="text-[11px] text-red-400/90">空缺点 · {l.name}：{l.desc}</li>
            ))}
          </ul>
        )}
      </Block>

      {domains.length > 0 && (
        <Block title={`九域详批（${domains.length} 域）`}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {domains.map((dm, i) => (
              <div key={i} className="rounded border border-[#1a1a3e] bg-[#0d0d1a] px-2.5 py-2">
                <p className="text-[11px] font-bold" style={{ color: levelColor(dm.level) }}>
                  {dm.name}<span className={`${DIM} font-normal ml-1`}>（{dm.seat}）</span>
                </p>
                <ul className="mt-1 flex flex-col gap-0.5">
                  {dm.lines.map((line, j) => <li key={j} className="text-[11px] text-slate-400 leading-relaxed">{line}</li>)}
                </ul>
              </div>
            ))}
          </div>
        </Block>
      )}

      <Block title="大运四段">
        <Table
          headers={['宫', '年龄', '季', '主题', '卦', '断语']}
          rows={(d.luck ?? []).map((l) => [
            l.seat,
            `${l.range[0]}-${l.range[1]} 岁`,
            l.season,
            l.theme,
            l.gua ?? '—',
            <span style={{ color: levelColor(l.level) }}>{l.verdict}</span>,
          ])}
        />
      </Block>

      <Block title={`流年（84 年）${flow.note}`}>
        <Table
          headers={['岁', '年', '干支', '卦', '宫', '数', '阶段', '吉凶']}
          rows={flow.list.map((f) => [
            String(f.age),
            f.year ? String(f.year) : '—',
            f.gz,
            f.gua ?? '—',
            f.gong,
            String(f.n),
            f.stage,
            <span style={{ color: levelColor(f.level) }}>{f.level}</span>,
          ])}
        />
        {flow.list.length > 0 && (() => {
          const brief = takeWithNote(flow.list, 3);
          return (
            <div className="flex flex-col gap-1">
              <p className="text-[11px] font-bold text-amber-300/90">流年断语摘要{brief.note}</p>
              {brief.list.map((f, i) => (
                <p key={i} className="text-[11px] text-slate-400 leading-relaxed">
                  <span className="text-amber-300/80">{f.age} 岁</span>：{f.clause}
                </p>
              ))}
            </div>
          );
        })()}
      </Block>

      {(() => {
        const rows = d.fullLife?.rows ?? [];
        if (rows.length === 0) return null;
        const t = takeWithNote(rows, 8);
        return (
          <Block title={`《大定新编》全周期流年（先天元数 ${d.fullLife.yuanShu?.total ?? '—'} · 共 ${rows.length} 年）${t.note}`}>
            <Table
              headers={['虚岁', '公历', '太岁', '流年数', '相应', '断语']}
              rows={t.list.map((r) => [
                String(r.age),
                String(r.year),
                r.taiSui,
                String(r.liuNianShu),
                (r.xiangYing ?? []).slice(0, 1).join('') || '—',
                r.verdict || '—',
              ])}
            />
          </Block>
        );
      })()}

      {(d.nine?.shensha?.length ?? 0) > 0 && (() => {
        const t = takeWithNote(d.nine.shensha, 8);
        return (
          <Block title={`装神煞（元会运世四卦 × 四柱）${t.note}`}>
            <Table
              headers={['宫', '卦', '柱位', '字', '吉神', '凶煞']}
              rows={t.list.map((h) => [
                h.seat, h.gua, `${h.pillar}${h.part}`, h.char,
                (h.ji ?? []).join('、') || '—',
                (h.xiong ?? []).join('、') || '—',
              ])}
            />
          </Block>
        );
      })()}

      {(d.duanjue ?? []).length > 0 && (
        <Block title={`格局断诀（${d.duanjue.length} 条）`}>
          <ul className="flex flex-col gap-1">
            {d.duanjue.map((x, i) => (
              <li key={i} className="text-[11px] text-slate-400 leading-relaxed">
                <span className="text-amber-300/80">{x.name}</span>：{x.text}
              </li>
            ))}
          </ul>
        </Block>
      )}

      {d.kinship && (
        <Block title="混天图六亲用神">
          <p className={`text-[11px] ${TXT} leading-relaxed`}>{d.kinship.summary}</p>
          <Table
            headers={['六亲', '称谓', '缘分', '用神爻', '断语']}
            rows={(d.kinship.readings ?? []).map((r) => [
              r.relation,
              r.label,
              r.strength === 'strong' ? '缘厚' : r.strength === 'weak' ? '缘平' : '缘薄',
              r.yaoGz ?? '—',
              (r.lines ?? []).join(' '),
            ])}
          />
        </Block>
      )}
    </div>
  );
}

// ────────────────────────────── 四、奇门 · 六爻 ──────────────────────────────

function QimenLiuyaoBody({ report }: { report: FullXMSYReport }) {
  const qr = report.qimenResult;
  const qc = report.qimenChart ?? qr?.chart;
  const ly = report.liuyaoChart;
  const patterns = takeWithNote(qr?.patterns ?? [], 8);
  /** B5287：起卦方式/时间此前不显示；变卦只有卦名（卦辞/象辞丢弃），且 `number=0` 会显示「第 0 卦」 */
  const methodCn: Record<string, string> = { coin: '铜钱起卦', number: '数字起卦', time: '时间起卦', manual: '手动起卦' };
  const castAt = (() => {
    const raw = ly?.castTime as unknown;
    if (!raw) return '—';
    const d = new Date(raw as string);
    return Number.isNaN(d.getTime()) ? String(raw) : d.toLocaleString('zh-CN', { hour12: false });
  })();
  const ys = qr?.yongshen;

  return (
    <div className="flex flex-col gap-4 mt-1">
      <Block title="奇门遁甲（出生时刻 · 时家盘）">
        {!qc ? <Missing what="奇门遁甲" /> : (
          <>
            <KVRow items={[
              ['局', `${qc.juType === 'yang' ? '阳' : '阴'}遁 ${qc.juNumber} 局 · ${qc.yuanType}`],
              ['节气', qc.solarTerm],
              ['旬首', qc.xunShou],
              ['值符', qc.zhiFu],
              ['值使', qc.zhiShi],
              ['空亡', joinText(qc.kongWang)],
              ['马星', qc.maXing],
              ['四柱', `${qc.yearGanZhi} ${qc.monthGanZhi} ${qc.dayGanZhi} ${qc.hourGanZhi}`],
            ]} />
            <Table
              headers={['宫', '天盘星', '天盘奇', '地盘奇', '门', '神']}
              rows={(qc.tianPan ?? []).map((cell, i) => {
                const di = qc.diPan?.[i];
                const ren = qc.renPan?.[i];
                const shen = qc.shenPan?.[i];
                return [
                  cell.palace || String(cell.palaceIndex),
                  cell.tianPanStar ?? '—',
                  cell.tianPanQi ?? '—',
                  di?.diPanQi ?? '—',
                  ren?.door ?? '—',
                  shen?.god ?? '—',
                ];
              })}
            />
          </>
        )}
        {patterns.list.length > 0 && (
          <div className="flex flex-col gap-1 mt-1">
            <p className="text-[11px] font-bold text-amber-300/90">格局{patterns.note}</p>
            {patterns.list.map((p, i) => (
              <p key={i} className="text-[11px] text-slate-400 leading-relaxed">
                <span style={{ color: p.type === '吉格' ? '#22c55e' : '#ef4444', fontWeight: 600 }}>{p.name}（{p.type}）</span>
                ：{p.description}
              </p>
            ))}
          </div>
        )}
        {ys && (
          <div className="mt-1 flex flex-col gap-0.5">
            <p className="text-[11px] font-bold text-amber-300/90">用神</p>
            <KVRow items={[
              ['日干落宫', ys.dayGanYongshen],
              ['时干落宫', ys.hourGanYongshen],
              // B5277：`yongshenPalace` 是 **0–8 的数组下标**（引擎内部口径），直接上屏会显示「0」；
              // 这里换成该宫的宫名（与 `analysis` 里的「落离九宫」一致），下标只在找不到时兜底。
              ['用神宫', qc?.tianPan?.[ys.yongshenPalace]?.palace ?? String(ys.yongshenPalace)],
              ['用神星', ys.yongshenStar],
              ['用神门', ys.yongshenDoor],
              ['用神神', ys.yongshenGod],
              ['旺衰', ys.isWang == null ? '未判定' : ys.isWang ? '旺' : '衰'],
            ]} />
            <p className={`text-[11px] ${TXT} leading-relaxed`}>{ys.analysis}</p>
            {ys.classicAdjustment && (ys.classicAdjustment.evidences?.length ?? 0) > 0 && (
              <div className="mt-1 flex flex-col gap-1">
                <p className="text-[11px] font-bold text-amber-300/90">
                  古籍条文证据（净调整 {ys.classicAdjustment.netAdjustment > 0 ? '+' : ''}{ys.classicAdjustment.netAdjustment} 分）
                </p>
                {ys.classicAdjustment.evidences.map((e, i) => (
                  <p key={i} className="text-[11px] text-slate-400 leading-relaxed">
                    <span className="text-amber-300/80">{e.source}{e.chapter ? `·${e.chapter}` : ''}</span>
                    「{e.passageText}」
                    <span className={`${DIM} ml-1`}>{e.reasoning}</span>
                  </p>
                ))}
              </div>
            )}
            {ys.doorFallback && (
              <p className={`text-[10px] ${DIM}`}>注：本局用神门按「值使门」兜底（所问事项未在门类映射表中），不是默认取吉门。</p>
            )}
          </div>
        )}
      </Block>

      <Block title="六爻纳甲（出生时刻时间起卦）">
        {!ly ? <Missing what="六爻" /> : (
          <>
            <KVRow items={[
              ['本卦', `${(ly.hexagram?.number ?? 0) > 0 ? `第 ${ly.hexagram.number} 卦 · ` : ''}${ly.hexagram?.name ?? '—'}`],
              ['变卦', ly.bianHexagram
                ? `${(ly.bianHexagram.number ?? 0) > 0 ? `第 ${ly.bianHexagram.number} 卦 · ` : ''}${ly.bianHexagram.name}`
                : '无动爻'],
              ['起卦方式', methodCn[ly.method] ?? ly.method],
              ['起卦时间', castAt],
              ['卦宫', ly.guaGong],
              ['卦身', ly.guaShen],
              // B5277：`shiYao/yingYao` 是 **0–5 的数组下标**（引擎摘要把它们 +1 写成「第 N 爻」），
              // 报告直接上屏会差一爻（「第 0 爻」/世应错位）。
              ['世爻', `第 ${ly.shiYao + 1} 爻`],
              ['应爻', `第 ${ly.yingYao + 1} 爻`],
              ['月建/日辰', `${ly.monthBranch} 月 · ${ly.dayGan}${ly.dayBranch} 日`],
            ]} />
            <Table
              headers={['爻位', '阴阳', '六亲', '六神', '地支', '动', '世应', '标记']}
              rows={(ly.yaoLines ?? []).map((y) => [
                y.position + 1,
                y.yinYang === 'yang' ? '阳' : '阴',
                y.liuQin,
                y.liuShen,
                y.diZhi,
                y.isDong ? `动→${y.bianYinYang === 'yang' ? '阳' : y.bianYinYang === 'yin' ? '阴' : '—'}` : '静',
                y.isShiYao ? '世' : y.isYingYao ? '应' : '',
                [y.isKongWang ? '空亡' : '', y.isYuePo ? '月破' : '', y.isRiChong ? '日冲' : ''].filter(Boolean).join('·') || '—',
              ])}
            />
            <p className={`text-[11px] ${TXT} leading-relaxed`}>{ly.hexagram?.judgment}</p>
            <p className={`text-[11px] ${DIM} leading-relaxed`}>{ly.hexagram?.xiang}</p>
            <p className={`text-[11px] ${TXT} leading-relaxed`}>{ly.summary}</p>
            {ly.bianHexagram && (
              <Block title="变卦（卦辞 · 象辞）">
                <p className={`text-[11px] ${TXT} leading-relaxed`}>
                  <span className="text-amber-300/80">{ly.bianHexagram.name}</span>：{ly.bianHexagram.judgment || '—'}
                </p>
                <p className={`text-[11px] ${DIM} leading-relaxed`}>{ly.bianHexagram.xiang || ''}</p>
              </Block>
            )}
          </>
        )}
      </Block>
    </div>
  );
}

// ────────────────────────────── 五、六亲 · 神煞 · 格局 ──────────────────────────────

function KinshipShenshaBody({ report }: { report: FullXMSYReport }) {
  const lq = report.liuqinDeepResult;
  const chart = report.baziChart;
  const scoring = report.baziScoring;
  const patterns = takeWithNote(report.activePatterns ?? [], 10);
  const guolao = takeWithNote((report.guolaoPatterns ?? []).filter((g) => g.matched), 8);

  // 神煞：按名汇总到柱位（同名跨柱只列一行，保留柱位）
  const shenshaMap = new Map<string, string[]>();
  const pillarLabel: Array<[PillarData | undefined, string]> = [
    [chart?.year, '年'], [chart?.month, '月'], [chart?.day, '日'], [chart?.hour, '时'],
  ];
  for (const [pillar, label] of pillarLabel) {
    for (const name of pillar?.shensha ?? []) {
      if (!name) continue;
      const list = shenshaMap.get(name) ?? [];
      if (!list.includes(label)) list.push(label);
      shenshaMap.set(name, list);
    }
  }
  const shenshaList = [...shenshaMap.entries()];

  const lqRows = lq ? ([
    ['grandparent', lq.grandparent], ['parent', lq.parent], ['sibling', lq.sibling],
    ['spouse', lq.spouse], ['children', lq.children],
  ] as const).filter(([, v]) => Boolean(v)) : [];

  return (
    <div className="flex flex-col gap-4 mt-1">
      <Block title="格局与成败救应">
        <KVRow items={[
          ['格局', scoring?.geJuName ?? '未定格局'],
          ['格局分', scoring?.geJuScore ?? '—'],
          ['成败', scoring?.gejuChengBai?.verdict ?? '未判定'],
          ['旺衰', scoring?.wangshuaiLevel ?? '—'],
        ]} />
        {scoring?.gejuChengBai && (
          <div className="flex flex-col gap-0.5">
            {scoring.gejuChengBai.baiFactors.length > 0 && (
              <p className="text-[11px] text-red-400/90">败因：{scoring.gejuChengBai.baiFactors.join('；')}</p>
            )}
            {scoring.gejuChengBai.jiuyingFactors.length > 0 && (
              <p className="text-[11px] text-emerald-400/90">救应：{scoring.gejuChengBai.jiuyingFactors.join('；')}</p>
            )}
            {scoring.gejuChengBai.readings.map((r, i) => (
              <p key={i} className={`text-[11px] ${DIM} leading-relaxed`}>{r}</p>
            ))}
          </div>
        )}
        {patterns.list.length > 0 && (
          <div className="mt-1">
            <p className="text-[11px] font-bold text-amber-300/90">命局格局命中{patterns.note}</p>
            <Table
              headers={['格局', '真伪', '置信', '依据']}
              rows={patterns.list.map((p) => [
                p.ruleName,
                p.isPure ? '真' : `伪${p.disqualifiedBy ? `（${p.disqualifiedBy}）` : ''}`,
                `${Math.round((p.confidence ?? 0) * 100)}%`,
                p.evidence || p.matchedExcerpt || '—',
              ])}
            />
          </div>
        )}
        {guolao.list.length > 0 && (
          <div className="mt-1">
            <p className="text-[11px] font-bold text-amber-300/90">果老星宗格局命中{guolao.note}</p>
            <ul className="flex flex-col gap-0.5">
              {guolao.list.map((g, i) => (
                <li key={i} className="text-[11px] text-slate-400 leading-relaxed">
                  <span className="text-amber-300/80">{g.pattern.name}</span>（{Math.round(g.confidence * 100)}%）：{g.pattern.description}
                </li>
              ))}
            </ul>
          </div>
        )}
      </Block>

      <Block title={`神煞（${shenshaList.length} 种）`}>
        {shenshaList.length === 0 ? (
          <p className={`text-[11px] ${DIM} italic`}>本次四柱未登记神煞。</p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {shenshaList.map(([name, pillars]) => (
              <span key={name} className="text-[11px] px-1.5 py-0.5 rounded bg-slate-900/60 border border-slate-700/50 text-slate-300">
                {name}<span className={`${DIM} ml-1`}>{pillars.join('')}</span>
              </span>
            ))}
          </div>
        )}
      </Block>

      <Block title="六亲深化">
        {!lq ? <Missing what="六亲深化" /> : (
          <>
            <KVRow items={[['综合评分', lq.overallScore]]} />
            <p className={`text-[11px] ${TXT} leading-relaxed`}>{lq.summary}</p>
            <Table
              headers={['六亲', '宫位', '十神', '宫位状态', '星曜状态', '评分']}
              rows={lqRows.map(([, v]) => [v.relative, v.palace, v.tenGod, v.palaceStatus, v.starStatus, String(v.score)])}
            />
            <div className="flex flex-col gap-1">
              {lqRows.map(([, v]) => (
                <p key={v.relative} className="text-[11px] text-slate-400 leading-relaxed">
                  <span className="text-amber-300/80">{v.relative}</span>：{v.reading}
                </p>
              ))}
            </div>
          </>
        )}
      </Block>
    </div>
  );
}

// ────────────────────────────── 六、完整性 · 口径 · 闸门 ──────────────────────────────

function CompletenessBody({ report }: { report: FullXMSYReport }) {
  const sv = report.meta?.systemVersion;
  const gates = report.reportGates;
  const synth = report.synthesisJudgement;
  const cannot = report.cannotConclude;
  const skips = report.moduleSkips ?? [];

  const systems: Array<[string, boolean]> = CORE_SYSTEMS.map((s) => [s.name, s.present(report)]);

  const gateLabels: Array<[keyof NonNullable<typeof gates>, string]> = gates ? [
    ['canShowHistoricalFit', '历史拟合度'],
    ['canShowMajorLimit', '大运详批'],
    ['canShowAnnualEvents', '流年事件'],
    ['canShowMonthlyPeak', '流月高峰'],
    ['canShowDetailedReading', '详批段落'],
    ['canShowStrictXmsyJudgement', '严格星命判语'],
    ['canShowAuxiliaryReading', '辅助解读'],
    ['canShowExperimentalPeriodReading', '实验性运限（须标注）'],
  ] : [];

  return (
    <div className="flex flex-col gap-4 mt-1">
      <Block title="推演口径（导出件可追溯）">
        <KVRow items={[
          ['宿表', formatMansionSystem(sv?.mansionSystem)],
          ['四余算法', formatSiyuAlgorithm(sv?.siyuAlgorithm)],
          ['闰月策略', ZIWEI_LEAP_LABEL[String(report.ziweiChart?.leapMonthStrategy ?? '')] ?? '未标注'],
          ['大限法', report.astrometricData?.limitMode === 'DONGWEI_PALACE' ? '百六宫分限' : report.astrometricData?.limitMode === 'DONGWEI_DEGREE' ? '一岁一度限' : '未标注'],
          ['昼夜', sv?.dayNightPrecision === false ? '传统钟点' : '天文地平'],
          ['生成时间', formatDateTimeZh(report.meta?.generatedTime)],
        ]} />
      </Block>

      <Block title="体系产出完整性">
        <div className="flex flex-wrap gap-1.5">
          {systems.map(([name, ok]) => (
            <span
              key={name}
              className="text-[11px] px-2 py-0.5 rounded border"
              style={{
                color: ok ? '#22c55e' : '#94a3b8',
                borderColor: ok ? 'rgba(34,197,94,0.35)' : 'rgba(148,163,184,0.3)',
                backgroundColor: ok ? 'rgba(34,197,94,0.08)' : 'rgba(148,163,184,0.06)',
              }}
            >
              {name}·{ok ? '已产出' : '本次未产出'}
            </span>
          ))}
        </div>
      </Block>

      {skips.length > 0 && (
        <Block title={`未参与本次推演的模块（${skips.length}）`}>
          <Table headers={['模块', '原因']} rows={skips.map((s) => [s.module, s.reason])} />
        </Block>
      )}

      {gates && (
        <Block title="报告闸门（哪些结论可以显示）">
          <Table
            headers={['内容', '是否显示']}
            rows={gateLabels.map(([key, label]) => [label, gates[key] ? '可显示' : '不显示'])}
          />
          {gates.reasonCodes.length > 0 && (
            <p className={`text-[10px] ${DIM}`}>原因码：{gates.reasonCodes.map(formatGateReason).filter(Boolean).join('、')}</p>
          )}
          {gates.userMessage && <p className={`text-[11px] ${TXT}`}>{gates.userMessage}</p>}
        </Block>
      )}

      {synth && (
        <Block title="综合判语与置信度">
          <KVRow items={[
            ['判语等级', synth.verdictGrade],
            ['置信度', synth.confidenceScore == null ? '未定（无回测样本）' : `${synth.confidenceScore}%`],
            ['可否下结论', synth.canConclude ? '可以' : '不可以'],
            ['主宫', synth.mainHouse],
          ]} />
          {synth.verdict && <p className={`text-[11px] ${TXT} leading-relaxed`}>{synth.verdict}</p>}
          {!synth.canConclude && synth.cannotConcludeReason && (
            <p className="text-[11px] text-amber-300/90">不可结论原因：{synth.cannotConcludeReason}</p>
          )}
          {(synth.evidenceChain?.length ?? 0) > 0 && (() => {
            const ev = takeWithNote(synth.evidenceChain ?? [], 8);
            return (
              <div className="flex flex-col gap-0.5">
                <p className="text-[11px] font-bold text-amber-300/90">证据链{ev.note}</p>
                <ul className="flex flex-col gap-0.5">
                  {ev.list.map((e, i) => (
                    <li key={i} className={`text-[11px] ${DIM} leading-relaxed`}>▸ {e}</li>
                  ))}
                </ul>
              </div>
            );
          })()}
        </Block>
      )}

      {cannot && !cannot.canConclude && (
        <Block title="不可结论项">
          <p className="text-[11px] text-amber-300/90">{cannot.reason}</p>
          {(cannot.allowedOutput ?? []).length > 0 && (
            <p className={`text-[11px] ${DIM}`}>可输出的内容：{cannot.allowedOutput?.join('、')}</p>
          )}
        </Block>
      )}
    </div>
  );
}

// ────────────────────────────── 导出：章节清单 ──────────────────────────────

export interface ExtraSummarySection {
  key: string;
  title: string;
  icon: React.ReactNode;
  render: (report: FullXMSYReport) => React.ReactNode;
}

export const EXTRA_SUMMARY_SECTIONS: ExtraSummarySection[] = [
  { key: 'qizheng', title: '七政四余（星曜落宫 · 限运神煞 · 近十年流年）', icon: <Compass className="w-4 h-4" />, render: (r) => <SevenGovernBody report={r} /> },
  { key: 'numerology', title: '三大神数（铁板 · 邵子 · 皇极）', icon: <Hash className="w-4 h-4" />, render: (r) => <NumerologyBody report={r} /> },
  { key: 'dading', title: '大定数（元会运世 · 九域 · 流年 · 混天六亲）', icon: <Layers className="w-4 h-4" />, render: (r) => <DadingBody report={r} /> },
  { key: 'qimen', title: '奇门遁甲 · 六爻纳甲', icon: <LayoutGrid className="w-4 h-4" />, render: (r) => <QimenLiuyaoBody report={r} /> },
  { key: 'kinship', title: '六亲 · 神煞 · 格局', icon: <Users className="w-4 h-4" />, render: (r) => <KinshipShenshaBody report={r} /> },
  { key: 'completeness', title: '数据可信度 · 推演口径 · 报告闸门', icon: <ShieldAlert className="w-4 h-4" />, render: (r) => <CompletenessBody report={r} /> },
];

