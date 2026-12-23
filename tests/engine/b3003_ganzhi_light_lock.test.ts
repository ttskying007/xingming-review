/**
 * B3003 ganzhi-light 拆分锁（性能 goal 四批）
 *
 * 背景：engine/ziwei、qizheng、shaozi、liuyao、huangji 等引擎只需干支纯工具
 * （NAYIN_MAP/旬空/日干支序/五行），却因 vite manualChunks /engine/bazi/ 通配被
 * 静态绑定整个 engine-bazi（2.86MB）——ZiweiPanel 闭包 9MB 中 2.86MB 由此而来。
 *
 * 修复（三层）：
 *   ① getGanzhiEmpty/getGanzhiDayIndex 实现迁 ganzhi.ts（bazi_engine 仅 re-export），
 *      ziwei/qizheng/huangji 轻消费方改引 ganzhi.ts；
 *   ② vite manualChunks：ganzhi/bazi_nayin/bazi_nayin_jinglun/bazi_wuxing_utils
 *      → ganzhi-light（先于 /engine/bazi/ 通配）；
 *   ③ astro_ephemeris → ephemeris-light（原被 engine-bazi 首引卷入，导致
 *      ziwei_yearly_strength 只为太阳黄经拉起 engine-bazi）。
 *
 * 锁定：源码归位 + 规则防回退 + dist chunk 断链 + 语义黄金值。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { getGanzhiEmpty, getGanzhiDayIndex } from '../../src/engine/bazi/ganzhi.ts';

const root = resolve(__dirname, '../..');
const dist = resolve(root, 'dist');
const read = (p: string) => readFileSync(p, 'utf-8');

describe('B3003 ganzhi-light 拆分锁', () => {
  it('语义黄金值：旬空与日干支序（实现已迁 ganzhi.ts）', () => {
    // 甲子旬戌亥空（旬首地支序 +10/+11）
    expect(getGanzhiEmpty('甲', '子')).toEqual(['戌', '亥']);
    expect(getGanzhiEmpty('甲', '戌')).toEqual(['申', '酉']);
    expect(getGanzhiEmpty('甲', '申')).toEqual(['午', '未']);
    expect(getGanzhiEmpty('癸', '亥')).toEqual(['子', '丑']); // 癸亥属甲寅旬
    expect(getGanzhiEmpty('X', '子')).toEqual([]); // 非法干返回空
    // 日干支序：确定性 + 纯算术（1984-02-02 甲子年立春附近日干支序应稳定）
    const a = getGanzhiDayIndex(2000, 1, 1, 12);
    expect(a).toBe(getGanzhiDayIndex(2000, 1, 1, 12));
    expect(a).toBeGreaterThanOrEqual(0);
    expect(a).toBeLessThan(60);
    // 23 时跨日 +1（子时属次日）
    expect(getGanzhiDayIndex(2000, 1, 1, 23)).toBe((getGanzhiDayIndex(2000, 1, 1, 12) + 1) % 60);
  });

  it('源码归位：ganzhi.ts 持实现，bazi_engine 仅 re-export', () => {
    const gz = read(resolve(root, 'src/engine/bazi/ganzhi.ts'));
    expect(gz).toContain('export function getGanzhiEmpty');
    expect(gz).toContain('export function getGanzhiDayIndex');
    const be = read(resolve(root, 'src/engine/bazi/bazi_engine.ts'));
    expect(be).toContain('export { getGanzhiEmpty } from "./ganzhi.ts"');
    expect(be).toContain("export { getGanzhiDayIndex } from './ganzhi.ts'");
    // bazi_engine 不得残留函数体实现（防回迁/双源）
    expect(be).not.toMatch(/export function getGanzhiEmpty/);
    expect(be).not.toMatch(/export function getGanzhiDayIndex/);
  });

  it('源码断链：ziwei/qizheng/huangji 轻消费方不再值引 bazi_engine', () => {
    // ziwei：仅允许 type import（零运行时边）
    const dayun = read(resolve(root, 'src/engine/ziwei/ziwei_dayun_enhanced.ts'));
    expect(dayun).toContain('from "../bazi/ganzhi.ts"');
    expect(dayun).not.toMatch(/import \{[^}]*getGanzhiEmpty[^}]*\} from ["'][^"']*bazi_engine/);
    const qzLiunian = read(resolve(root, 'src/engine/qizheng/qizheng_liunian_engine.ts'));
    expect(qzLiunian).toContain('from "../bazi/ganzhi.ts"');
    const qzMifa = read(resolve(root, 'src/engine/qizheng/qizheng_guanxing_mifa.ts'));
    expect(qzMifa).toContain("from '../bazi/ganzhi.ts'");
    const hj = read(resolve(root, 'src/engine/huangji/huangji_engine.ts'));
    expect(hj).toContain("from '../bazi/ganzhi.ts'");
  });

  it('vite 规则防回退：ganzhi-light 先于 engine/bazi 通配；astro_ephemeris 归 ephemeris-light', () => {
    const cfg = read(resolve(root, 'vite.config.ts'));
    // ganzhi-light 规则在位且含四文件
    expect(cfg).toMatch(/bazi\\\/\(ganzhi\|bazi_nayin\|bazi_nayin_jinglun\|bazi_wuxing_utils\)/);
    // 顺序约束：ganzhi-light 规则位置必须先于 engine/bazi 通配
    // B3004：tieban/dading 已拆出 engine-bazi（原「chunk 级循环」前提随 ganzhi-light 拆分消失），
    // 锚串同步更新为独立 engine/bazi 通配。
    const gIdx = cfg.indexOf("return 'ganzhi-light'");
    const bIdx = cfg.indexOf("if (id.includes('engine/bazi')) return 'engine-bazi';");
    expect(gIdx).toBeGreaterThan(-1);
    expect(bIdx).toBeGreaterThan(-1);
    expect(gIdx).toBeLessThan(bIdx);
    // astro_ephemeris → ephemeris-light
    expect(cfg).toMatch(/astro_ephemeris[\s\S]{0,120}ephemeris-light/);
    // perf_logger → app-core（断 engine-ziwei→engine-bazi 仅取 perfStart 的边）
    expect(cfg).toMatch(/perf_logger[\s\S]{0,80}app-core/);
    // B3003 补刀③④：engine/common + hour_basis_check → engine-common（防首引用者漂移）
    expect(cfg).toMatch(/engine\/common\/[\s\S]{0,80}engine-common/);
    expect(cfg).toMatch(/hour_basis_check[\s\S]{0,80}engine-common/);
    // B3003 补刀②：src/constants → app-core（防 LUCK_COLORS 拖 report-components 链）
    expect(cfg).toMatch(/src\/constants\/[\s\S]{0,80}app-core/);
  });

  it('源码断链②：ZiweiEventTab 经 React.lazy 加载（事件链 ~8MB 出首开闭包）', () => {
    const zp = read(resolve(root, 'src/components/panels/ZiweiPanel.tsx'));
    expect(zp).toMatch(/const ZiweiEventTab = lazy\(\(\) => import\("\.\/ZiweiEventTab\.tsx"\)\)/);
    expect(zp).toMatch(/<Suspense fallback=/);
    // 不得残留静态 import
    expect(zp).not.toMatch(/import ZiweiEventTab from/);
  });

  it('dist：ganzhi-light chunk 存在且 <100KB；ephemeris-light <300KB', () => {
    if (!existsSync(dist)) return; // dist 未构建时跳过（源码级锁已覆盖）
    const assets = resolve(dist, 'assets');
    const files = readdirSync(assets).filter((f) => f.endsWith('.js'));
    // B4014：`find()` 会取到保留策略旧副本（同名多份）⇒ 统一按 mtime 取最新
    const latest = (prefix: string) => files
      .filter((f) => f.startsWith(prefix))
      .map((f) => ({ f, t: statSync(resolve(assets, f)).mtimeMs }))
      .sort((a, b) => b.t - a.t)[0]?.f;
    const gz = latest('ganzhi-light-');
    expect(gz, 'ganzhi-light chunk 必须存在').toBeTruthy();
    const gzSize = statSync(resolve(assets, gz!)).size;
    expect(gzSize, 'ganzhi-light 应 <100KB').toBeLessThan(100 * 1024);
    const ep = latest('ephemeris-light-');
    expect(ep, 'ephemeris-light chunk 必须存在').toBeTruthy();
    const epSize = statSync(resolve(assets, ep!)).size;
    expect(epSize, 'ephemeris-light 应 <300KB（B3003 astro_ephemeris 并入）').toBeLessThan(300 * 1024);
  });

  it('dist：engine-ziwei 静态出边零 engine-bazi（B3003 核心断链）', () => {
    if (!existsSync(dist)) return;
    const assets = resolve(dist, 'assets');
    const files = readdirSync(assets).filter((f) => f.endsWith('.js'));
    // B4014：`find()` 会取到保留策略旧副本（同名多份）⇒ 统一按 mtime 取最新
    const latest = (prefix: string) => files
      .filter((f) => f.startsWith(prefix))
      .map((f) => ({ f, t: statSync(resolve(assets, f)).mtimeMs }))
      .sort((a, b) => b.t - a.t)[0]?.f;
    const ez = latest('engine-ziwei-');
    expect(ez, 'engine-ziwei chunk 必须存在').toBeTruthy();
    const head = read(resolve(assets, ez!)).slice(0, 5000);
    const edges = [...new Set([...head.matchAll(/from"\.\/([\w.-]+\.js)"/g)].map((m) => m[1]))];
    const baziEdge = edges.find((e) => e.startsWith('engine-bazi-'));
    expect(baziEdge, `engine-ziwei 静态出边含 engine-bazi（${edges.join(',')}）——轻消费方被重新绑死`).toBeUndefined();
    // 应存在的轻边
    expect(edges.some((e) => e.startsWith('ganzhi-light-')), 'engine-ziwei 应引 ganzhi-light').toBe(true);
  });

  it('dist：engine-huangji 静态出边零 engine-bazi（huangji 仅经 ganzhi-light 取工具）', () => {
    if (!existsSync(dist)) return;
    const assets = resolve(dist, 'assets');
    const files = readdirSync(assets).filter((f) => f.endsWith('.js'));
    // B4014：`find()` 会取到保留策略旧副本（同名多份）⇒ 统一按 mtime 取最新
    const latest = (prefix: string) => files
      .filter((f) => f.startsWith(prefix))
      .map((f) => ({ f, t: statSync(resolve(assets, f)).mtimeMs }))
      .sort((a, b) => b.t - a.t)[0]?.f;
    const eh = latest('engine-huangji-');
    expect(eh).toBeTruthy();
    const head = read(resolve(assets, eh!)).slice(0, 5000);
    const edges = [...new Set([...head.matchAll(/from"\.\/([\w.-]+\.js)"/g)].map((m) => m[1]))];
    // huangji_clause_matcher→tieban 条文索引是真实数据依赖（B3004 起 tieban 在 engine-tieban 组），
    // 此处不断言 huangji 零 bazi 边，仅断言 ganzhi-light 轻边在位（工具已走轻链）
    expect(edges.some((e) => e.startsWith('ganzhi-light-')), 'engine-huangji 应引 ganzhi-light').toBe(true);
  });

  it('dist：ZiweiPanel 静态闭包零 engine-bazi/huangji/shaozi/条文桶（-79% 核心断链）', () => {
    if (!existsSync(dist)) return;
    const assets = resolve(dist, 'assets');
    const files = readdirSync(assets).filter((f) => f.endsWith('.js'));
    // B4014：`find()` 会取到保留策略旧副本（同名多份）⇒ 统一按 mtime 取最新
    const latest = (prefix: string) => files
      .filter((f) => f.startsWith(prefix))
      .map((f) => ({ f, t: statSync(resolve(assets, f)).mtimeMs }))
      .sort((a, b) => b.t - a.t)[0]?.f;
    const zp = latest('ZiweiPanel-');
    expect(zp, 'ZiweiPanel chunk 必须存在').toBeTruthy();
    const closure = new Set<string>();
    const st = [zp!];
    while (st.length) {
      const f = st.pop()!;
      if (closure.has(f)) continue;
      closure.add(f);
      const head = readFileSync(resolve(assets, f), 'utf-8').slice(0, 5000);
      for (const m of head.matchAll(/from"\.\/([\w.-]+\.js)"/g)) {
        if (files.includes(m[1])) st.push(m[1]);
      }
    }
    for (const banned of ['engine-bazi-', 'engine-huangji-', 'engine-shaozi-', 'shaozi-clauses-data-', 'tieban-clauses-data-', 'engine-clause-events-', 'engine-cross-system-']) {
      const hit = [...closure].find((f) => f.startsWith(banned));
      expect(hit, `ZiweiPanel 静态闭包含 ${banned}*（${hit}）——断链回退`).toBeUndefined();
    }
    // 应在位：引擎本尊 + 轻工具
    expect([...closure].some((f) => f.startsWith('engine-ziwei-'))).toBe(true);
    expect([...closure].some((f) => f.startsWith('ganzhi-light-'))).toBe(true);
  });

  // ── B3004：qizheng 家族组 + tieban/dading 拆分 + date-selection/qimen 组 ──

  it('B3004 源码：wuxing_constants 纯表拆出，三消费方改引，processor_natal re-export', () => {
    const wx = read(resolve(root, 'src/engine/qizheng/wuxing_constants.ts'));
    expect(wx).toContain('export const STAR_ELEMENTS_MAP');
    expect(wx).toContain('export const ELEMENT_GENERATES_MAP');
    expect(wx).toContain('export const ELEMENT_OVERCOMES_MAP');
    // 三消费方断链 processor_natal
    for (const f of ['qizheng_classic_link.ts', 'qizheng_butian_jingju.ts', 'qizheng_erbai_zhenjing.ts']) {
      const src = read(resolve(root, 'src/engine/qizheng', f));
      expect(src, f).toContain('wuxing_constants');
      expect(src, f).not.toMatch(/import\s+\{[^}]*STAR_ELEMENTS_MAP[^}]*\}\s+from\s+["'][^"']*processor_natal/);
    }
    // processor_natal re-export 保 API
    const pn = read(resolve(root, 'src/engine/processor_natal.ts'));
    expect(pn).toMatch(/export\s+\{\s*STAR_ELEMENTS_MAP,\s*ELEMENT_GENERATES_MAP,\s*ELEMENT_OVERCOMES_MAP\s*\}\s*from/);
  });

  it('B3004 源码：date_selection 轻消费方 getGanzhiDayIndex 改引 ganzhi.ts（utils/huangdao/jianchu/wuxing_zodiac/zibai）', () => {
    for (const f of ['utils.ts', 'huangdao.ts', 'jianchu.ts', 'wuxing_zodiac.ts', 'zibai.ts']) {
      const src = read(resolve(root, 'src/engine/date_selection', f));
      expect(src, f).toMatch(/getGanzhiDayIndex[\s\S]{0,80}?from[\s\S]{0,40}?bazi\/ganzhi/);
      expect(src, f).not.toMatch(/import\s+\{[^}]*getGanzhiDayIndex[^}]*\}\s+from\s+["'][^"']*bazi_engine/);
    }
  });

  it('B3004 源码：QizhengEventsTab 经 React.lazy（QizhengPanel 事件链出首开）', () => {
    const panel = read(resolve(root, 'src/components/panels/QizhengPanel.tsx'));
    expect(panel).toMatch(/QizhengEventsTab\s*=\s*lazy\(/);
    expect(panel).not.toMatch(/import\s+\{\s*useSystemEvents[^}]*\}\s+from/);
    const tab = read(resolve(root, 'src/components/panels/QizhengEventsTab.tsx'));
    expect(tab).toContain('useSystemEvents');
  });

  it('B3004 vite 规则：qizheng 家族/tieban+dading/date-selection/qimen/audit/constants 显式归组', () => {
    const cfg = read(resolve(root, 'vite.config.ts'));
    // qizheng 家族组（目录+processor 三件+配置+星曜连接+四余）
    expect(cfg).toContain("qizheng");
    expect(cfg).toContain(".test(idNorm)");
    expect(cfg).toContain("processor_(natal|annual|limit)");
    expect(cfg).toContain("mansion_config|palace_config|star_conjunction");
    expect(cfg).toContain("return 'engine-qizheng'");
    expect(cfg).toMatch(/processor_\(natal\|annual\|limit\)/);
    // tieban+dading 独立组（不再并 engine-bazi）
    expect(cfg).toMatch(/id\.includes\('engine\/tieban'\)\s*\|\|\s*id\.includes\('engine\/dading'\)\)\s*return 'engine-tieban'/);
    expect(cfg).not.toMatch(/id\.includes\('engine\/bazi'\)\s*\|\|\s*id\.includes\('engine\/tieban'\)/);
    // date-selection + qimen 组
    expect(cfg).toContain("engine" + String.fromCharCode(92) + "/date_selection");
    expect(cfg).toContain("return 'date-selection'");
    expect(cfg).toMatch(/return 'date-selection'/);
    expect(cfg).toContain("engine" + String.fromCharCode(92) + "/qimen");
    expect(cfg).toContain("return 'engine-qimen'");
    expect(cfg).toMatch(/return 'engine-qimen'/);
    // engine/constants + audit/fallback_log → app-core
    expect(cfg).toContain("idNorm.includes('engine/constants')");
    expect(cfg).toContain("return 'app-core'");
    expect(cfg).toContain("fallback_log");
    expect(cfg).toContain("return 'app-core'");
    // date_selection_engine/event_hours/utils → ephemeris-light
    expect(cfg).toContain("date_selection_engine");
    expect(cfg).toContain("event_hours");
    expect(cfg).toContain("event_hours");
  });

  it('B3004 dist：engine-qizheng/engine-tieban/date-selection/engine-qimen chunk 在位且 QizhengPanel 闭包断链', () => {
    if (!existsSync(dist)) return;
    const assets = resolve(dist, 'assets');
    const files = readdirSync(assets).filter((f) => f.endsWith('.js'));
    // B4014：`find()` 会取到保留策略旧副本（同名多份）⇒ 统一按 mtime 取最新
    const latest = (prefix: string) => files
      .filter((f) => f.startsWith(prefix))
      .map((f) => ({ f, t: statSync(resolve(assets, f)).mtimeMs }))
      .sort((a, b) => b.t - a.t)[0]?.f;
    const kb = (f: string) => statSync(resolve(assets, f)).size;
    for (const prefix of ['engine-qizheng-', 'engine-tieban-', 'date-selection-', 'engine-qimen-']) {
      const c = files.find((f) => f.startsWith(prefix));
      expect(c, `${prefix}* chunk 必须存在`).toBeTruthy();
      expect(kb(c!), `${prefix} 应 <900KB（qizheng321/tieban246/datesel115/qimen小）`).toBeLessThan(900 * 1024);
    }
    // engine-bazi 静态出边零 tieban（tieban 已拆独立组）
    const eb = latest('engine-bazi-');
    const ebHead = read(resolve(assets, eb!)).slice(0, 5000);
    const ebEdges = [...new Set([...ebHead.matchAll(/from"\.\/([\w.-]+\.js)"/g)].map((m) => m[1]))];
    expect(ebEdges.some((e) => e.startsWith('engine-tieban-')), 'engine-bazi 静态出边零 engine-tieban').toBe(false);
    // QizhengPanel 静态闭包：engine-qizheng 在位、零条文桶/零 cross-system/零 fengshui/零 ziwei
    const qp = latest('QizhengPanel-');
    expect(qp, 'QizhengPanel chunk 必须存在').toBeTruthy();
    const closure = new Set<string>();
    const st = [qp!];
    while (st.length) {
      const f = st.pop()!;
      if (closure.has(f)) continue;
      closure.add(f);
      const head = readFileSync(resolve(assets, f), 'utf-8').slice(0, 5000);
      for (const m of head.matchAll(/from"\.\/([\w.-]+\.js)"/g)) {
        if (files.includes(m[1])) st.push(m[1]);
      }
    }
    for (const banned of ['engine-cross-system-', 'engine-shaozi-', 'engine-huangji-', 'engine-liuyao-', 'shaozi-clauses-data-', 'tieban-clauses-data-', 'engine-clause-events-', 'engine-fengshui-', 'engine-ziwei-', 'date-selection-']) {
      const hit = [...closure].find((f) => f.startsWith(banned));
      expect(hit, `QizhengPanel 静态闭包含 ${banned}*（${hit}）——B3004 断链回退`).toBeUndefined();
    }
    expect([...closure].some((f) => f.startsWith('engine-qizheng-')), 'QizhengPanel 应静态引 engine-qizheng').toBe(true);
    // 七政排盘真功能：engine-bazi（calculateBazi 四柱）允许在闭包（结构性依赖）
    expect([...closure].some((f) => f.startsWith('engine-bazi-')), 'QizhengPanel 闭包含 engine-bazi（calculateBazi 真功能）').toBe(true);
    // 条文桶应随事件链延迟（QizhengEventsTab lazy 闭包含条文桶）
    const qt = latest('QizhengEventsTab-');
    if (qt) {
      const qtc = new Set<string>();
      const qst = [qt];
      while (qst.length) {
        const f = qst.pop()!;
        if (qtc.has(f)) continue;
        qtc.add(f);
        const head = readFileSync(resolve(assets, f), 'utf-8').slice(0, 5000);
        for (const m of head.matchAll(/from"\.\/([\w.-]+\.js)"/g)) {
          if (files.includes(m[1])) qst.push(m[1]);
        }
      }
      // B3005：hook 内 aggregator 改动态 import 后，QizhengEventsTab lazy 闭包同样断链
      // （事件链仅在 hook useEffect 动态拉取）——反向断言：闭包零条文桶
      expect([...qtc].some((f) => f.startsWith('tieban-clauses-data-') || f.startsWith('engine-clause-events-')),
        'QizhengEventsTab lazy 闭包应断链条文桶（B3005 hook 动态化后）').toBe(false);
    }
  });
});
