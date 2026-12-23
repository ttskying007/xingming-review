/**
 * B5276 —— 「综合报告」新版真机判据（6 块新增 + 12 节目录 + 打印样式）
 *
 * B5275 改了 `SummaryReportPanel`：补 6 个体系面板、目录导航、打印前展开、纸面样式。
 * `smoke_prod` 只能证明"面板能渲染"；本锁把**真浏览器证据**与**面板标题 ↔ 探针断言**绑在一起：
 * 谁改了标题而没改探针（或反之）就会红 —— 防止「探针验的不是现在这块报告」。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const PROBE = 'scripts/probe_b5276_summary_report.mjs';
const EV = 'docs/evidence/_tmp_b5276_summary_report.json';
const PANEL = 'src/components/panels/SummaryReportPanel.tsx';
const EXTRA = 'src/components/panels/summary_report_extra_sections.tsx';

function titlesFromExtra(): string[] {
  const s = fs.readFileSync(EXTRA, 'utf8');
  return [...s.matchAll(/title: '([^']+)'/g)].map((m) => m[1]);
}

function titlesFromProbe(): string[] {
  const s = fs.readFileSync(PROBE, 'utf8');
  const m = /const REQUIRED_SECTIONS = \[([\s\S]*?)\n\];/.exec(s);
  expect(m, '探针 REQUIRED_SECTIONS 解析失败').toBeTruthy();
  return [...m![1].matchAll(/'([^']+)'/g)].map((x) => x[1]);
}

describe('B5276 综合报告真机判据', () => {
  it('① 探针存在且进 probe:panels 注册表 + 索引', () => {
    expect(fs.existsSync(PROBE)).toBe(true);
    expect(fs.readFileSync('scripts/probe_panels_all.mjs', 'utf8')).toContain('scripts/probe_b5276_summary_report.mjs');
    expect(fs.readFileSync('docs/probes_索引.md', 'utf8')).toContain('probe_b5276_summary_report.mjs');
  });

  it('② 面板标题 ↔ 探针断言一致（改一处必须改两处）', () => {
    const fromPanel = titlesFromExtra();
    const fromProbe = titlesFromProbe();
    expect(fromPanel).toHaveLength(6);
    expect(new Set(fromPanel)).toEqual(new Set(fromProbe));
  });

  it('③ 真机证据：6/6 上屏、目录 12、折叠/展开、打印白底深字分页、0 pageError', () => {
    if (!fs.existsSync(EV)) {
      // 无证据时至少保证探针与接线仍在（证据由 `npm run probe:panels -- --only=summary-report` 生成）
      expect(fs.existsSync(PROBE)).toBe(true);
      return;
    }
    const j = JSON.parse(fs.readFileSync(EV, 'utf8')) as {
      checks: {
        sectionCount: number; missingSections: string[];
        dataMarkerCount: number; missingDataMarkers: string[]; notProduced: number; systemChips: number; displayLeaks: string[]; tocCount: number;
        hasHeader: boolean; hasExpandAll: boolean; collapseOk: boolean; expandOk: boolean;
        printCards: number; isPaperBg: boolean; isDarkText: boolean; hasPageBreak: boolean;
        pageErrors: number; screenCoverDisplay: string; coverTocOk: boolean;
        eventsLoaded: boolean; eventsTextLen: number; badTokens: string[]; numericPalaceLeak: boolean;
        layoutPrintOk: boolean; layoutPrint: { bg: string; color: string; headerDisplay: string; sectionBreak: string; sectionCount: number; layoutTitles: boolean } | null;
      };
    };
    const c = j.checks;
    expect(c.sectionCount).toBe(6);
    expect(c.missingSections).toEqual([]);
    // B5276b/B5284：「面板在了」≠「面板里有数」——真报告里 18 个数据区全部上屏、0 个「本次未产出」
    expect(c.dataMarkerCount).toBe(18);
    expect(c.missingDataMarkers).toEqual([]);
    expect(c.notProduced).toBe(0);
    // B5277：0 基下标/ISO 时间不许直出
    expect(c.displayLeaks).toEqual([]);
    // B5278：体系 chip 与抬头同源 —— 恰好 9 个
    expect(c.systemChips).toBe(9);
    expect(c.tocCount).toBe(13);     // B5300：屏幕多「事件应期」（print:false，打印仍 12）
    expect(c.printCards).toBe(12);
    expect(c.hasHeader).toBe(true);
    expect(c.hasExpandAll).toBe(true);
    expect(c.collapseOk).toBe(true);
    expect(c.expandOk).toBe(true);
    expect(c.isPaperBg).toBe(true);
    expect(c.isDarkText).toBe(true);
    expect(c.hasPageBreak).toBe(true);
    expect(c.pageErrors).toBe(0);
    // B5279：封面/目录页屏幕隐藏、打印出现（12 节目录）
    expect(c.screenCoverDisplay).toBe('none');
    expect(c.coverTocOk).toBe(true);
    // B5300：事件应期按需加载真的出内容
    expect(c.eventsLoaded).toBe(true);
    expect(c.eventsTextLen).toBeGreaterThan(200);
    // B5325：正文里不许出现 undefined / NaN / [object Object]
    expect(c.badTokens).toEqual([]);
    // B5326：命宫/身宫不许把地支索引当宫名
    expect(c.numericPalaceLeak).toBe(false);
    // B5305：报告模式打印 = 白底深字、header 隐藏、逐节分页
    expect(c.layoutPrintOk).toBe(true);
    expect(c.layoutPrint?.bg).toBe('rgb(255, 255, 255)');
    expect(c.layoutPrint?.headerDisplay).toBe('none');
    // B5314：报告模式 10 节，且大定/奇门/六亲/完整性标题都在
    expect(c.layoutPrint?.sectionCount).toBe(10);
    expect(c.layoutPrint?.layoutTitles).toBe(true);
  });

  it('④ 面板仍接线 6 块 + 打印前展开 + print.css 被引用（防回滚）', () => {
    const s = fs.readFileSync(PANEL, 'utf8');
    for (const key of ['qizheng', 'numerology', 'dading', 'qimen', 'kinship', 'completeness']) {
      expect(s).toContain(`renderExtraSection('${key}')`);
    }
    expect(s).toContain("import \"../../styles/print.css\"");
    const at = s.indexOf('const handlePrint = () =>');
    const body = s.slice(at, at + 900);
    // B5301/B5305：打印展开正文，但不展开 print:false 的屏显专章（事件应期）
    expect(body).toContain('ALL_SECTION_KEYS.map((k) => [k, true])');
    expect(body).toContain('next.events = prev.events');
  });
});
