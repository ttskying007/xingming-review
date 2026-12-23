/**
 * B2985 住宅布局面板重引擎桥锁（前端性能 goal 首批核心）
 *
 * 瓶颈定性（2026-10-14 实测）：
 * - 面板静态 import designResidentialLayout/planRemedyPlacements/assessConstructionEvents/
 *   computeRoomLuckMap/analyzeOccupantBazi 五链 → manualChunks 卷入 engine-fengshui(1668KB)
 *   + 条文桶/八字引擎（静态闭包实测 49 模块 1869KB）→ 面板首开关键路径。
 * - dev :3000 冷开实测 9159ms / 335 模块请求；prod 冷开 open1 1212-1458ms。
 * 修复：五链全部经 loadFengshuiEngineModules() 幂等动态桥（挂载后 idle 后台加载），
 *      zodiacOfYear 抽离 utils/zodiac_cn.ts（UI 层零引擎依赖）。
 * 锁定：①面板无静态重引擎 import ②桥幂等锚 ③空数组短路语义 ④zodiac 转发契约 ⑤轻量工具存在性
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const ROOT = resolve(__dirname, '../..');
const PANEL_PATH = resolve(ROOT, 'src/components/panels/FengshuiHomeLayoutPanel.tsx');
const PANEL_SRC = readFileSync(PANEL_PATH, 'utf-8');

/** 运行时 import 语句（排除 import type）——与 B2985 依赖测绘脚本同口径 */
function staticRuntimeImports(src: string): { path: string; full: string }[] {
  const out: { path: string; full: string }[] = [];
  const re = /import\s*\{[^}]*\}\s*from\s*["']([^"']+)["']|import\s+(\w+)\s+from\s*["']([^"']+)["']|import\s*["']([^"']+)["']/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src)) !== null) {
    const p = m[1] || m[3] || m[4];
    if (p) out.push({ path: p, full: m[0] });
  }
  return out;
}

const HEAVY_PATTERNS = [
  'residential_layout_engine',
  'remedy_placement_engine',
  'room_luck_map',
  'mingli_fengshui',
  'shop_layout_engine',
  'engine/bazi/',
];

describe('b2985 住宅布局面板重引擎桥锁', () => {
  it('①面板无静态运行时重引擎 import（动态桥五链 + 轻链白名单）', () => {
    const imports = staticRuntimeImports(PANEL_SRC);
    const offenders = imports.filter((i) => {
      const p = i.path;
      if (p.includes('import(')) return false; // 防御：动态不匹配此 re
      return HEAVY_PATTERNS.some((h) => p.includes(h));
    });
    // 白名单：family_events 仅 type import（assessConstructionEvents 实现走桥）
    const feRuntime = imports.filter((i) => i.path.includes('family_events'));
    expect(feRuntime).toEqual([]); // 面板对 family_events 仅剩 import type，运行时零静态
    expect(offenders).toEqual([]);
  });

  it('②桥三锚：幂等缓存 + 空数组短路 + idle 后台加载', () => {
    expect(PANEL_SRC).toContain('let fengshuiEngineModules: FengshuiEngineModules | null = null;');
    expect(PANEL_SRC).toContain('let fengshuiEnginePromise: Promise<FengshuiEngineModules> | null = null;');
    // 空数组短路（引擎未就绪时事件推算与空数组语义一致）
    expect(PANEL_SRC).toContain('if (constructionEvents.length === 0) { setEventAssessments([]); return; }');
    // 挂载后 idle 加载（预取让路，不抢首开主线程）
    expect(PANEL_SRC).toContain('requestIdleCallback');
  });

  it('③桥模块清单 = 五链全集（residential/remedy/family_events/room_luck/mingli）', () => {
    const bridgeImports = [...PANEL_SRC.matchAll(/import\('([^']+)'\)/g)].map((m) => m[1]);
    for (const must of [
      'residential_layout_engine',
      'remedy_placement_engine',
      'family_events',
      'room_luck_map',
      'mingli_fengshui',
    ]) {
      expect(bridgeImports.some((p) => p.includes(must))).toBe(true);
    }
  });

  it('④zodiacOfYear 抽离：utils/zodiac_cn.ts 存在且 family_events 转发契约不破', async () => {
    const zodPath = resolve(ROOT, 'src/utils/zodiac_cn.ts');
    expect(existsSync(zodPath)).toBe(true);
    const zod = await import('../../src/utils/zodiac_cn');
    expect(zod.zodiacOfYear(1984)).toBe('鼠');
    expect(zod.zodiacOfYear(1990)).toBe('马');
    expect(zod.zodiacOfYear(2024)).toBe('龙');
    // 引擎侧转发契约（原 30 个家族调用点语义不变）
    const fe = await import('../../src/engine/fengshui/yang/family_events');
    expect(fe.zodiacOfYear(1984)).toBe('鼠');
  });

  it('⑤轻量消费端不再经 family_events 拉引擎（FamilyMemberInput/YangInputPanel）', () => {
    const fmi = readFileSync(resolve(ROOT, 'src/components/forms/FamilyMemberInput.tsx'), 'utf-8');
    expect(fmi).toContain("from '../../utils/zodiac_cn'");
    expect(fmi.split('\n').filter((l) => l.trimStart().startsWith('import')).join('\n')).not.toContain('family_events');
    const yip = readFileSync(resolve(ROOT, 'src/components/panels/yang/YangInputPanel.tsx'), 'utf-8');
    expect(yip).toContain("from '../../../utils/zodiac_cn'");
    expect(yip.split('\n').filter((l) => l.trimStart().startsWith('import')).join('\n')).not.toContain('family_events');
  });

  it('⑥disclaimer 兜底常量与引擎真值一致', async () => {
    const qf = await import('../../src/engine/fengshui/yang/qi_flow_physics');
    expect(PANEL_SRC).toContain('QI_FLOW_DISCLAIMER_FALLBACK');
    expect(PANEL_SRC).toContain(`'${qf.QI_FLOW_DISCLAIMER}'`);
  });

  it('⑦vite 归组：fengshui-light 白名单含 qi_flow_worker_client 与 graph_style，且先于 /fengshui/ 通配', () => {
    const vite = readFileSync(resolve(ROOT, 'vite.config.ts'), 'utf-8');
    expect(vite).toContain("return 'fengshui-light'");
    // 轻链白名单（B2985 首版遗漏 qi_flow_worker_client 致面板残留大 chunk 静态边——本锁防回退）
    expect(vite).toContain('qi_flow_worker_client');
    expect(vite).toContain('graph_style');
    // 顺序锚：fengshui-light 必须先于 /fengshui/ 通配（否则轻链被通配吞掉）
    const lightIdx = vite.indexOf("return 'fengshui-light'");
    const wildcardIdx = vite.indexOf("if (id.includes('/fengshui/')) return 'engine-fengshui'");
    expect(lightIdx).toBeGreaterThan(-1);
    expect(wildcardIdx).toBeGreaterThan(lightIdx);
  });
});
