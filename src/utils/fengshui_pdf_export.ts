/**
 * 风水报告 PDF 导出工具
 * 基于 window.print() 机制，生成独立打印页面
 *
 * X.2 扩展：图文混排报告模板（四场景共用一套模板分节）——
 * 地图截图 + 概览仪表盘（格局标签/凶煞计数）+ 逐要素详解
 * （含术语释义与古籍出处）+ 条文证据链。
 */

import { joinWithNote, EXPORT_FULL_CAP } from './trunc_note';   // B5597：导出全量（安全阀）
import { buildFengshuiSectionBlocks } from './report_section_content';   // B5603：打印链补齐导出侧章节（同源）
import type { FengshuiReport } from '../engine/fengshui/types';
import type { MapAnnotation } from '../engine/fengshui/annotation_schema';
import type { FengshuiTerm } from '../engine/fengshui/knowledge/types';
import { escapeHtml, escapeHtmlKeepBr } from './escape_html';
import { buildYangCoreSummary } from '../components/panels/yang/yang_core_summary.ts';   // B4536
import { classifyPitfall, summarizeBendijiang, formatSandOrientation, formatWaterType, formatRoadType } from './yin_content_labels';   // B5386
import { formatAdjustments } from './score_delta';   // B5629：分数构成逐项调整口径（面板/导出表格/PDF 同源）

/** X.2 图文报告可选扩展内容（向后兼容：缺省不传不变既有报告） */
export interface FengshuiPdfExtras {
  /** 地图截图 dataURL（composeLeafletMapDataUrl 产出） */
  mapImageDataUrl?: string | null;
  /** 仪表盘格局标签（tone: auspicious/inauspicious/warning/neutral/info） */
  patterns?: { label: string; tone: string }[];
  /** 图上标注要素（逐要素详解） */
  annotations?: MapAnnotation[];
  /** 术语解析器（getTermById，调用方懒加载 knowledge chunk 后传入） */
  resolveTerm?: (id: string) => FengshuiTerm | undefined;
  /** 报告标题覆盖（门店/户型等场景复用模板） */
  titleOverride?: string;
  /**
   * B1039：「**水法四步**」汇总文本（水口/互参/关拦/坐向，`summarizeWaterMethod().text`）。
   * 传入后作为独立章节渲染（纯文本，保留换行；来源为 DEM/要素几何推算，属**判读提示**）。
   */
  waterMethodText?: string;
}

function scoreColor(score: number): string {
  if (score >= 70) return '#16a34a';
  if (score >= 50) return '#ca8a04';
  return '#dc2626';
}

function scoreBarHtml(label: string, score: number): string {
  const color = scoreColor(score);
  return `
    <div style="display:flex;align-items:center;gap:8px;margin:4px 0;font-size:10pt">
      <span style="min-width:40px">${escapeHtml(label)}</span>
      <div style="flex:1;height:8px;background:#eee;border-radius:4px;overflow:hidden">
        <div style="width:${Math.min(100, score)}%;height:100%;background:${color};border-radius:4px"></div>
      </div>
      <span style="min-width:30px;text-align:right;font-weight:bold;color:${color}">${score}</span>
    </div>
  `;
}

/** tone → 打印色 */
function toneColor(tone: string): string {
  if (tone === 'auspicious') return '#16a34a';
  if (tone === 'inauspicious') return '#dc2626';
  if (tone === 'warning') return '#d97706';
  return '#64748b';
}

/** 生成风水报告打印 HTML */
/** B5334：地形类型枚举 → 中文（快速打印/PDF 出口） */
const TERRAIN_TERM_CN: Record<string, string> = { mountain: '山地', hilly: '丘陵', flat: '平原', plain: '平原', water: '水乡' };

export function buildFengshuiPrintHTML(report: FengshuiReport, type: 'yin' | 'yang', extras: FengshuiPdfExtras = {}): string {
  const mainResult = report?.results?.[0];
  const bestPoints = (mainResult?.details?.bestPoints as any[]) || [];
  /**
   * B4522 —— **PDF 也要写家庭成员冲煞**（B4505/B4506 只到面板，导出侧一直没有）。
   * 读报告顶层 `familyFit`（advisory），只搬运，并明写"不改评分"。
   */
  /**
   * B4555 —— PDF 也要有**外煞与格局**（面板 B933/V4b 有，导出一直没有）。
   */
  const shaRows: string[][] = [];
  (bestPoints ?? []).forEach((p: any, i: number) => {   // B5596：导出全量候选穴（用户要求"所有内容都要导出"）
    for (const sd of p?.shaDetected ?? []) {
      shaRows.push([`#${i + 1}`, String(sd?.name ?? '—'), sd?.severity === 'high' ? '重' : sd?.severity === 'medium' ? '中' : '轻',
        typeof sd?.distance === 'number' ? `${Math.round(sd.distance)}m` : '—', '外煞']);
    }
    for (const t of p?.pitfalls ?? []) shaRows.push([`#${i + 1}`, String(t), '—', '—', classifyPitfall(String(t))]);
    if (p?.veto?.vetoed) {
      const dets = p.veto.details ?? [];
      if (dets.length) for (const v of dets) shaRows.push([`#${i + 1}`, String(v?.reason ?? '硬否决'), '重', '—', String(v?.detail ?? '').slice(0, 60)]);
      else shaRows.push([`#${i + 1}`, (p.veto.reasons ?? []).join('、') || '硬否决', '重', '—', '（无逐项依据）']);
    }
  });

  const familyFit = (report as unknown as {
    familyFit?: { level?: string; note?: string; hits?: Array<{ label?: string; type?: string; detail?: string }>; unresolved?: Array<{ label?: string; reason?: string }> };
  } | null | undefined)?.familyFit;
  const dragonVeins = (mainResult?.details?.dragonVeins as any[]) || [];
  const waterDetails = mainResult?.details?.waterDetails as any;
  const fourSymbols = mainResult?.details?.fourSymbols as any;
  const scoreSummary = mainResult?.details?.scoreSummary as any;

  const title = extras.titleOverride ?? (type === 'yin' ? '阴宅风水分析报告' : '阳宅风水分析报告');

  let body = '';

  // 地图截图（X.2 图文混排）
  if (extras.mapImageDataUrl) {
    body += `<h2>分析地图</h2>
    <img src="${extras.mapImageDataUrl}" alt="分析地图" style="width:100%;border:1px solid #ddd;border-radius:6px" />`;
  }

  // 综合评分
  if (report?.overallScore !== undefined) {
    body += `<h2>综合评分</h2>
    <div style="text-align:center;font-size:36pt;font-weight:bold;color:${scoreColor(report.overallScore)}">
      ${report.overallScore}<span style="font-size:14pt;color:#666"> / 100</span>
    </div>`;
  }

  // 概览仪表盘（格局标签 + 吉凶计数，X.2）
  const anns = extras.annotations ?? [];
  if ((extras.patterns?.length ?? 0) > 0 || anns.length > 0) {
    body += '<h2>概览仪表盘</h2>';
    if (extras.patterns?.length) {
      body += '<div style="margin:6px 0">';
      extras.patterns.forEach(p => {
        const c = toneColor(p.tone);
        body += `<span style="display:inline-block;margin:2px 4px 2px 0;padding:2px 10px;border:1px solid ${c};border-radius:10px;color:${c};font-size:9pt">${escapeHtml(p.label)}</span>`;
      });
      body += '</div>';
    }
    if (anns.length > 0) {
      const sha = anns.filter(a => a.tone === 'inauspicious' || a.category === 'chongsha').length;
      const ji = anns.filter(a => a.tone === 'auspicious').length;
      body += `<p style="font-size:10pt">图上标注要素 <b>${anns.length}</b> 处，其中
        <b style="color:#16a34a">吉利 ${ji}</b> 处、<b style="color:#dc2626">凶煞 ${sha}</b> 处。</p>`;
    }
  }

  // B1039：水法四步（**传入即渲染**，不依赖穴位列表；判读提示，非实测水文）
    // B1039：水法四步（判读提示，来源为 DEM/要素几何推算；非实测，须实地复核）
    const waterText = (extras.waterMethodText ?? '').trim();
    if (waterText) {
      body += '<h2>水法四步</h2>';
      body += '<div class="hint">以下四步为水口关拦之判读提示（DEM 汇流与要素几何推算，非实测水文），实地须复核。</div>';
      body += `<pre class="water-steps">${waterText
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')}</pre>`;
    }

  // B1059：地形骨架判读（B1050-1053/1056 引擎侧摘要；仅阴宅；advisory-only）
  if (type === 'yin') {
    const sk = (mainResult?.details as any)?.terrainSkeleton as {
      ridgeCount?: number; valleyCount?: number; note?: string;
      dragonRidge?: { level: string; note: string } | null;
      waterValley?: { level: string; note: string } | null;
      dragonBearing?: { level: string; note: string } | null;
      waterValleyBearing?: { level: string; note: string } | null;
      siteDrainage?: { level: string; note: string } | null;
      trailRidge?: { level: string; note?: string } | null;
    } | null | undefined;
    if (sk) {
      const lvColor = (lv?: string) =>
        lv === '贴合' || lv === '同轴' ? '#16a34a' : lv === '基本贴合' || lv === '斜交' || lv === '侧临洼地' ? '#d97706' : '#dc2626';
      body += '<h2>地形骨架判读</h2>';
      body += '<div class="hint">DEM 山脊/山谷骨架与龙脉、真实水系的一致性推算判读（供参考不评分，非实测，须实地复核）。</div>';
      body += `<p style="font-size:10pt">${(sk.note ?? '').replace(/[*]{2}/g, '')}</p>`;
      for (const row of [
        ['龙脊对偶', sk.dragonRidge],
        ['水谷对偶', sk.waterValley],
        ['入首对偶', sk.dragonBearing],
        ['水口对偶', sk.waterValleyBearing],
        ['穴场排水', sk.siteDrainage],
        ['山径对偶', sk.trailRidge],
      ] as Array<[string, { level: string; note?: string; caveat?: string } | null | undefined]>) {
        const [label, item] = row;
        if (!item) continue;
        body += `<p style="font-size:10pt"><b style="color:${lvColor(item.level)}">${label}（${item.level}）：</b>` +
          `<span style="color:#555">${(item.note ?? item.caveat ?? '').replace(/[*]{2}/g, '')}</span></p>`;
      }
    }
      // B1087：开帐摘要行（引擎侧单一来源 dragonClassification.kaizhangSummary）
      const kzs = (mainResult?.details as any)?.dragonClassification?.kaizhangSummary as
        | { note: string } | null | undefined;
      if (kzs?.note) {
        body += `<p style="font-size:10pt"><b style="color:#d97706">开帐</b>　<span style="color:#555">${kzs.note.replace(/[*]{2}/g, '')}</span></p>`;
      }
      // B1088：过峡束气摘要行（同源分档 gorgeToken）
      const gzs = (mainResult?.details as any)?.dragonClassification?.gorgeSummary as
        | { note: string } | null | undefined;
      if (gzs?.note) {
        body += `<p style="font-size:10pt"><b style="color:#d97706">过峡束气</b>　<span style="color:#555">${gzs.note.replace(/[*]{2}/g, '')}</span></p>`;
      }
      // B1089：剥换摘要行
      const bhs = (mainResult?.details as any)?.dragonClassification?.bohuanSummary as
        | { note: string } | null | undefined;
      if (bhs?.note) {
        body += `<p style="font-size:10pt"><b style="color:#d97706">剥换</b>　<span style="color:#555">${bhs.note.replace(/[*]{2}/g, '')}</span></p>`;
      }
      // B1428：缠护重数摘要行（撼龙经「一重纒是一重关」）
      const chs = (mainResult?.details as any)?.dragonClassification?.chanhuSummary as
        | { note: string } | null | undefined;
      if (chs?.note) {
        body += `<p style="font-size:10pt"><b style="color:#d97706">缠护</b>　<span style="color:#555">${chs.note.replace(/[*]{2}/g, '')}</span></p>`;
      }
    /**
     * B5442 —— 龙真伪此前被写在 `if (sk)`（terrainSkeleton）内部：
     * terrainSkeleton 缺失时，即使 dragonAuthenticity 有值也不会打印。
     * 移到 `if (type==='yin')` 内、`if (sk)` 外；confidence null 也不出 NaN%。
     */
    // B2610：龙真伪联合裁断行（B2607 引擎产出；真 emerald/假 rose/存疑 amber 与面板同色系）
    const da = (mainResult?.details as any)?.dragonAuthenticity as
      | { verdict: string; confidence: number; evidence: string } | null | undefined;
    if (da?.verdict) {
      const daColor = da.verdict === '真' ? '#10b981' : da.verdict === '假' ? '#ef4444' : '#f59e0b';
      const daConf = Number(da.confidence);
      body += `<p style="font-size:10pt"><b style="color:${daColor}">龙真伪（${da.verdict} ${da.confidence != null && Number.isFinite(daConf) ? `${Math.round(daConf * 100)}%` : '置信未定'}）</b>　<span style="color:#555">${String(da.evidence ?? '').replace(/[*]{2}/g, '')}</span></p>`;
    }
  }

  /**
   * B4028 — **形法旁证**（B4019/B4020/B4022 的四个古籍判据进导出报告）。
   *
   * 缺口：这些判据此前只在 **2D 面板**（B4019/B4020/B4022）与 **3D**（B4027）里可见，
   * 而**导出报告**是交付物 —— 客户拿到的那份里没有。可见性的第三面。
   *
   * 口径：全部 advisory-only（不计分），标题与提示都写明"仅注记，宜实地核验"，
   * 与面板/3D 用同一组 `details` 字段（单一真源，不重算）。
   */
  if (type === 'yin') {
    const det = (mainResult?.details as any) ?? {};
    const wc = det.waterConfluenceXue as { count?: number; points?: { score?: number }[]; note?: string } | undefined;
    const tw = det.twoWatersEmbrace as { count?: number; items?: { confidence?: number }[]; note?: string } | undefined;
    const fm = det.flatlandMound as { count?: number; points?: { prominence?: number }[]; note?: string; demResolved?: boolean } | undefined;
    const fp = det.flatlandPitfalls as { count?: number; items?: { type?: string; severity?: string }[]; note?: string } | undefined;
    const rows: Array<[string, string]> = [];
    if (typeof wc?.count === 'number') {
      const top = joinWithNote(wc.points, 3, ' · ', (x) => `${Math.round(Number((x as any)?.score ?? 0))}分`);   // B4747
      rows.push(['水交则龙止', wc.count > 0 ? `检出 ${wc.count} 处交汇结穴候选${top ? `（前 3：${top}）` : ''}` : (wc.note ?? '未检出')]);
    }
    if (typeof tw?.count === 'number') {
      const conf = joinWithNote(tw.items, 2, ' · ', (x) => {
        const v = Number((x as any)?.confidence);
        return (x as any)?.confidence != null && Number.isFinite(v) ? `${Math.round(v * 100)}%` : '—';
      });   // B4747
      rows.push(['两水夹一脊', tw.count > 0 ? `检出 ${tw.count} 处夹脊龙脉候选${conf ? `（置信 ${conf}）` : ''}` : (tw.note ?? '未检出')]);
    }
    if (typeof fm?.count === 'number') {
      const prom = Number((fm.points ?? [])[0]?.prominence ?? 0);
      rows.push([
        '平中一突',
        (fm.count > 0 ? `检出 ${fm.count} 处微隆${prom > 0 ? `（最高 ${prom.toFixed(1)}m）` : ''}` : (fm.note ?? '未见'))
          + (fm.demResolved === false ? '；DEM 精度不足，仅供参考' : ''),
      ]);
    }
    if (typeof fp?.count === 'number') {
      const sev = joinWithNote(fp.items, 3, ' · ', (x) => `${(x as any)?.type ?? '未分类'}${(x as any)?.severity === 'high' ? '⚠' : ''}`);   // B4747
      rows.push(['形法忌避', fp.count > 0 ? `检出 ${fp.count} 项${sev ? `（${sev}）` : ''}` : (fp.note ?? '未见')]);
    }
    if (rows.length > 0) {
      body += '<h2>形法旁证</h2>';
      // 注意：hint 不经过 `replace(/[*]{2}/g, '')` ⇒ 这里**不许写 `**加粗**`**（会原样漏到 PDF 里）
      body += '<div class="hint">以下为《撼龙经》《葬书》形法判据的机读结果，仅作旁证、不参与评分；水系依赖 OSM 实测数据，缺数据时判据会退化，实地须复核。</div>';
      for (const [label, text] of rows) {
        body += `<p style="font-size:10pt"><b style="color:#0369a1">${label}</b>　<span style="color:#555">${escapeHtml(text).replace(/[*]{2}/g, '')}</span></p>`;
      }
    }
  }

  /**
   * B4032 — **数据可信度与水口关拦**（两个"决策级"字段进导出）。
   *
   * 起因（三面覆盖矩阵）：阴宅 `details` 56 个字段里 **43 个只有面板读**、3D 独占 0、导出独占 0
   * ⇒ 客户拿到的纸质/PDF 报告，信息量远少于界面。本批不追求全覆盖，只补两个**决策级**的：
   *   ① `veinDegradation`（降级说明）——**诚实边界必须进交付物**：合成地形/非 strict 重试若不写，
   *      客户会以为那份龙脉是真测出来的；
   *   ② `waterGateInfo`（水口关拦）—— 形法核心判据（「水口不通，富贵难容」），此前只在界面。
   */
  if (type === 'yin') {
    const vd = (mainResult?.details as any)?.veinDegradation as
      | { level?: string; causes?: string[]; actions?: string[]; realVeinCount?: number; syntheticOnly?: boolean }
      | null | undefined;
    if (vd && (vd.level || (vd.causes ?? []).length > 0 || vd.syntheticOnly)) {
      const lv = String(vd.level ?? '');
      // 等级是 `ok | degraded | fallback`（vein_contract.ts）—— **不要直接把英文码印到客户报告里**
      const lvText = lv === 'ok' ? '正常（无降级）' : lv === 'degraded' ? '降级（数据精度不足）' : lv === 'fallback' ? '兜底（仅参考脉）' : '未标注';
      const tone = lv === 'ok' ? '#16a34a' : lv === 'fallback' ? '#dc2626' : '#d97706';
      body += '<h2>数据可信度</h2>';
      body += `<p style="font-size:10pt"><b style="color:${tone}">龙脉数据：${lvText}</b>　` +
        `<span style="color:#555">真实龙脉 ${Number(vd.realVeinCount ?? 0)} 条${vd.syntheticOnly ? '；仅存合成参考脉（不判定主龙）' : ''}</span></p>`;
      for (const c of (vd.causes ?? []).slice(0, EXPORT_FULL_CAP)) {   // trunc-ok: 龙脉退化原因最多 5 条（引擎产出上限）
        body += `<p style="font-size:9pt;color:#92400e">· ${escapeHtml(c).replace(/[*]{2}/g, '')}</p>`;
      }
      /**
       * B5030 —— 上限 **3 → 5**：实测 fallback 档（合成 DEM）会产出 **4 条**建议，
       * 旧上限 3 会**静默丢掉第 4 条**（"结合实地勘察…"），违反 B4571「截断必须可见」。
       * 现与 `causes` 同为 5，超过 5 时明写"共 N 条"。
       */
      for (const a of (vd.actions ?? []).slice(0, EXPORT_FULL_CAP)) {   // trunc-ok: 龙脉建议最多 5 条（与 causes 同口径；超出时下方给"共 N 条"）
        body += `<p style="font-size:9pt;color:#1d4ed8">→ ${escapeHtml(a).replace(/[*]{2}/g, '')}</p>`;
      }
      // B5030：真的超限时才提示"共 N 条"（不超限不加噪音）
      {
        const totalActions = (vd.actions ?? []).length;
        const totalCauses = (vd.causes ?? []).length;
        const notes: string[] = [];
        // B5597：导出全量（只有超安全阀才写"列前"）
        if (totalActions > EXPORT_FULL_CAP) notes.push(`处置建议共 ${totalActions} 条，列前 ${EXPORT_FULL_CAP} 条`);
        if (totalCauses > EXPORT_FULL_CAP) notes.push(`降级原因共 ${totalCauses} 条，列前 ${EXPORT_FULL_CAP} 条`);
        if (notes.length) body += `<p style="font-size:8.5pt;color:#6b7280">（${notes.join('；')}）</p>`;
      }
    }

    /**
     * B4035 — **砂法摘要 + 水局裁断**（A 档 backlog 第 3 项，但**不新造口径**）。
     *
     * 「龙/砂/水各摘 1–2 条最强判据」这句话里「最强」是个危险词 —— 自己定一个"最强"就是**无据口径**。
     * 所以这里直接用引擎**已有的分档字段**：
     *   - 砂：`extendedSands.sands[].tone`（auspicious / inauspicious / neutral，引擎判的）；
     *   - 水：`waterExtended.waterJu`（五大水局 朝/顺/横/聚/旱 + tone + verdict + evidence）。
     * 本块只做**按 tone 分组 + 每档最多 3 条**的呈现，不排序、不打分、不选"最强"。
     */
    {
      const sands = ((mainResult?.details as any)?.extendedSands?.sands ?? []) as Array<{
        name?: string; direction?: string; tone?: string; confidence?: number; description?: string;
      }>;
      const ju = ((mainResult?.details as any)?.waterExtended?.waterJu ?? null) as
        | { ju?: string; tone?: string; verdict?: string; evidence?: string; confidence?: number; tianxin?: boolean }
        | null;
      const juTone = ju?.tone === 'auspicious' ? '#16a34a' : ju?.tone === 'inauspicious' ? '#dc2626' : ju?.tone === 'warning' ? '#d97706' : '#475569';
      const hasSands = sands.length > 0;
      if (hasSands || ju) {
        body += '<h2>砂水裁断</h2>';
        body += '<div class="hint">砂按引擎既有吉凶档分组（每档最多 3 条）；水为「五大水局」裁断。均为 DEM 几何推算，实地须核验。</div>';
      }
      if (ju?.ju) {
        body += `<p style="font-size:10pt"><b style="color:${juTone}">水局：${escapeHtml(String(ju.ju))}</b>　` +
          `<span style="color:#555">${escapeHtml(String(ju.verdict ?? '')).replace(/[*]{2}/g, '')}` +
          `${ju.tianxin ? '（天心严格义：面状水体在朝向 ±45° 前扇区）' : ''}</span></p>`;
        if (ju.evidence) {
          body += `<p style="font-size:9pt;color:#6b7280">依据：${escapeHtml(String(ju.evidence)).replace(/[*]{2}/g, '').slice(0, 220)}</p>`;
        }
      }
      if (hasSands) {
        const groups: Array<[string, string, (x: { tone?: string }) => boolean]> = [
          ['吉砂', '#16a34a', (x) => x.tone === 'auspicious'],
          ['凶砂', '#dc2626', (x) => x.tone === 'inauspicious'],
          ['中性/待考', '#6b7280', (x) => x.tone !== 'auspicious' && x.tone !== 'inauspicious'],
        ];
        for (const [label, color, pred] of groups) {
          const list = sands.filter(pred);
          if (list.length === 0) continue;
          const shown = list.slice(0, 3)   // trunc-ok: 推演水系说明只列前 3 条（摘要）
            .map((x) => `${escapeHtml(String(x.name ?? '未命名'))}${x.direction ? `（${escapeHtml(String(x.direction))}）` : ''}`)
            .join(' · ');
          body += `<p style="font-size:10pt"><b style="color:${color}">${label} ${list.length} 项</b>　` +
            `<span style="color:#555">${shown}${list.length > 3 ? ` …（另 ${list.length - 3} 项）` : ''}</span></p>`;
        }
      }
    }

    /**
     * B5499 — **卫星/影像交叉校验只在面板**：`satelliteWaterCross` / `buildingCoverageCross` /
     * `satelliteVegetationCross` 导出零命中；不可用时必须明写「跳过」，不能让读者以为已交叉验证。
     */
    if (type === 'yin') {
      const wcx = (mainResult?.details as any)?.satelliteWaterCross as { status?: string; ndwiMedian?: number; ndwiWaterRatio?: number; osmWaterCount?: number; note?: string } | undefined;
      const bcx = (mainResult?.details as any)?.buildingCoverageCross as { status?: string; imageBuiltRatio?: number; osmBuildingCount?: number; note?: string; needsManualCheck?: boolean } | undefined;
      const vcx = (mainResult?.details as any)?.satelliteVegetationCross as { status?: string; ndviMedian?: number; barrenRatio?: number; note?: string } | undefined;
      if (wcx || bcx || vcx) {
        const st = (x?: string) => (x === 'available' ? '可用' : x === 'partial' ? '部分可用' : x === 'unavailable' ? '不可用' : (x || '未定'));
        const lines: string[] = [];
        if (wcx) {
          const nums = [
            Number.isFinite(Number(wcx.ndwiMedian)) ? `NDWI 中位 ${Number(wcx.ndwiMedian).toFixed(3)}` : '',
            Number.isFinite(Number(wcx.ndwiWaterRatio)) ? `水体占比 ${Math.round(Number(wcx.ndwiWaterRatio) * 100)}%` : '',
            Number.isFinite(Number(wcx.osmWaterCount)) ? `OSM 水体 ${Math.round(Number(wcx.osmWaterCount))} 处` : '',
          ].filter(Boolean).join(' · ');
          lines.push(`<b>水体交叉</b>：${st(wcx.status)}${nums ? `（${nums}）` : ''}${wcx.note ? `　${escapeHtml(wcx.note)}` : ''}`);
        }
        if (bcx) {
          const nums = [
            Number.isFinite(Number(bcx.imageBuiltRatio)) ? `影像建成占比 ${Math.round(Number(bcx.imageBuiltRatio) * 100)}%` : '',
            Number.isFinite(Number(bcx.osmBuildingCount)) ? `OSM 建筑 ${Math.round(Number(bcx.osmBuildingCount))} 处` : '',
          ].filter(Boolean).join(' · ');
          lines.push(`<b>建筑覆盖交叉</b>：${st(bcx.status)}${nums ? `（${nums}）` : ''}${bcx.note ? `　${escapeHtml(bcx.note)}` : ''}${bcx.needsManualCheck ? '　<b style="color:#d97706">需人工核对</b>' : ''}`);
        }
        if (vcx) {
          const nums = [
            Number.isFinite(Number(vcx.ndviMedian)) ? `NDVI 中位 ${Number(vcx.ndviMedian).toFixed(3)}` : '',
            Number.isFinite(Number(vcx.barrenRatio)) ? `裸地占比 ${Math.round(Number(vcx.barrenRatio) * 100)}%` : '',
          ].filter(Boolean).join(' · ');
          lines.push(`<b>植被交叉</b>：${st(vcx.status)}${nums ? `（${nums}）` : ''}${vcx.note ? `　${escapeHtml(vcx.note)}` : ''}`);
        }
        if (lines.length) {
          body += '<h2>交叉校验（卫星/影像）</h2>';
          body += `<div style="font-size:10pt;line-height:1.7">${lines.map((l) => `<p style="margin:3px 0">${l}</p>`).join('')}</div>`;
        }
      }
    }

    /**
     * B5477 — **waterExtended 的四个子块只活在面板**（天门地户 / 九曲水 / 峡序合襟 / 城墙水形态）。
     * 导出此前只搬了 `waterJu`（五大水局）与砂的分档摘要，水形细节全缺；这里只搬引擎字段，不新造判据。
     */
    const wExt = (mainResult?.details as any)?.waterExtended as {
      tianmenDihu?: { tianmenOpenness?: number; dihuClosure?: number; tianmenOpen?: boolean; dihuClosed?: boolean; description?: string } | null;
      jiuqu?: { description?: string } | null;
      xiaxuHejin?: { description?: string } | null;
      cityForms?: Array<{ result?: { form?: string; tone?: string; bendCount?: number; avgTurnAngle?: number; confidence?: number; description?: string } }>;
    } | undefined;
    {
      const numOr = (v: unknown, suffix = '') => (Number.isFinite(Number(v)) ? `${Math.round(Number(v))}${suffix}` : '—');
      const toneCn = (t?: string) => (t === 'auspicious' ? '吉' : t === 'inauspicious' ? '凶' : t === 'warning' ? '提示' : '中');
      const td = wExt?.tianmenDihu;
      if (td) {
        body += '<h2>天门地户</h2>';
        body += `<p style="font-size:10pt">天门开阔度 <b>${numOr(td.tianmenOpenness)}</b> · 地户关闭度 <b>${numOr(td.dihuClosure)}</b>`
          + `${td.tianmenOpen === true ? ' · 天门开' : td.tianmenOpen === false ? ' · 天门闭' : ''}`
          + `${td.dihuClosed === true ? ' · 地户闭' : td.dihuClosed === false ? ' · 地户疏' : ''}</p>`;
        if (td.description) body += `<p style="font-size:9pt;color:#555">${escapeHtml(td.description)}</p>`;
      }
      if (wExt?.jiuqu?.description) {
        body += '<h2>九曲水</h2>';
        body += `<p style="font-size:10pt;color:#555">${escapeHtml(wExt.jiuqu.description)}</p>`;
      }
      if (wExt?.xiaxuHejin?.description) {
        body += '<h2>峡序合襟</h2>';
        body += `<p style="font-size:10pt;color:#555">${escapeHtml(wExt.xiaxuHejin.description)}</p>`;
      }
      const cities = (wExt?.cityForms ?? []).filter((c) => c?.result?.form);
      if (cities.length) {
        const shown = cities.slice(0, EXPORT_FULL_CAP);   // B5597：全量
        const rows = shown.map((c, i) => {
          const r = c.result ?? {};
          const conf = Number.isFinite(Number(r.confidence)) ? `${Math.round(Number(r.confidence) * 100)}%` : '—';
          return `${i + 1}. ${escapeHtml(String(r.form ?? '—'))}（${toneCn(r.tone)}）`
            + `${Number.isFinite(Number(r.bendCount)) ? ` · 弯曲 ${Math.round(Number(r.bendCount))}` : ''}`
            + `${Number.isFinite(Number(r.avgTurnAngle)) ? ` · 均转 ${Math.round(Number(r.avgTurnAngle))}°` : ''}`
            + ` · 置信 ${conf}`;
        });
        body += `<h2>城墙水形态（共 ${cities.length} 条）</h2>`;
        body += `<p style="font-size:9pt;color:#555;line-height:1.6">${rows.join('；')}`
          + `${cities.length > shown.length ? ` …（共 ${cities.length} 条，列前 ${shown.length}）` : ''}</p>`;
      }
    }

    /**
     * B4034 — **A 档补两个客户结论字段**（分诊表 A 档 backlog 的第 1、2 项）：
     * ① 「坐 X 向 Y」：导出此前只有穴位列表里的「向」列，**坐**只在面板可见；
     * ② 乐山/鬼山有无：穴后辅弼（《葬书》「乐山者，穴后之山也」），一行即可表达。
     *
     * 数据来源与面板同一份 `details.sitting` / `bestPoints[0].leShan|guiShan`（不重算）。
     */
    const sittingName = String((mainResult?.details as any)?.sitting ?? '').trim();
    const facingName = String((mainResult?.details as any)?.facing ?? '').trim();
    const bp0 = (bestPoints?.[0] ?? {}) as {
      leShan?: { found?: boolean; height?: number; distance?: number };
      guiShan?: { found?: boolean; height?: number; distance?: number };
    };
    {
      const parts: string[] = [];
      if (sittingName || facingName) {
        parts.push(`<b style="color:#0369a1">坐${escapeHtml(sittingName || '（未解析）')} 向${escapeHtml(facingName || '（未解析）')}</b>`);
      }
      const ls = bp0.leShan, gs = bp0.guiShan;
      // B5473：`?? 0` 会把「缺字段」写成「高 0m」（伪造零点），也兜不住 NaN。
      const mOr = (v: unknown) => (Number.isFinite(Number(v)) ? `${Math.round(Number(v))}m` : '—m');
      // B5476：面板「朝案关系」卡有朝山/案山，导出此前完全没有这两行（内容不齐）。
      const fmtMt = (mt: { shape?: string; distance?: number } | undefined, label: string) => {
        if (!mt) return;
        const shape = String(mt.shape ?? '').trim();
        parts.push(`<span style="color:#555">${label}：${shape ? escapeHtml(shape) : '有'}（距 ${mOr(mt.distance)}）</span>`);
      };
      fmtMt((bp0 as any).features?.facingMountain, '朝山');
      fmtMt((bp0 as any).features?.tableMountain, '案山');
      if (ls) {
        parts.push(`<span style="color:#555">乐山：${ls.found ? `有（高 ${mOr(ls.height)} · 距 ${mOr(ls.distance)}）` : '无'}</span>`);
      }
      if (gs) {
        parts.push(`<span style="color:#555">鬼山：${gs.found ? `有（高 ${mOr(gs.height)} · 距 ${mOr(gs.distance)}）` : '无'}</span>`);
      }
      // B5481：未找到时引擎给了原因（quality/severity/description/reason），导出此前整行消失 ⇒
      // 读者分不清「没有乐山」与「没分析」。面板已展示原因，这里同源补上。
      const lsd = (bp0 as any).leShanDetail ?? (mainResult?.details as any)?.leShanDetail;
      const gsd = (bp0 as any).guiShanDetail ?? (mainResult?.details as any)?.guiShanDetail;
      const negReason = (d: any) => String(d?.description ?? d?.quality ?? d?.severity ?? d?.reason ?? '').trim();
      if (!ls && lsd && lsd.found === false) {
        const why = negReason(lsd);
        parts.push(`<span style="color:#555">乐山：未识别${why ? `（${escapeHtml(why)}）` : ''}</span>`);
      }
      if (!gs && gsd && gsd.found === false) {
        const why = negReason(gsd);
        parts.push(`<span style="color:#555">鬼山：未识别${why ? `（${escapeHtml(why)}）` : ''}</span>`);
      }
      if (parts.length > 0) {
        body += '<h2>坐向与辅弼</h2>';
        body += `<p style="font-size:10pt">${parts.join('　')}</p>`;
      }
    }

    /**
     * B5479 — `details.wuxingValidation`（主穴五行/三元龙校验）此前在导出零命中：
     * 面板有卡、`report_section_content` 有实现，打印链只字未提。点级兜底与面板一致。
     */
    {
      const wvTop = (mainResult?.details as any)?.wuxingValidation as Record<string, unknown> | undefined;
      const wvPoint = (bestPoints?.[0] as any)?.wuxingValidation as Record<string, unknown> | undefined;
      const wv = wvTop ?? wvPoint;
      if (wv) {
        const sv = (k: string) => (wv[k] == null ? '' : String(wv[k]));
        const adj = Number(wv.scoreAdjustment);
        const rows = [
          ['坐山', sv('sittingMountain')],
          ['朝向', sv('facingMountain')],
          ['五行关系', sv('relation')],
          ['坐山五行', sv('sittingWuxing')],
          ['朝向五行', sv('facingWuxing')],
          ['三元龙', sv('sittingYuan') && sv('facingYuan') ? `${sv('sittingYuan')} / ${sv('facingYuan')}` : ''],
          ['出卦', wv.isChuGua === true ? '是' : wv.isChuGua === false ? '否' : ''],
          ['评分调整', Number.isFinite(adj) ? `${adj > 0 ? '+' : ''}${adj}` : ''],
          ['说明', sv('notes')],
        ].filter(([, v]) => v !== '');
        if (rows.length) {
          body += '<h2>主穴五行校验</h2>';
          body += `<div style="font-size:10pt;line-height:1.7">${rows.map(([k, v]) => `<p style="margin:3px 0"><b>${escapeHtml(k)}</b>：${escapeHtml(String(v))}</p>`).join('')}</div>`;
        }
      }
    }

    /**
     * B5484 — **禄马贵人与旺相只活在面板**：`details.luMaGuiRen` / `details.wangXiang` 导出零命中。
     * 面板写「禄寅·马申·贵丑·未」，导出没有任何理气方位参考；这里只搬引擎字段。
     */
    if (type === 'yin') {
      const lmg = (mainResult?.details as any)?.luMaGuiRen as {
        lu?: { diZhi?: string; isAuspicious?: boolean; description?: string } | null;
        ma?: { diZhi?: string; isAuspicious?: boolean; description?: string } | null;
        guiRen?: Array<{ diZhi?: string; description?: string }> | null;
        luMaGuiRenScore?: number;
      } | undefined;
      const wx = (mainResult?.details as any)?.wangXiang as {
        type?: string; sittingWang?: boolean; facingWang?: boolean; currentYun?: number;
        wangStar?: string; shengStar?: string; score?: number; description?: string;
      } | undefined;
      const lines: string[] = [];
      if (lmg) {
        const parts: string[] = [];
        if (lmg.lu?.diZhi) parts.push(`禄 ${escapeHtml(String(lmg.lu.diZhi))}方（${lmg.lu.isAuspicious ? '得水' : '未得水'}）`);
        if (lmg.ma?.diZhi) parts.push(`马 ${escapeHtml(String(lmg.ma.diZhi))}方（${lmg.ma.isAuspicious ? '得水' : '未得水'}）`);
        const gui = (lmg.guiRen ?? []).filter((g) => g?.diZhi).map((g) => escapeHtml(String(g.diZhi)));
        if (gui.length) parts.push(`贵人 ${gui.join('·')}方`);
        if (parts.length) {
          lines.push(`<b>禄马贵人</b>：${parts.join(' · ')}`
            + `${Number.isFinite(Number(lmg.luMaGuiRenScore)) ? `（评分 ${Math.round(Number(lmg.luMaGuiRenScore))}）` : ''}`);
        }
      }
      const sh = (mainResult?.details as any)?.sanheComprehensive as {
        score?: number; notes?: string; sanheScore?: number;
      } | undefined;
      if (sh && (Number.isFinite(Number(sh.score)) || String(sh.notes ?? '').trim())) {
        const scoreTxt = Number.isFinite(Number(sh.score)) ? `${Math.round(Number(sh.score))}分` : '—分';
        const sanheTxt = Number.isFinite(Number(sh.sanheScore)) ? `（三合水法 ${Math.round(Number(sh.sanheScore))} 分）` : '';
        const note = String(sh.notes ?? '').trim();
        lines.push(`<b>三合取吉</b>：${scoreTxt}${sanheTxt}${note ? ` · ${escapeHtml(note)}` : ''}`);
      }
      if (wx) {
        const bits: string[] = [];
        if (wx.type) bits.push(escapeHtml(String(wx.type)));
        if (Number.isFinite(Number(wx.currentYun))) bits.push(`${Math.round(Number(wx.currentYun))}运`);
        if (wx.wangStar) bits.push(`旺星 ${escapeHtml(String(wx.wangStar))}`);
        if (wx.shengStar) bits.push(`生气 ${escapeHtml(String(wx.shengStar))}`);
        if (Number.isFinite(Number(wx.score))) bits.push(`评分 ${Math.round(Number(wx.score))}`);
        if (bits.length) lines.push(`<b>旺相</b>：${bits.join(' · ')}`);
      }
      if (lines.length) {
        body += '<h2>理气参考</h2>';
        body += `<div style="font-size:10pt;line-height:1.7">${lines.map((l) => `<p style="margin:3px 0">${l}</p>`).join('')}</div>`;
      }
    }

    /**
     * B4033 — 补两个**诚实边界**字段（分诊表 B 档，见 `docs/阴宅details导出分诊_20261108.md`）：
     * ① `osmDegraded`：OSM 水系/道路没拿到时不写，客户会以为水法判据是**实测**的；
     * ② `satelliteIndex`：卫星指数是否可用（NDWI/NDVI 可能因上游冷却/无数据而缺失），
     *    影响「水体/植被」类判据的可信度 —— 只写**状态摘要**，不写明细。
     */
    /**
     * B4043c — **地形判定依据 + DEM 是否合成**（诚实化）。
     *
     * 现场：`terrainRelief` 六地块完全相同（`centerStd 64.75`）⇒ 因为 DEM 拉取超时全走合成地形，
     * 而合成地形是固定的 100×100 高斯山包。报告里必须同时写清"判山龙的依据"与"地形是合成的"，
     * 否则读者会把"山龙 62 分"当成对真实地形的判断。
     */
    const tr = (mainResult?.details as any)?.terrainRelief as
      | { centerStdDev?: number; effStdDev?: number; robustRelief?: number; p50?: number; verdict?: string; samples?: number }
      | null | undefined;
    const demMeta = (mainResult?.details as any)?.dem?.metadata as
      | { synthetic?: boolean; source?: string; warning?: string; actualResolution?: number; validRate?: number }
      | null | undefined;
    // B4045b：真实 DEM 的源码也要能独立成块（此前只有 `synthetic` 或 `terrainRelief` 才渲染）
    if (tr || demMeta?.synthetic || demMeta?.source) {
      const parts: string[] = [];
      if (demMeta?.synthetic) {
        /** B5334：引擎 warning 带 `bbox`/`/api/analyze` 等实现细节，纸面只写"为什么是合成" */
        parts.push('<b style="color:#dc2626">DEM 为合成地形</b>（本次分析未取到真实高程数据，已用合成地形；仅供演示，不可替代测绘数据）');
      } else if (demMeta?.source) {
        /**
         * B4045b — **真实 DEM 的源也要写**（B4044 的教训：报告不写数据来源，读者无法判断精度量级）。
         * terrarium z13 ≈ 19m/px、copernicus GLO-30 ≈ 30m、open-meteo 90m —— 差一个档位。
         */
        parts.push(`<span style="color:#555">DEM 源：<b>${escapeHtml(String(demMeta.source))}</b>`
          + `${Number.isFinite(Number(demMeta.actualResolution)) ? `（${Math.round(Number(demMeta.actualResolution))}m）` : ''}`
          + `${Number.isFinite(Number(demMeta.validRate)) ? `，有效率 ${(Number(demMeta.validRate) * 100).toFixed(0)}%` : ''}</span>`);
      }
      if (tr) {
        const tf = (v: unknown, digits: number) => Number.isFinite(Number(v)) ? Number(v).toFixed(digits) : '—';
        parts.push(
          `<span style="color:#555">地形判据：中心区高程标准差 ${tf(tr.centerStdDev ?? tr.effStdDev, 1)}m`
          + `（&gt;50 判山龙 / &gt;10 判丘陵 / 否则平原）⇒ <b>${escapeHtml(TERRAIN_TERM_CN[String(tr.verdict ?? (report as any)?.terrainType ?? '')] ?? String(tr.verdict ?? (report as any)?.terrainType ?? '?'))}</b>`
          + `；高程中位 ${tf(tr.p50, 0)}m，高程起伏（95%−5%分位） ${tf(tr.robustRelief, 0)}m，样本 ${tf(tr.samples, 0)}</span>`,
        );
      }
      body += '<h2>地形依据</h2>';
      for (const line of parts) body += `<p style="font-size:10pt">${line}</p>`;
    }

    const osmDeg = (mainResult?.details as any)?.osmDegraded as boolean | undefined;
    const osmDetail = String((mainResult?.details as any)?.osmDegradedDetail ?? '');
    const sat = (mainResult?.details as any)?.satelliteIndex as
      | { available?: boolean; cooldownUntil?: number; skipped?: number; lastReason?: string; ndwi?: unknown; ndvi?: unknown }
      | null | undefined;
    const satAvailable = sat ? sat.available !== false : undefined;
    if (osmDeg === true || sat) {
      body += '<h2>数据边界</h2>';
      if (osmDeg === true) {
        /**
         * B5495 —— 面板 B4211 修过「只失败桥塔时不许说水系/道路没抓到」，
         * 导出仍硬编码「水系/道路未取到」⇒ 失败范围被放大。这里按 `osmFailedParts` 分写。
         */
        const failed = Array.isArray((mainResult?.details as any)?.osmFailedParts)
          ? Array.from(new Set(((mainResult?.details as any).osmFailedParts as unknown[]).map((x) => String(x ?? '').trim()).filter(Boolean)))
          : [];
        const critical = failed.length === 0 || failed.some((p) => p.includes('水系') || p.includes('道路'));
        const scope = failed.length ? `失败部件：${escapeHtml(failed.join('、'))}` : '水系/道路未取到';
        body += '<p style="font-size:10pt"><b style="color:#dc2626">OSM 实测数据缺失</b>　' +
          `<span style="color:#555">${scope}（${escapeHtml(osmDetail || '原因未记录')}）` +
          (critical
            ? '，相关形法判据基于 DEM 推演，<b>非实测</b>，须实地核验。</span></p>'
            : '；未取到部分不作实测使用，其余部件不受影响。</span></p>');
      }
      if (sat) {
        const text = satAvailable === false
          ? `卫星指数不可用${sat.lastReason ? `（${escapeHtml(String(sat.lastReason)).slice(0, 60)}）` : ''}，水体/植被类判据未参与`
          : '卫星指数可用（NDWI 水体 / NDVI 植被已参与水体与植被判据）';
        body += `<p style="font-size:10pt"><b style="color:${satAvailable === false ? '#d97706' : '#16a34a'}">卫星指数</b>　` +
          `<span style="color:#555">${text}</span></p>`;
      }
    }

    const wg = (mainResult?.details as any)?.waterGateInfo as
      | { isLocked?: boolean; lockLevel?: 'full' | 'half' | 'none'; width?: number; leftHeight?: number; rightHeight?: number }
      | null | undefined;
    if (wg) {
      /**
       * B4055 — **"水口宽 0m / 夹护 0m" 不是"不关"，是"没算出来"**（B3863/B3875 同族：缺数据给凶）。
       *
       * 实测（2026-11-08，真实地块）：报告写「**不关（宜补）**　水口宽 0m · 左右夹护 0m / 0m」——
       * 三个维度全 0 说明 `findWaterGate` 没定位到水口，而 `lockLevel==='none'` 被当成"不关"的确定结论。
       */
      // B5474：`?? 0` 会把「单个字段缺失」印成「宽 0m」。逐字段判，只决定"是否判过"，不伪造 0。
      const wgWidth = Number(wg.width);
      const wgL = Number(wg.leftHeight);
      const wgR = Number(wg.rightHeight);
      const wgResolved = wgWidth > 0 || wgL > 0 || wgR > 0;
      const wgM = (v: number) => (Number.isFinite(v) && v > 0 ? `${v.toFixed(0)}m` : '—m');
      if (!wgResolved) {
        body += '<h2>水口关拦</h2>';
        body += '<p style="font-size:10pt"><b style="color:#6b7280">未判定</b>　'
          + '<span style="color:#555">未定位到水口（宽度与左右夹护均无数据），本条不作吉凶裁断；宜结合实地辨认去水口后复核。</span></p>';
      } else {
        const lvText = wg.lockLevel === 'full' ? '全关（吉）' : wg.lockLevel === 'half' ? '半关（可）' : wg.lockLevel === 'none' ? '不关（宜补）' : '未判定';
        const tone = wg.lockLevel === 'full' ? '#16a34a' : wg.lockLevel === 'half' ? '#d97706' : '#dc2626';
        body += '<h2>水口关拦</h2>';
        body += `<p style="font-size:10pt"><b style="color:${tone}">${lvText}</b>　<span style="color:#555">` +
          `水口宽 ${wgM(wgWidth)} · 左右夹护 ${wgM(wgL)} / ${wgM(wgR)}` +
          `（DEM 推算，宜实地核验）</span></p>`;
      }
    }
  }

  /**
   * B5502 — **明堂几何只在面板**：`details.mingTang`（面积/内外/形状/开阔度/平均坡度）导出零命中。
   */
  if (type === 'yin') {
    const mt = (mainResult?.details as any)?.mingTang as {
      area?: number; innerArea?: number; outerArea?: number; shape?: string; openness?: number; slopeAvg?: number;
    } | undefined;
    if (mt) {
      const wan = (v: unknown) => (Number.isFinite(Number(v)) ? `${(Number(v) / 10000).toFixed(1)}万㎡` : '—');
      const bits = [
        `面积 ${wan(mt.area)}`,
        Number.isFinite(Number(mt.innerArea)) ? `内 ${wan(mt.innerArea)}` : '',
        Number.isFinite(Number(mt.outerArea)) ? `外 ${wan(mt.outerArea)}` : '',
        mt.shape ? `形状 ${escapeHtml(String(mt.shape))}` : '',
        Number.isFinite(Number(mt.openness)) ? `开阔度 ${Math.round(Number(mt.openness))}%` : '',
        Number.isFinite(Number(mt.slopeAvg)) ? `平均坡度 ${Number(mt.slopeAvg).toFixed(1)}°` : '',
      ].filter(Boolean);
      body += '<h2>明堂</h2>';
      body += `<p style="font-size:10pt">${bits.join(' · ')}</p>`;
    }
  }

  /**
   * B5480 — **穴情证佐只活在面板**（`details.veinStandard.xueQing`：天心十道 / 毡唇 / 明堂聚气 / 分金）。
   * 导出此前 `rg '穴情|天心|毡唇|分金'` 0 命中，读者只有一张候选穴分数表，看不到「穴是否成立」的证佐。
   * 只搬引擎字段；数值非有限一律 `—`，不伪造。
   */
  if (type === 'yin') {
    const xq = (mainResult?.details as any)?.veinStandard?.xueQing as {
      tianxin?: { present?: boolean; uniformity?: number; evidence?: string[] } | null;
      zhanChun?: { present?: boolean; lengthM?: number; flatness?: number; hasLipEdge?: boolean; evidence?: string } | null;
      qiGather?: { value?: number; enclosure?: number } | null;
      fenJin?: { mountain?: string; fenjin120?: { label?: string }; nearBoundary?: boolean } | null;
    } | undefined;
    if (xq) {
      const lines: string[] = [];
      if (xq.tianxin) {
        const tx = xq.tianxin;
        const uni = Number(tx.uniformity);
        lines.push(`<b>天心十道</b>：${tx.present ? '四向齐备' : Number.isFinite(uni) ? `${Math.round(uni * 4)}/4 向` : '四向未定'}`);
      }
      if (xq.zhanChun) {
        const zc = xq.zhanChun;
        const len = Number(zc.lengthM);
        lines.push(`<b>毡唇</b>：${zc.present ? `${Number.isFinite(len) ? `${Math.round(len)}m ` : ''}缓降平台${zc.hasLipEdge ? '·临田收唇' : ''}` : '不明（《人子须知》所忌）'}`);
      }
      if (xq.qiGather) {
        const q = Number(xq.qiGather.value);
        const enc = Number(xq.qiGather.enclosure);
        lines.push(`<b>明堂聚气</b>：${Number.isFinite(q) ? `${Math.round(q)}/100` : '—/100'}`
          + `${Number.isFinite(enc) ? `（四象封闭 ${Math.round(enc * 100)}%）` : '（四象封闭 —）'}`);
      }
      if (xq.fenJin) {
        const fj = xq.fenJin;
        const label = fj.fenjin120?.label;
        lines.push(`<b>分金透出</b>：${escapeHtml(String(fj.mountain ?? '—'))}山${label ? `·${escapeHtml(String(label))}` : ''}${fj.nearBoundary ? '（近山界空亡）' : ''}`);
      }
      if (lines.length) {
        body += '<h2>穴情证佐</h2>';
        body += `<div style="font-size:10pt;line-height:1.7">${lines.map((l) => `<p style="margin:3px 0">${l}</p>`).join('')}</div>`;
      }
    }
  }

  /**
   * B5482 — **候选筛选过程只活在面板**：`xueFilterStats`（total/kept/noVeinProximity/cappedFrom/evaluated/synthSkip）
   * 导出此前零命中，读者只看到最终 N 个候选，不知道剔了多少、是否抽样。
   */
  if (type === 'yin') {
    const xf = (mainResult?.details as any)?.xueFilterStats as {
      total?: number; kept?: number; noVeinProximity?: number;
      cappedFrom?: number; evaluated?: number; synthSkip?: boolean;
    } | undefined;
    if (xf && Number.isFinite(Number(xf.kept))) {
      const total = Number(xf.total);
      const kept = Number(xf.kept);
      // B5507：`candidateCount` 是筛前原始候选，`xueFilterStats.kept` 是评估后保留；两者不同时必须都写。
      const rawCount = Number((mainResult?.details as any)?.candidateCount);
      const parts = [`候选 ${Math.round(kept)}${Number.isFinite(total) && total !== kept ? `/${Math.round(total)}` : ''} 个`];
      if (Number.isFinite(rawCount) && rawCount > 0 && rawCount !== kept && rawCount !== total) {
        parts.unshift(`原始候选 ${Math.round(rawCount)}`);
      }
      if (Number(xf.noVeinProximity) > 0) parts.push(`剔除远脉 ${Math.round(Number(xf.noVeinProximity))}`);
      if (Number.isFinite(Number(xf.cappedFrom)) && Number.isFinite(Number(xf.evaluated))) {
        parts.push(`范围过大已抽样评估 ${Math.round(Number(xf.evaluated))}/${Math.round(Number(xf.cappedFrom))}`);
      }
      if (xf.synthSkip) parts.push('合成脉兜底跳过邻近剔除');
      body += '<h2>候选筛选</h2>';
      body += `<p style="font-size:10pt;color:#555">${parts.map((x) => escapeHtml(x)).join(' · ')}</p>`;
    }
  }

  /**
   * B5491 — **评分古籍判据只活在面板**：`ancientScoringCriteria`（龙/砂/水/穴/向 的
   * description + 古籍 references）导出零命中；客户只看到分数，看不到「为什么这样评」。
   */
  if (type === 'yin') {
    type ACKey = 'dragon' | 'sand' | 'water' | 'xue' | 'facing';
    const ac = (mainResult?.details as any)?.ancientScoringCriteria as
      Record<ACKey, { description?: string; references?: string[] } | undefined> | undefined;
    const labels: Array<[ACKey, string]> = [['dragon', '龙'], ['sand', '砂'], ['water', '水'], ['xue', '穴'], ['facing', '向']];
    if (ac) {
      const lines: string[] = [];
      for (const [k, label] of labels) {
        const c = ac[k];
        if (!c) continue;
        const desc = String(c.description ?? '').trim();
        const ref = (c.references ?? []).map((x: string) => String(x ?? '').trim()).filter(Boolean)[0];
        if (!desc && !ref) continue;
        lines.push(`<b>${label}</b>：${desc ? escapeHtml(desc) : '—'}${ref ? `（${escapeHtml(ref)}）` : ''}`);
      }
      if (lines.length) {
        body += '<h2>评分古籍判据</h2>';
        body += `<div style="font-size:10pt;line-height:1.7">${lines.map((l) => `<p style="margin:3px 0">${l}</p>`).join('')}</div>`;
      }
    }
  }

  /**
   * B5498 — **OSM 实测水体/道路只在面板**：`osmWaterBodies` / `osmRoads` 导出零命中。
   * 客户拿到的 PDF 只有「OSM 缺失」提示，看不到实际取到了什么。这里给计数 + 最近 3 条（去重）。
   */
  if (type === 'yin') {
    const uniqNearest = (arr: any[], limit = 3) => {
      const seen = new Set<string>();
      const out: any[] = [];
      for (const x of [...arr].sort((a, b) => Number(a?.distance) - Number(b?.distance))) {
        const k = `${x?.name ?? ''}|${x?.type ?? ''}|${x?.distance ?? ''}`;
        if (seen.has(k)) continue;
        seen.add(k);
        out.push(x);
        if (out.length >= limit) break;
      }
      return out;
    };
    const waters = Array.isArray((mainResult?.details as any)?.osmWaterBodies) ? ((mainResult?.details as any).osmWaterBodies as any[]) : [];
    const roads = Array.isArray((mainResult?.details as any)?.osmRoads) ? ((mainResult?.details as any).osmRoads as any[]) : [];
    if (waters.length || roads.length) {
      body += '<h2>实测要素（OSM）</h2>';
      if (waters.length) {
        const segs = uniqNearest(waters).map((w) => `${escapeHtml(String(w.name ?? '未命名水体'))}（${escapeHtml(formatWaterType(w.type))}）距 ${Number.isFinite(Number(w.distance)) ? `${Math.round(Number(w.distance))}m` : '—m'}`);
        body += `<p style="font-size:10pt"><b>水体 ${waters.length} 处</b>　<span style="color:#555">最近：${segs.join('、')}</span></p>`;
      }
      if (roads.length) {
        const segs = uniqNearest(roads).map((r) => `${escapeHtml(String(r.name ?? '未命名道路'))}（${escapeHtml(formatRoadType(r.type))}）距 ${Number.isFinite(Number(r.distance)) ? `${Math.round(Number(r.distance))}m` : '—m'}`);
        body += `<p style="font-size:10pt"><b>道路 ${roads.length} 条</b>　<span style="color:#555">最近：${segs.join('、')}</span></p>`;
      }
    }
  }

  /**
   * B5500 — **邻近桥/塔/铁路/建筑只在面板**：四个 `osm*` 列表导出零命中。
   * 只给计数 + 最近 3 条（名称/距离），不堆全量；空列表不出行。
   */
  if (type === 'yin') {
    const groups: Array<[string, any, string]> = [
      ['桥梁', (mainResult?.details as any)?.osmBridges, '未命名桥'],
      ['塔类', (mainResult?.details as any)?.osmTowers, '未命名塔'],
      ['铁路', (mainResult?.details as any)?.osmRailways, '未命名铁路'],
      ['高建筑', (mainResult?.details as any)?.osmBuildings, '未命名建筑'],
    ];
    const rows: string[] = [];
    for (const [label, raw, fallback] of groups) {
      const arr = Array.isArray(raw) ? raw : [];
      if (!arr.length) continue;
      const seen = new Set<string>();
      const near: string[] = [];
      for (const x of [...arr].sort((a, b) => Number(a?.distance) - Number(b?.distance))) {
        const name = String(x?.name ?? fallback);
        const k = `${name}|${x?.distance ?? ''}`;
        if (seen.has(k)) continue;
        seen.add(k);
        near.push(`${escapeHtml(name)}${Number.isFinite(Number(x?.distance)) ? ` ${Math.round(Number(x.distance))}m` : ''}`);
        if (near.length >= 3) break;
      }
      rows.push(`<b>${label} ${arr.length} 处</b>　最近：${near.join('、')}`);
    }
    if (rows.length) {
      body += '<h2>邻近要素（OSM）</h2>';
      body += `<div style="font-size:10pt;line-height:1.7">${rows.map((r) => `<p style="margin:3px 0">${r}</p>`).join('')}</div>`;
    }
  }

  /**
   * B5501 — **水系明细只在面板**：`waterFeaturesList`（52 条：方向/距离/来去水/类型/来源）
   * 与 `waterSourceBreakdown`（osm vs demInferred）导出零命中；水法判据看不到逐条依据。
   */
  if (type === 'yin') {
    const wfl = (mainResult?.details as any)?.waterFeaturesList as Array<{
      direction?: string; distance?: number; flowType?: string; kind?: string; source?: string;
    }> | undefined;
    if (Array.isArray(wfl) && wfl.length) {
      const shown = wfl.slice(0, EXPORT_FULL_CAP);   // B5597：全量
      const rows = shown.map((w, i) => {
        const dir = String(w.direction ?? '—');
        const dist = Number.isFinite(Number(w.distance)) ? `${Math.round(Number(w.distance))}m` : '—m';
        const flow = String(w.flowType ?? '—');
        const kind = formatWaterType(w.kind);
        const src = w.source === 'osm' ? '实测' : w.source === 'dem_inferred' ? 'DEM推演' : String(w.source ?? '—');
        return `${i + 1}. ${escapeHtml(dir)} ${dist} ${escapeHtml(flow)} ${escapeHtml(kind)}（${escapeHtml(src)}）`;
      });
      const bd = (mainResult?.details as any)?.waterSourceBreakdown as { osm?: number; demInferred?: number } | undefined;
      const bdTxt = bd && (Number.isFinite(Number(bd.osm)) || Number.isFinite(Number(bd.demInferred)))
        ? `（来源：OSM ${Number.isFinite(Number(bd.osm)) ? Math.round(Number(bd.osm)) : '—'} · DEM 推演 ${Number.isFinite(Number(bd.demInferred)) ? Math.round(Number(bd.demInferred)) : '—'}）`
        : '';
      body += `<h2>水系明细（共 ${wfl.length} 条${wfl.length > shown.length ? `，列前 ${shown.length}` : ''}）</h2>`;
      body += `<p style="font-size:9pt;color:#555;line-height:1.7">${bdTxt}${bdTxt ? '<br/>' : ''}${rows.map((r) => escapeHtml(r)).join('；')}</p>`;
    }
  }

  // 穴位列表（阴宅）
  if (type === 'yin' && bestPoints.length > 0) {
    // B4532：备注列里已写"加权→调整→降档→终值"，这里补一个显式小标题，
    // 让"分数构成"在 PDF 里**能被检索到**（三面覆盖清单按标题核对）
    body += '<h2>穴位列表（候选穴分数构成见备注列）</h2>'
      + '<h4 class="section-subtitle">候选穴分数构成</h4>'
      + '<table><thead><tr><th>#</th><th>评分</th><th>龙</th><th>砂</th><th>水</th><th>穴</th><th>向</th><th>类型</th><th>备注</th></tr></thead><tbody>';
    bestPoints.forEach((p: any, i: number) => {   // B5596：导出全量候选穴
      body += `<tr>
        <td>${i + 1}</td>
        <td style="font-weight:bold;color:${scoreColor(p.score)}">${p.score}</td>
        <td>${p.scores?.dragon ?? '-'}</td>
        <td>${p.scores?.sand ?? '-'}</td>
        <td>${p.scores?.water ?? '-'}</td>
        <td>${p.scores?.xue ?? '-'}</td>
        <td>${p.scores?.facing ?? '-'}</td>
        <td>${escapeHtml(p.xueType || '-')}</td>
        <td>${escapeHtml(p.notes || '-')}${(() => {
          /**
           * B4040：**评分链路**要写进报告 —— 否则读者按五维分项加权重算得不到 `score`，
           * 会以为算错了。实测现场：`score 40` 而分项加权 `55`（55 − 25 天斩 = 30 ⇒ 底线抬到 40）。
           */
          const ex = (p as any).scoreExplanation as
            | { weightedBase: number; adjustments: Array<{ kind: string; points: number }>; floor?: { from: number; to: number; reason?: string }; final: number }
            | undefined;
          if (ex) {
            // B5629：`points !== 0` 挡不住浮点残差（1.55e-15 会原样印进 PDF）；
            // 与面板/导出表格共用 `formatAdjustments`（|x|<0.05 丢、其余 0.1 取整带符号）。
            const adj = formatAdjustments(ex.adjustments)
              .map((a) => `${a.kind} ${a.text}`)
              .join('、');
            /**
             * B4519 —— 导出也要写**降档原因**（B4518 起 `floor` 带 `reason`：否决项/selectBestXuePoints 降档）。
             * 此前只写 "底线抬至 40（57）"，读者仍不知道"为什么降"。
             */
            const floorTxt = ex.floor
              ? ` ⇒ ${ex.floor.reason ? `硬否决降档至 ${ex.floor.to}（${ex.floor.from}；${escapeHtml(ex.floor.reason)}）` : `底线抬至 ${ex.floor.to}（${ex.floor.from}）`}`
              : '';
            if (adj || ex.floor) {
              return `<br><span style="font-size:8pt;color:#92400e">加权 ${Math.round(ex.weightedBase)}${adj ? ` ${adj}` : ''}${floorTxt} = ${Math.round(ex.final)}</span>`;
            }
          }
          // B4040f：硬否决降档（发生在 selectBestXuePoints）—— 必须写明"压到多少、为什么"
          const veto = (p as any).veto as { vetoed?: boolean; reasons?: string[] } | undefined;
          const raw = (p as any).rawWeightedScore;
          if (veto?.vetoed) {
            const why = (veto.reasons ?? []).join('、');
            return `<br><span style="font-size:8pt;color:#b91c1c">⚠ 格局有破（${escapeHtml(why)}）：`
              + `${typeof raw === 'number' ? `加权 ${Math.round(raw)} ` : ''}硬否决压至 ${p.score}</span>`;
          }
          return typeof raw === 'number' && raw !== p.score
            ? `<br><span style="font-size:8pt;color:#92400e">加权 ${Math.round(raw)}，硬否决压至 ${p.score}</span>`
            : '';
        })()}</td>
      </tr>`;
    });
    body += '</tbody></table>';
    if (shaRows.length) {
      const shownSha = shaRows.slice(0, EXPORT_FULL_CAP);   // B5597：全量（安全阀）
      body += `<h4 class="section-subtitle">外煞与格局（共 ${shaRows.length} 条${shaRows.length > shownSha.length ? `，列前 ${shownSha.length}` : ''}）</h4>`
        + `<table class="data-table"><thead><tr><th>穴位</th><th>名称/原因</th><th>严重度</th><th>距离</th><th>类别</th></tr></thead><tbody>`
        + shownSha.map((r) => `<tr>${r.map((c) => `<td>${escapeHtml(c)}</td>`).join('')}</tr>`).join('')
        + `</tbody></table>`;
    }
    if (familyFit) {
      const levelText = familyFit.level === 'avoid' ? '建议另择' : familyFit.level === 'caution' ? '宜斟酌'
        : familyFit.level === 'unjudged' ? '未判定' : '无冲煞';
      body += `<h4 class="section-subtitle">家庭成员冲煞（仅提示，不改评分）</h4>`;
      body += `<p>${escapeHtml(levelText)}：${escapeHtml(familyFit.note ?? '')}</p>`;
      // B4617：资料不全的成员也要写进导出（与面板徽标同口径）
      const unresolved = familyFit.unresolved ?? [];
      if (unresolved.length) {
        body += `<p>⚠ 另有 ${unresolved.length} 人资料不全未参与判定：${unresolved.map((u) => `${escapeHtml(u.label ?? '家人')}（${escapeHtml(u.reason ?? '资料不全')}）`).join('；')}</p>`;
      }
      if ((familyFit.hits ?? []).length) {
        body += `<table class="data-table"><thead><tr><th>成员</th><th>类型</th><th>说明</th></tr></thead><tbody>`;
        for (const h of familyFit.hits ?? []) {
          body += `<tr><td>${escapeHtml(h.label ?? '—')}</td><td>${escapeHtml(h.type ?? '—')}</td><td>${escapeHtml(h.detail ?? '')}</td></tr>`;
        }
        body += `</tbody></table>`;
      }
    }

    // 五维评分条
    bestPoints.forEach((p: any, i: number) => {   // B5596：导出全量候选（山头明细不截断）
      body += `<h3>穴位 #${i + 1} 评分明细</h3>`;
      body += scoreBarHtml('龙', p.scores?.dragon ?? 0);
      body += scoreBarHtml('砂', p.scores?.sand ?? 0);
      body += scoreBarHtml('水', p.scores?.water ?? 0);
      body += scoreBarHtml('穴', p.scores?.xue ?? 0);
      body += scoreBarHtml('向', p.scores?.facing ?? 0);
    });
  }

  // B832/B5386 导出补段：本地姜峦头诀（与报告面板共用 yin_content_labels 判据）
  if (type === 'yin') {
    const bs = summarizeBendijiang((mainResult?.details as any)?.bendijiang);
    if (bs.hasAny) {
      body += '<h2>本地姜峦头诀</h2>';
      body += `<p>${escapeHtml(bs.summary)}</p>`;
      if (bs.rows.length) {
        body += '<table class="data-table"><thead><tr><th>核对项</th><th>结果</th><th>依据</th><th>古籍</th></tr></thead><tbody>';
        for (const r of bs.rows) {
          body += `<tr><td>${escapeHtml(r.name)}</td><td>${escapeHtml(r.stateLabel)}</td><td>${escapeHtml(r.evidence || '—')}</td><td>${escapeHtml(r.passage || '—')}</td></tr>`;
        }
        body += '</tbody></table>';
      }
      if (bs.jinshen) body += `<p>${escapeHtml(bs.jinshen)}</p>`;
      for (const p of bs.predictions) body += `<p>${escapeHtml(p)}</p>`;
    }
  }

  // 评分摘要
  if (scoreSummary) {
    body += '<h2>评分分析</h2><div style="line-height:2">';
    if (scoreSummary.total) body += `<p><b>${escapeHtml(scoreSummary.total)}</b></p>`;
    if (scoreSummary.dragon) body += `<p>${escapeHtml(scoreSummary.dragon)}</p>`;
    if (scoreSummary.sand) body += `<p>${escapeHtml(scoreSummary.sand)}</p>`;
    if (scoreSummary.water) body += `<p>${escapeHtml(scoreSummary.water)}</p>`;
    if (scoreSummary.xue) body += `<p>${escapeHtml(scoreSummary.xue)}</p>`;
    if (scoreSummary.facing) body += `<p>${escapeHtml(scoreSummary.facing)}</p>`;
    body += '</div>';
  }

  // 龙脉分析
  if (dragonVeins.length > 0) {
    body += '<h2>龙脉分析</h2><table><thead><tr><th>类型</th><th>强度</th><th>山脊连续性</th></tr></thead><tbody>';
    dragonVeins.forEach((v: any) => {
      const level = v.level === 'main' ? '主龙' : v.level === 'branch' ? '支龙' : '砂手';
      body += `<tr><td>${level}</td><td>${v.strength}</td><td>${Number.isFinite(Number(v.ridgeContinuity)) ? `${Math.round(Number(v.ridgeContinuity) * 100)}%` : '-'}</td></tr>`;
    });
    body += '</tbody></table>';
  }

  /**
   * B5478 — **龙法深化只活在面板**（`dragonClassification` 入首/九势/开帐/过峡/剥换/缠护 +
   * `dragonAuthenticity` 龙真伪）。导出「龙脉分析」此前只有一张类型/强度表。
   * 与 `report_section_content.yinDragonDeepeningHtml` 同口径：只搬引擎字段，evidence 里的
   * 「最优 N 分」以当前 bestPoints[0].score 重写（B5431），避免旧报告自相矛盾。
   */
  {
    const dc = (mainResult?.details as any)?.dragonClassification as {
      rushou?: { type?: string; confidence?: number; evidence?: string; approachMountain?: string; approachBearing?: number } | null;
      nineShi?: { type?: string; confidence?: number; evidence?: string } | null;
      kaizhangSummary?: { note?: string } | null;
      gorgeSummary?: { note?: string } | null;
      bohuanSummary?: { note?: string } | null;
      chanhuSummary?: { note?: string } | null;
    } | undefined;
    const da = (mainResult?.details as any)?.dragonAuthenticity as { verdict?: string; confidence?: number; evidence?: string } | undefined;
    if (dc || da) {
      const pct = (v: unknown) => (Number.isFinite(Number(v)) ? `（${Math.round(Number(v) * 100)}%）` : '');
      const topScore = Number((bestPoints?.[0] as any)?.score);
      const authEvidence = da?.evidence && Number.isFinite(topScore)
        ? da.evidence.replace(/最优\s*\d+(?:\.\d+)?\s*分/, `最优 ${Math.round(topScore)} 分`)
        : da?.evidence;
      const lines: string[] = [];
      if (dc?.rushou?.type) {
        const pos = [dc.rushou.approachMountain, Number.isFinite(Number(dc.rushou.approachBearing)) ? `${Math.round(Number(dc.rushou.approachBearing))}°` : ''].filter(Boolean).join(' ');
        lines.push(`<b>入首</b>：${escapeHtml(dc.rushou.type)}${pct(dc.rushou.confidence)}${pos ? ` · ${escapeHtml(pos)}` : ''}${dc.rushou.evidence ? `；${escapeHtml(dc.rushou.evidence)}` : ''}`);
      }
      if (dc?.nineShi?.type) lines.push(`<b>龙势</b>：${escapeHtml(dc.nineShi.type)}${pct(dc.nineShi.confidence)}${dc.nineShi.evidence ? `；${escapeHtml(dc.nineShi.evidence)}` : ''}`);
      for (const [key, label] of [['kaizhangSummary', '开帐'], ['gorgeSummary', '过峡束气'], ['bohuanSummary', '剥换'], ['chanhuSummary', '缠护']] as const) {
        const note = dc?.[key]?.note;
        if (!note) continue;
        const clean = note.startsWith(label) ? note.slice(label.length).replace(/^[：:\s]+/, '') : note;
        lines.push(`<b>${label}</b>：${escapeHtml(clean || note)}`);
      }
      if (da?.verdict) lines.push(`<b>龙真伪</b>：${escapeHtml(da.verdict)}${pct(da.confidence)}${authEvidence ? `；${escapeHtml(authEvidence)}` : ''}`);
      // B5488：`curvatureStats`（坡面凸/凹/直比例 + 平均曲率）只在面板，导出零命中。
      const cs = (mainResult?.details as any)?.curvatureStats as {
        convexRatio?: number; concaveRatio?: number; straightRatio?: number; avgProfileCurvature?: number;
      } | undefined;
      if (cs) {
        const pct = (v: unknown) => (Number.isFinite(Number(v)) ? `${Math.round(Number(v) * 100)}%` : '—');
        const cur = Number.isFinite(Number(cs.avgProfileCurvature)) ? Number(cs.avgProfileCurvature).toFixed(6) : '—';
        lines.push(`<b>坡面形态</b>：凸 ${pct(cs.convexRatio)} / 凹 ${pct(cs.concaveRatio)} / 直 ${pct(cs.straightRatio)}（平均曲率 ${cur}）`);
      }
      // B5489：`xingjiaElements`（形家量化要素：土形/青龙砂/来龙/穴星…）只在面板，导出零命中。
      const xj = (mainResult?.details as any)?.xingjiaElements as Array<{ label?: string }> | undefined;
      if (Array.isArray(xj) && xj.length) {
        const labels = xj.map((e) => String(e?.label ?? '').trim()).filter(Boolean);
        if (labels.length) {
          const shown = labels.slice(0, EXPORT_FULL_CAP);   // B5597：全量
          lines.push(`<b>形家要素</b>：${shown.map((x) => escapeHtml(x)).join('、')}`
            + `${labels.length > shown.length ? ` 等 ${labels.length} 项` : ''}`);
        }
      }
      // B5492：`dragonFeatures`（入首形态/过峡/束气/垣局）面板有卡，导出零命中。
      const df = (mainResult?.details as any)?.dragonFeatures as {
        approachPattern?: { pattern?: string; desc?: string };
        gorge?: unknown; constriction?: unknown; fortress?: unknown[];
      } | undefined;
      if (df) {
        if (df.approachPattern?.pattern) {
          lines.push(`<b>入首形态</b>：${escapeHtml(String(df.approachPattern.pattern))}`
            + `${df.approachPattern.desc ? `（${escapeHtml(String(df.approachPattern.desc))}）` : ''}`);
        }
        const extra: string[] = [];
        if (df.gorge) extra.push('过峡 有');
        if (df.constriction) extra.push('束气 有');
        if (Array.isArray(df.fortress) && df.fortress.length) extra.push(`垣局 ${df.fortress.length} 处`);
        if (extra.length) lines.push(`<b>龙身证佐</b>：${extra.join(' · ')}`);
      }
      // B5493：`ancestorChain`（祖山→父山→少祖山链）只有 2D/3D 地图绘制，导出没有文字出口。
      const anc = (mainResult?.details as any)?.ancestorChain as Array<{
        type?: string; elevation?: number; distance?: number; inferred?: boolean;
      }> | undefined;
      if (Array.isArray(anc) && anc.length) {
        const segs = anc.map((a) => {
          const name = escapeHtml(String(a?.type ?? '—'));
          const elev = Number.isFinite(Number(a?.elevation)) ? `${Math.round(Number(a.elevation))}m` : '—m';
          const dist = Number.isFinite(Number(a?.distance)) ? `${Math.round(Number(a.distance))}m` : '—m';
          return `${name} ${elev}·${dist}${a?.inferred ? '（推断）' : ''}`;
        });
        lines.push(`<b>祖山链</b>：${segs.join(' · ')}`);
      }
      // B5494：`mountainLayers`（近案/中案/远案的距/海拔/相对高/评分）只有地形图消费，纸面无文字。
      const ml = (mainResult?.details as any)?.mountainLayers as Array<{
        type?: string; distance?: number; elevation?: number; relativeHeight?: number; shape?: string; score?: number;
      }> | undefined;
      if (Array.isArray(ml) && ml.length) {
        const segs = ml.map((m) => {
          const name = escapeHtml(String(m?.type ?? '—'));
          const dist = Number.isFinite(Number(m?.distance)) ? `${Math.round(Number(m.distance))}m` : '—m';
          const elev = Number.isFinite(Number(m?.elevation)) ? `${Math.round(Number(m.elevation))}m` : '—m';
          const rel = Number.isFinite(Number(m?.relativeHeight)) ? `${Number(m.relativeHeight) > 0 ? '+' : ''}${Math.round(Number(m.relativeHeight))}m` : '—m';
          const score = Number.isFinite(Number(m?.score)) ? `${Math.round(Number(m.score))}分` : '—分';
          return `${name} 距${dist}/海拔${elev}/高差${rel}/${score}`;
        });
        lines.push(`<b>案山层</b>：${segs.join(' · ')}`);
      }
      // B5496：`displayFeatures`（独立星峰/过峡/剥换）只有 2D 图层，纸面无列表。
      const dfs = (mainResult?.details as any)?.displayFeatures as Array<{
        kind?: string; label?: string; score?: number; relevanceScore?: number;
      }> | undefined;
      if (Array.isArray(dfs) && dfs.length) {
        const peaks = dfs.filter((f) => f?.kind === 'independent' && f?.label);
        if (peaks.length) {
          const segs = peaks.slice(0, EXPORT_FULL_CAP).map((f) => `${escapeHtml(String(f.label))}`
            + `${Number.isFinite(Number(f.score)) ? ` ${Math.round(Number(f.score))}分` : ''}`
            + `${Number.isFinite(Number(f.relevanceScore)) ? `（相关 ${Math.round(Number(f.relevanceScore))}）` : ''}`);
          lines.push(`<b>独立星峰</b>：${segs.join('、')}${peaks.length > segs.length ? ` 等 ${peaks.length} 项` : ''}`);
        }
      }
      // B5497：`xueSandOrientation`（青龙/白虎向背 + delta）只有派生态，无面板/导出出口。
      const so = (mainResult?.details as any)?.xueSandOrientation as {
        qinglong?: { type?: string; delta?: number; peakHeight?: number };
        baihu?: { type?: string; delta?: number; peakHeight?: number };
        delta?: number;
      } | undefined;
      if (so && (so.qinglong || so.baihu)) {
        const one = (side: string, s?: { type?: string; delta?: number; peakHeight?: number }) => {
          if (!s) return null;
          const d = Number(s.delta);
          return `${side} ${formatSandOrientation(s.type)}${Number.isFinite(d) ? `(${d > 0 ? '+' : ''}${Math.round(d)})` : ''}`;
        };
        const segs = [one('青龙', so.qinglong), one('白虎', so.baihu)].filter(Boolean) as string[];
        const total = Number(so.delta);
        lines.push(`<b>砂向背</b>：${segs.join(' · ')}${Number.isFinite(total) ? ` · 合计 ${total > 0 ? '+' : ''}${Math.round(total)}` : ''}`);
      }
      // B5520：`xueHeatmap`（热区网格）只有 2D/3D 图层，纸面零文字；给摘要而非整张网格。
      const hm = (mainResult?.details as any)?.xueHeatmap as {
        cols?: number; rows?: number; min?: number; max?: number; validCount?: number; grid?: Record<string, number>;
      } | undefined;
      if (hm && Number.isFinite(Number(hm.cols)) && Number.isFinite(Number(hm.rows))) {
        const cells = hm.grid ? Object.keys(hm.grid).length : NaN;
        const valid = Number.isFinite(Number(hm.validCount)) ? Math.round(Number(hm.validCount)) : (Number.isFinite(cells) ? cells : '—');
        lines.push(`<b>穴区热度</b>：${Math.round(Number(hm.cols))}×${Math.round(Number(hm.rows))} 格`
          + ` · 评分 ${Number.isFinite(Number(hm.min)) ? Math.round(Number(hm.min)) : '—'}–${Number.isFinite(Number(hm.max)) ? Math.round(Number(hm.max)) : '—'}`
          + ` · 有效 ${valid}`);
      }
      if (lines.length) {
        body += '<h2>龙法深化</h2>';
        body += `<div style="font-size:10pt;line-height:1.7">${lines.map((l) => `<p style="margin:3px 0">${l}</p>`).join('')}</div>`;
      }
    }
  }

  // 水法分析
  if (waterDetails) {
    body += '<h2>水法分析</h2><ul>';
    if (waterDetails.entry) body += `<li>来水: ${escapeHtml(waterDetails.entry)}</li>`;
    if (waterDetails.exit) body += `<li>去水: ${escapeHtml(waterDetails.exit)}</li>`;
    if (waterDetails.sanheResult) body += `<li>三合: ${escapeHtml(waterDetails.sanheResult)}</li>`;
    body += '</ul>';
  }

  // 四象分析
  if (fourSymbols) {
    body += '<h2>四象分析</h2>';
    body += scoreBarHtml('青龙', fourSymbols.qinglong?.score ?? 0);
    body += scoreBarHtml('白虎', fourSymbols.baihu?.score ?? 0);
    body += scoreBarHtml('朱雀', fourSymbols.zhuque?.score ?? 0);
    body += scoreBarHtml('玄武', fourSymbols.xuanwu?.score ?? 0);
  }

  // 阳宅流派分析
  // B832 注记：当前唯一调用方 YinResultsPanel 传 type='yin'，此段为防御性预留
  //（阳宅导出走 report_export_v2 通用摘要链，流派定向段待立项 B833 登记）
  if (type === 'yang' && report?.results) {
    /**
     * B4536 —— **宅盘速览**（坐向/宅卦/命卦/河洛卦线）此前只在面板，PDF 没有。
     * 值与面板同一纯选择器 `buildYangCoreSummary`（不重算）。
     */
    try {
      const items = buildYangCoreSummary({
        sitting: (report as unknown as { input?: { sitting?: string } }).input?.sitting,
        facing: (report as unknown as { input?: { facing?: string } }).input?.facing,
        degree: (report as unknown as { input?: { sittingDegree?: number | string | null } }).input?.sittingDegree ?? null,
        results: report.results as never,
      });
      if (items.length) {
        body += '<h2>宅盘速览</h2><table><thead><tr><th>项目</th><th>内容</th></tr></thead><tbody>'
          + items.map((i) => `<tr><td>${escapeHtml(i.label)}</td><td>${escapeHtml(i.value)}</td></tr>`).join('')
          + '</tbody></table>';
      }
    } catch { /* 选择器缺字段时不影响其余内容 */ }
    body += '<h2>流派分析</h2>';
    report.results.forEach((r: any) => {
      body += `<h3>${escapeHtml(r.schoolName)} - ${r.score}分</h3>`;
      if (r.auspicious?.length) body += `<p><b style="color:#16a34a">吉方:</b> ${escapeHtml(r.auspicious.join('、'))}</p>`;
      if (r.inauspicious?.length) body += `<p><b style="color:#dc2626">凶方:</b> ${escapeHtml(r.inauspicious.join('、'))}</p>`;
      if (r.recommendations?.length) body += `<p><b>建议:</b> ${escapeHtml(r.recommendations.join('；'))}</p>;`;
      // B832 导出补段：向法判定/四兽得分（与 SchoolsDetailSection 定向渲染同源）
      const notes = (r.details as any)?.facingResult?.notes;
      if (r.schoolKey === 'yanggong' && notes) body += `<p><b style="color:#d97706">向法判定:</b> ${escapeHtml(String(notes))}</p>`;
      const fs4 = (r.details as any)?.fourSymbols?.scores;
      if (r.schoolKey === 'xingfa' && fs4 && typeof fs4 === 'object') {
        const items = Object.entries(fs4).map(([k, v]) => `${k} ${v}`).join('、');
        if (items) body += `<p><b style="color:#d97706">四兽得分:</b> ${escapeHtml(items)}</p>`;
      }
    });
    /**
     * B5669（用户裁定·五维分离的导出面）—— 阳宅 PDF 也输出五项：方向/强度/完整度/来源/冲突。
     * 只读报告新增字段，不改分数；「强度」明写"距中性距离，不是概率"。
     */
    const dims = (report as unknown as { schoolDimensions?: Array<{
      schoolName?: string; school?: string; direction?: string; strength?: number;
      dataCompleteness?: string; sourceLevel?: string; conflictWith?: string[];
    }> }).schoolDimensions;
    if (Array.isArray(dims) && dims.length) {
      const dirLabel = (d?: string) => d === 'auspicious' ? '吉' : d === 'inauspicious' ? '凶' : d === 'mixed' ? '吉凶并见' : '未判定';
      const dataLabel = (d?: string) => d === 'complete' ? '完整' : d === 'partial' ? '部分' : '缺';
      const srcLabel = (d?: string) => d === 'verified_original' ? '原文校验' : d === 'paraphrased' ? '转述' : d === 'inferred' ? '推断' : d === 'modern_composition' ? '现代' : d === 'systematic_extrapolation' ? '外推' : '未知';
      body += '<h2>流派五维（方向/强度/完整度/来源/冲突）</h2>'
        + '<table><thead><tr><th>流派</th><th>方向</th><th>强度</th><th>数据</th><th>来源</th><th>冲突</th></tr></thead><tbody>'
        + dims.map((d) => `<tr><td>${escapeHtml(String(d.schoolName || d.school || ''))}</td>`
          + `<td>${dirLabel(d.direction)}</td><td>${Number.isFinite(d.strength) ? d.strength : '—'}</td>`
          + `<td>${dataLabel(d.dataCompleteness)}</td><td>${srcLabel(d.sourceLevel)}</td>`
          + `<td>${escapeHtml((d.conflictWith ?? []).join('、') || '—')}</td></tr>`).join('')
        + '</tbody></table>'
        + '<p style="font-size:10px;color:#888">强度 = 距中性 50 的距离（0–100），不是概率；权重 0 的流派不参与综合分。</p>';
    }

    /**
     * B4528 —— **阳宅 PDF 也要写家庭成员冲煞**（B4522 只补了阴宅 PDF 与两类报告模式）。
     * 读报告顶层 `familyFit`（advisory），明写"不改评分"。
     */
    if (familyFit) {
      const levelText = familyFit.level === 'avoid' ? '建议另择' : familyFit.level === 'caution' ? '宜斟酌'
        : familyFit.level === 'unjudged' ? '未判定' : '无冲煞';
      body += `<h4 class="section-subtitle">家庭成员冲煞（仅提示，不改评分）</h4>`;
      body += `<p>${escapeHtml(levelText)}：${escapeHtml(familyFit.note ?? '')}</p>`;
      if ((familyFit.hits ?? []).length) {
        body += `<table class="data-table"><thead><tr><th>成员</th><th>类型</th><th>说明</th></tr></thead><tbody>`;
        for (const h of familyFit.hits ?? []) {
          body += `<tr><td>${escapeHtml(h.label ?? '—')}</td><td>${escapeHtml(h.type ?? '—')}</td><td>${escapeHtml(h.detail ?? '')}</td></tr>`;
        }
        body += `</tbody></table>`;
      }
    }
  }

  // 逐要素详解（含术语释义与古籍出处，X.2）
  if (anns.length > 0) {
    const seen = new Set<string>();
    const rows = anns
      .filter(a => a.label)
      .sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0))
      .filter(a => { const k = `${a.category}|${a.label}`; if (seen.has(k)) return false; seen.add(k); return true; })
      .slice(0, 30);   // trunc-ok: OSM 水体列表上限 30 条（防御性，实际 20 条左右）
    if (rows.length > 0) {
      body += '<h2>图上要素详解</h2>';
      rows.forEach(a => {
        const c = toneColor(a.tone ?? 'neutral');
        body += `<div style="margin:8px 0;padding:6px 10px;border-left:3px solid ${c};background:#fafafa">
          <b style="color:${c}">${escapeHtml(a.label)}${a.value != null ? ` (${a.value})` : ''}</b>`;
        if (a.detail) body += `<div style="font-size:9.5pt;color:#444">${escapeHtmlKeepBr(a.detail)}</div>`;
        const term = a.termId && extras.resolveTerm ? extras.resolveTerm(a.termId) : undefined;
        if (term) {
          body += `<div style="font-size:9pt;color:#555;margin-top:4px">
            <b>【${escapeHtml(term.name)}】</b>${escapeHtml(term.definition)}<br/>
            断法：${escapeHtml(term.judgement)}<br/>
            <span style="color:#888">出处：${escapeHtml(term.source)}</span>
          </div>`;
        }
        body += '</div>';
      });
    }
  }

  // 条文证据链（引擎已产出的 PassageEvidence，X.2）
  const evidence = ((report as any)?.passageEvidence as any[]) || [];
  if (evidence.length > 0) {
    body += '<h2>条文证据链</h2>';
    const adj = (report as any)?.passageScoreAdjustment;
    if (adj !== undefined && adj !== 0) {
      body += `<p style="font-size:10pt">古籍条文合计调分：<b style="color:${adj > 0 ? '#16a34a' : '#dc2626'}">${adj > 0 ? '+' : ''}${Number(adj).toFixed(1)}</b></p>`;
    }
    evidence.slice(0, 20).forEach((ev: any) => {   // trunc-ok: 条文证据只列前 20 条（完整条文在条文面板）
      /**
       * B4866 —— **只在"本场景真的计分"时显示分色徽标**（引擎字段 `ev.scored`）。
       * 消费矩阵两侧互补：阴宅吃五维、阳宅只吃 overall ⇒ 另一侧的 `scoreDelta` 对总分零影响，
       * 却同样被写成"绿色 +5 分"（B4864/B4865 修了面板，本批修**导出的两个面**）。
       * 旧报告没有 `scored` 字段 ⇒ **不显示徽标**（不编造"计分"），只保留原文与出处。
       */
      const scored = ev.scored === true;
      const dc = (ev.scoreDelta ?? 0) >= 0 ? '#16a34a' : '#dc2626';
      body += `<div style="margin:8px 0;padding:6px 10px;border:1px solid #eee;border-radius:6px">
        <div style="font-size:9.5pt;color:#333">“${escapeHtml(ev.passageText)}”</div>
        <div style="font-size:9pt;color:#666;margin-top:2px">
          ——《${escapeHtml(ev.source)}》${ev.chapter ? `·${escapeHtml(ev.chapter)}` : ''}
          ${scored
            ? `<span style="margin-left:8px;color:${dc};font-weight:bold">${(ev.scoreDelta ?? 0) > 0 ? '+' : ''}${Number(ev.scoreDelta ?? 0).toFixed(1)}分</span>`
            : '<span style="margin-left:8px;color:#888">引据（本场景不计分）</span>'}
          <span style="margin-left:8px">置信度 ${ev.confidence != null && Number.isFinite(Number(ev.confidence)) ? `${Math.round(Number(ev.confidence) * 100)}%` : '—'}</span>
        </div>
        ${ev.reasoning ? `<div style="font-size:9pt;color:#555;margin-top:2px">${escapeHtml(ev.reasoning)}</div>` : ''}
      </div>`;
    });
  }

  // 建议
  if (mainResult?.recommendations?.length) {
    body += '<h2>建议</h2><ul>';
    mainResult.recommendations.forEach((r: string) => { body += `<li>${escapeHtml(r)}</li>`; });
    body += '</ul>';
  }

  // 古籍引用
  if (report?.ancientReferences?.length) {
    body += '<h2>古籍引用</h2><ul style="font-size:9pt;color:#555">';
    report.ancientReferences.forEach((r: string) => { body += `<li>${escapeHtml(r)}</li>`; });
    body += '</ul>';
  }

  /**
   * B5603 —— **打印链/导出链内容不一致**（实测：阴宅打印缺「五评/罗盘/手动干预」，阳宅缺「形煞/罗盘/各派」）。
   * 两条链各写一遍装配，长期必然分叉。这里做**追加式对齐**：把导出侧有、打印链没有的章节补进来
   * （id 级判断；不重排、不改既有内容，避免动到 13 份旧锁的位置断言）。
   */
  try {
    /**
     * **按 id 白名单追加**（不能用"标题没出现"判断：两条链的标题措辞本来就不同，
     * 首版用标题匹配把 11 章全当缺失追加了，阴宅打印从 15KB 涨到 47KB、出现 20 个重复小节）。
     * 白名单来自实测差异（B5603 关键词对拍）：
     *  - 阴宅打印缺「五评 / 手动干预」；阳宅打印缺「罗盘 / 外煞 / 各派」。
     */
    const APPEND_IDS: Record<'yin' | 'yang', string[]> = {
      yin: ['yin_fiveEval', 'yin_manual', 'yin_visuals'],   // visuals 含「罗盘立向示意」
      yang: ['yang_luopan', 'yang_sha', 'yang_schools'],
    };
    const blocks = buildFengshuiSectionBlocks({ type, data: report })
      .filter((b) => APPEND_IDS[type].includes(String(b.id)) && String(b.bodyHtml ?? '').trim().length > 0);
    if (blocks.length) {
      body += '<h2>完整报告补充章节</h2>'
        + blocks.map((b) => `<h3>${escapeHtml(String(b.title ?? ''))}</h3>${String(b.bodyHtml ?? '')}`).join('');
    }
  } catch { /* 对齐失败不影响既有打印内容 */ }

  /**
   * B5506 — **长报告没有目录**：风水打印链 20+ 个 h2，PDF 只能靠滚动。
   * 这里给每个 h2 加锚点并生成顺序目录（无页码；打印时目录后强制分页）。
   */
  let secNo = 0;
  body = body.replace(/<h2>([\s\S]*?)<\/h2>/g, (_m, inner: string) => {
    secNo += 1;
    // 用锚点前缀而不是给 h2 加 id：既有 13 份锁都断言 `<h2>标题</h2>`，改标记会无谓地改锁。
    return `<a id="sec-${secNo}"></a><h2>${inner}</h2>`;
  });
  const tocItems: Array<{ id: string; text: string }> = [];
  const tocRe = /<a id="(sec-\d+)"><\/a><h2>([\s\S]*?)<\/h2>/g;
  let tm2: RegExpExecArray | null;
  while ((tm2 = tocRe.exec(body))) {
    const plain = tm2[2].replace(/<[^>]+>/g, '').trim();
    if (plain) tocItems.push({ id: tm2[1], text: plain });
  }
  const toc = tocItems.length >= 3
    ? `<nav class="toc"><div class="toc-title">目录</div><ol>${tocItems.map((t) => `<li><a href="#${t.id}">${escapeHtml(t.text)}</a></li>`).join('')}</ol></nav>`
    : '';

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    @page { size: A4; margin: 18mm 16mm 22mm 16mm; }
    :root { --r-rule: #cbd5e1; --r-accent: #b45309; }   /* B5603：导出侧章节用这两个变量 */
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body { font-family: 'PingFang SC','Microsoft YaHei','SimSun',serif; color: #222; line-height: 1.7; max-width: 210mm; margin: 0 auto; padding: 20px; }
    h1 { text-align: center; font-size: 22pt; border-bottom: 2px solid #333; padding-bottom: 10px; }
    pre.water-steps { white-space: pre-wrap; font-family: inherit; font-size: 10.5pt; line-height: 1.6; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 8px 10px; }
    .hint { font-size: 9.5pt; color: #64748b; margin: 4px 0 8px; }
    h2 { font-size: 14pt; border-left: 4px solid #f59e0b; padding-left: 10px; margin-top: 24px; color: #333; }
    h3 { font-size: 11pt; color: #555; margin-top: 16px; }
    table { border-collapse: collapse; width: 100%; font-size: 10pt; margin: 10px 0; }
    th, td { border: 1px solid #ccc; padding: 6px 10px; text-align: center; }
    th { background: #f5f5f5; font-weight: bold; }
    ul { padding-left: 20px; }
    li { margin: 4px 0; }
    .footer { text-align: center; font-size: 9pt; color: #888; margin-top: 40px; border-top: 1px solid #ddd; padding-top: 10px; }
    .toc { page-break-after: always; break-after: page; margin: 12px 0 0; }
    .toc-title { text-align: center; font-size: 15pt; border-bottom: 1px solid #ddd; padding-bottom: 6px; margin: 18px 0 10px; }
    .toc ol { list-style: none; padding: 0; counter-reset: toc; }
    .toc li { counter-increment: toc; padding: 3px 0; border-bottom: 1px dotted #ddd; font-size: 10.5pt; }
    .toc li::before { content: counter(toc) ". "; color: #b45309; }
    .toc a { color: #333; text-decoration: none; }
    /* B5504：分页可读性——标题不落页脚、表格/图不跨页撕开、段落不成孤行 */
    @media print {
      h1, h2, h3, h4 { break-after: avoid; page-break-after: avoid; }
      table, tr, td, th, img { break-inside: avoid; page-break-inside: avoid; }
      p, li { orphans: 2; widows: 2; }
    }
  </style>
</head>
<body>
  <h1>${escapeHtml(title)}</h1>
  <p style="text-align:center;color:#666;font-size:10pt">
    生成时间: ${new Date().toLocaleString('zh-CN')} | 星命易学平台
  </p>
  ${toc}
  ${body}
  <div class="footer">本报告由星命易学平台自动生成，仅供参考</div>
</body>
</html>`;
}
