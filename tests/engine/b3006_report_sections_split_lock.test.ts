/**
 * B3006 报告重段与 section_registry 拆链锁（性能 goal 七批）
 *
 * 背景：report_section_content.ts 被阳宅/阴宅/导出/汇总多面板静态引；其顶层
 * 静态引 report_event_aggregator（四系引擎全家）与 cross_system_integration
 * （tieban/shaozi+条文桶）曾把 ~5.9MB 引擎链绑进所有消费面板。同时
 * section_registry（零依赖纯数据）被 components/report 通配卷入
 * report-components→engine-verification→shaozi/tieban→条文桶链；
 * time_rectification（值引五系引擎）被 ai_verification 目录归组拖进
 * engine-verification，使 FengshuiYinPanel（quality_gate→verification_engine）
 * 连带五系+条文桶。
 *
 * 修复（三刀）：
 *   ① events/crossValidation 段实现迁 report_mingli_event_sections.ts（仅导出
 *      场景动态加载），原段注册表改惰性代理（warmup + 未就绪降级提示）；
 *   ② section_registry 独立归组 'section-registry'（零依赖纯数据）；
 *   ③ time_rectification 独立归组 'time-rectification'（消费方 VerificationBar
 *      本在 report-components 域，无净增）。
 *
 * 实测：FengshuiYangPanel 15164→10662KB(-30%)｜FengshuiYinPanel 15108→10828(-28%)｜
 * ExportPanel 8740→1059(-88%)。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { buildEventsBody, buildCrossValidationBody } from '../../src/utils/report_mingli_event_sections.ts';
import { __mlEventSections } from '../../src/utils/report_section_content.ts';

const root = resolve(__dirname, '../..');
const dist = resolve(root, 'dist');
const read = (p: string) => readFileSync(p, 'utf-8');

// 预热（dist 断链用例不依赖，语义用例依赖）
__mlEventSections.warmup();

describe('B3006 报告重段与 section_registry 拆链锁', () => {
  it('源码归位①：重段实现迁 report_mingli_event_sections.ts（自含轻工具）', () => {
    const src = read(resolve(root, 'src/utils/report_mingli_event_sections.ts'));
    expect(src).toContain('export function buildEventsBody(');
    expect(src).toContain('export function buildCrossValidationBody(');
    // 值引聚合器与集成器（本模块就是重场景专属）
    expect(src).toContain("from '../engine/cross_system/report_event_aggregator'");
    expect(src).toContain("from '../engine/cross_system_integration'");
    // 原文不改哨兵：口径叙述逐字保留
    expect(src).toContain('判档为关键/引动两档（经验建模，非古籍原文）');
    expect(src).toContain('概率为启发式估计（事件基础权重 × 置信度/卦气调制），非必然断语');
  });

  it('源码归位②：report_section_content 零静态引 aggregator/integration（惰性代理在位）', () => {
    const src = read(resolve(root, 'src/utils/report_section_content.ts'));
    expect(src).not.toContain("from '../engine/cross_system/report_event_aggregator'");
    expect(src).not.toContain("from '../engine/cross_system_integration'");
    expect(src).toContain('export const __mlEventSections');
    expect(src).toContain("import('./report_mingli_event_sections')");
    // events/crossValidation 段走代理
    expect(src).toContain('mod.buildEventsBody(ctx.report)');
    expect(src).toContain('mod.buildCrossValidationBody(ctx.report)');
  });

  it('源码归位③：ExportPanel 面板打开即预热（useEffect warmup）', () => {
    const src = read(resolve(root, 'src/components/panels/ExportPanel.tsx'));
    expect(src).toContain('__mlEventSections');
    expect(src).toContain('__mlEventSections.warmup()');
  });

  it('vite 规则防回退：section-registry / time-rectification 独立归组', () => {
    const cfg = read(resolve(root, 'vite.config.ts'));
    expect(cfg).toContain("if (id.includes('section_registry')) return 'section-registry'");
    expect(cfg).toContain("if (id.includes('ai_verification/time_rectification')) return 'time-rectification'");
    // time-rectification 规则必须在 engine/ai_verification 通配之前（顺序敏感）
    const iTr = cfg.indexOf("ai_verification/time_rectification");
    const iAv = cfg.indexOf("if (id.includes('engine/ai_verification')) return 'engine-verification'");
    expect(iTr).toBeGreaterThan(-1);
    expect(iAv).toBeGreaterThan(iTr);
  });

  it('语义黄金值：buildEventsBody mechTable 机制链（无数据→空机制链提示）', async () => {
    await import('../../src/utils/report_mingli_event_sections.ts');
    // 空 report → missing
    expect(buildEventsBody(null)).toContain('事件应期');
    expect(buildEventsBody(null)).toContain('未生成');
    // 无事件数据 → 空数据口径提示
    const empty = buildEventsBody({ meta: {} });
    expect(empty).toContain('无可聚合事件数据');
    // eventInference 机制链（verdict 不双重转义）
    const withMech = buildEventsBody({
      eventInference: [
        {
          year: 2026, age: 42, probability: 0.65, strength: 0.65, tier: 'key', direction: 'auspicious',
          explanation: '为何此年判为【关键】', mechanism: { verdict: '力量 = 0.65 ≥ 0.62 → 判为【关键】' },
        },
        { year: 2030, age: 46, probability: 0.55, strength: 0.55, tier: 'manifestation', direction: 'malefic' },
      ],
      meta: {},
    });
    expect(withMech).toContain('力量模型机制链');
    expect(withMech).toContain('判为【关键】');
    expect(withMech).not.toContain('&amp;amp;');
    // 关键档先于引动档
    expect(withMech.indexOf('2026')).toBeLessThan(withMech.indexOf('2030'));
  });

  it('语义黄金值：buildCrossValidationBody 全系统矩阵 + 旧版降级', async () => {
    await import('../../src/utils/report_mingli_event_sections.ts');
    expect(buildCrossValidationBody(null)).toContain('跨系统交叉验证');
    // 全系统矩阵路径（21 对）——新路径可用时优先（crossSystemReport 存在也不走旧版）
    const matrix = buildCrossValidationBody({
      crossSystemReport: { summary: '旧版摘要' },
    });
    expect(matrix).toContain('全系统交叉验证矩阵（21 对）');
    expect(matrix).toContain('八字 × 紫微');
  });

  it('dist 断链①：FengshuiYangPanel/Yin 闭包零条文桶与 cross-system/verification', () => {
    if (!existsSync(dist)) return;
    const dir = resolve(dist, 'assets');
    if (!existsSync(dir)) return;
    const files = readdirSync(dir).filter(f => f.endsWith('.js'));
    const kb = (f: string) => statSync(resolve(dir, f)).size / 1024;
    const importsOf = (f: string) => {
      const head = readFileSync(resolve(dir, f), 'utf-8').slice(0, 6000);
      return [...new Set([...head.matchAll(/from"\.\/([\w.-]+\.js)"/g)].map(m => m[1]))].filter(x => files.includes(x));
    };
    for (const panel of ['FengshuiYangPanel', 'FengshuiYinPanel']) {
      const p = files.find(f => f.startsWith(panel + '-'));
      expect(p, panel + ' chunk 存在').toBeTruthy();
      const seen = new Set<string>();
      const st = [p!];
      while (st.length) {
        const f = st.pop()!;
        if (seen.has(f)) continue;
        seen.add(f);
        for (const d of importsOf(f)) if (!seen.has(d)) st.push(d);
      }
      const banned = ['shaozi-clauses-data', 'tieban-clauses-data', 'engine-clause-events', 'engine-cross-system', 'report-components'];
      for (const b of banned) {
        expect([...seen].some(f => f.startsWith(b)), `${panel} 闭包应零 ${b}`).toBe(false);
      }
      // engine-fengshui 保留（面板真引擎）
      expect([...seen].some(f => f.startsWith('engine-fengshui'))).toBe(true);
    }
  });

  it('dist 断链②：ExportPanel 闭包零四系引擎与条文桶（重段动态化后）', () => {
    if (!existsSync(dist)) return;
    const dir = resolve(dist, 'assets');
    if (!existsSync(dir)) return;
    const files = readdirSync(dir).filter(f => f.endsWith('.js'));
    const kb = (f: string) => statSync(resolve(dir, f)).size / 1024;
    // B4013b：按 mtime 取**最新** ExportPanel（保留策略会留旧副本，find 会取到旧的 ⇒ 假红）
    const ep = files
      .filter(f => f.startsWith('ExportPanel-') && f.endsWith('.js'))
      .map(f => ({ f, t: statSync(resolve(dir, f)).mtimeMs }))
      .sort((a, b) => b.t - a.t)[0]?.f;
    expect(ep).toBeTruthy();
    const seen = new Set<string>();
    const st = [ep!];
    while (st.length) {
      const f = st.pop()!;
      if (seen.has(f)) continue;
      seen.add(f);
      const head = readFileSync(resolve(dir, f), 'utf-8').slice(0, 6000);
      for (const m of head.matchAll(/from"\.\/([\w.-]+\.js)"/g)) {
        if (files.includes(m[1])) st.push(m[1]);
      }
    }
    const banned = ['engine-ziwei', 'engine-bazi', 'engine-tieban', 'engine-shaozi', 'engine-huangji', 'shaozi-clauses-data', 'tieban-clauses-data', 'engine-clause-events'];
    for (const b of banned) {
      expect([...seen].some(f => f.startsWith(b)), `ExportPanel 闭包应零 ${b}`).toBe(false);
    }
    // section-registry chunk 在位且小（纯数据）
    const sr = files.find(f => f.startsWith('section-registry-'));
    expect(sr).toBeTruthy();
    expect(kb(sr!)).toBeLessThan(40);
  });

  it('dist 断链③：time-rectification chunk 独立在位（engine-verification 出边零五系引擎）', () => {
    if (!existsSync(dist)) return;
    const dir = resolve(dist, 'assets');
    if (!existsSync(dir)) return;
    const files = readdirSync(dir).filter(f => f.endsWith('.js'));
    const tr = files.find(f => f.startsWith('time-rectification-'));
    expect(tr, 'time-rectification chunk 存在').toBeTruthy();
    const ev = files.find(f => f.startsWith('engine-verification-'));
    expect(ev).toBeTruthy();
    const head = readFileSync(resolve(dir, ev!), 'utf-8').slice(0, 6000);
    const direct = [...new Set([...head.matchAll(/from"\.\/([\w.-]+\.js)"/g)].map(m => m[1]))].filter(x => files.includes(x));
    // verification chunk 不再值引五系引擎与条文桶
    const banned = ['engine-bazi', 'engine-ziwei', 'engine-tieban', 'engine-shaozi', 'engine-huangji', 'shaozi-clauses-data', 'tieban-clauses-data'];
    for (const b of banned) {
      expect(direct.some(f => f.startsWith(b)), `engine-verification 出边应零 ${b}`).toBe(false);
    }
  });
});
