/**
 * B5099 —— **死 prop：组件声明并解构，但函数体里一次也不用**
 *
 * 现场（2026-11-25，全仓扫 `.tsx`）：
 * | 组件 | 死 prop | 为什么有害 |
 * |---|---|---|
 * | `yin/YinToolbar` | `luopanLayers/setLuopanLayers/luopanOpacity/setLuopanOpacity/luopanSize/setLuopanSize/luopanColor/setLuopanColor`（8 个） | 罗盘控制已由右侧浮层 `YinLuopanDock` 接手；工具栏**只解构不用**，让“工具栏有罗盘控制”这个印象一直成立 |
 * | `visualizations/Terrain3DView` | `waterGate/mingTang/mingTangDetail/mountainLayers/qinXing/luopanLayers/luopanOpacity/sitting`（8 个） | `YinMapView` 的 `viewMode==='3d'` 分支**照样在传**，而组件一次也没画 ⇒ 用户以为 3D 里有水口/明堂/朝案山/禽星，实际什么都没有（B4781 `nineStarData/huangQuan` 同族） |
 *
 * 与 B5095（整组件死）不同：这里**组件是活的**，只是若干入参是死的 ——
 * 所以判据不是“删文件”，而是“**声明/解构/传参三处一起删**，并反证该真正的实现方还在”。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { stripComments } from '../../scripts/lib/comment_strip.mjs';

const walk = (d: string, o: string[] = []): string[] => {
  for (const n of fs.readdirSync(d)) {
    const p = path.join(d, n);
    const st = fs.statSync(p);
    if (st.isDirectory()) walk(p, o);
    else if (/\.tsx$/.test(n)) o.push(p);
  }
  return o;
};

/**
 * 找出“声明并解构、但函数体一次也不用”的 prop。
 *
 * B5101 —— 检测器**收窄**（原版会误判三类，都是“闸门自己不准”）：
 * ① 内联类型字面量的 helper（`function InfoRow({label,value}: {label:string;value:string})`）——
 *    非贪婪匹配会跨到下一个函数，把别人的 `children` 算进来；
 * ② 重命名解构（`currentAge: extAge`）—— 应该查 `extAge` 而不是 `currentAge`；
 * ③ `_` 前缀（`zIndex: _zIndex`）—— 约定即“有意不用”。
 * 只认 `{ … }: NamedProps` 形式：命中率下降，但**每条都能人工核对**。
 */
function deadPropsOf(file: string): { comp: string; dead: string[] } | null {
  const src = fs.readFileSync(file, 'utf8');
  const m = src.match(/(?:export\s+default\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(\s*\{([^{}]{0,600}?)\}\s*:\s*([A-Za-z_$][\w$]*)\s*\)/);
  if (!m) return null;
  const checks: { prop: string; ident: string }[] = [];
  for (const part of m[2].split(',')) {
    const t = part.trim();
    if (!t || t.startsWith('...')) continue;
    const noDefault = t.split('=')[0].trim();
    const colon = noDefault.indexOf(':');
    if (colon > 0) {
      const prop = noDefault.slice(0, colon).trim();
      const ident = noDefault.slice(colon + 1).trim();
      if (/^[A-Za-z_$][\w$]*$/.test(prop) && /^[A-Za-z_$][\w$]*$/.test(ident)) checks.push({ prop, ident });
    } else if (/^[A-Za-z_$][\w$]*$/.test(noDefault)) {
      checks.push({ prop: noDefault, ident: noDefault });
    }
  }
  const body = src.slice((m.index ?? 0) + m[0].length);
  const dead = checks
    .filter((c) => !c.ident.startsWith('_'))
    .filter((c) => !new RegExp('\\b' + c.ident + '\\b').test(body))
    .map((c) => (c.prop === c.ident ? c.prop : `${c.prop}(as ${c.ident})`));
  return { comp: m[1], dead };
}

describe('B5099 死 prop 清理 + 棘轮', () => {
  it('锁1：`YinToolbar` 不再有罗盘 8 个死 prop（声明/解构/传参三处都清）', () => {
    const toolbar = stripComments(fs.readFileSync('src/components/panels/yin/YinToolbar.tsx', 'utf8'));
    for (const p of ['luopanLayers', 'setLuopanLayers', 'luopanOpacity', 'setLuopanOpacity', 'luopanSize', 'setLuopanSize', 'luopanColor', 'setLuopanColor']) {
      expect(new RegExp('\\b' + p + '\\b').test(toolbar), `YinToolbar 仍在提 ${p}`).toBe(false);
    }
    const panel = stripComments(fs.readFileSync('src/components/panels/FengshuiYinPanel.tsx', 'utf8'));
    // 传给 YinToolbar 的那 8 行必须消失（但传给 YinLuopanDock 的必须还在，见锁2）
    const toolbarBlock = panel.slice(panel.indexOf('<YinToolbar'), panel.indexOf('/>', panel.indexOf('<YinToolbar')));
    for (const p of ['luopanLayers=', 'luopanOpacity=', 'luopanSize=', 'luopanColor=']) {
      expect(toolbarBlock, `调用方还在向 YinToolbar 传 ${p}`).not.toContain(p);
    }
  });

  it('锁2（反证·该有的还在）：罗盘控制由 `YinLuopanDock` 承担（四项 handler 都能改）', () => {
    const dock = fs.readFileSync('src/components/panels/yin/YinLuopanDock.tsx', 'utf8');
    for (const p of ['setLuopanSize', 'setLuopanLayers', 'setLuopanOpacity', 'setLuopanColor']) {
      expect(dock, `YinLuopanDock 缺 ${p}`).toContain(p);
    }
    const panel = fs.readFileSync('src/components/panels/FengshuiYinPanel.tsx', 'utf8');
    const dockBlock = panel.slice(panel.indexOf('<YinLuopanDock'), panel.indexOf('/>', panel.indexOf('<YinLuopanDock')));
    for (const p of ['setLuopanSize', 'setLuopanLayers', 'setLuopanOpacity', 'setLuopanColor']) {
      expect(dockBlock, `面板没向 YinLuopanDock 传 ${p}`).toContain(p);
    }
  });

  it('锁3：`Terrain3DView` 的 8 个死 prop 已删（且调用方不再传）', () => {
    const view = stripComments(fs.readFileSync('src/components/visualizations/Terrain3DView.tsx', 'utf8'));
    const body = view.slice(view.indexOf('export interface Terrain3DViewProps'), view.indexOf('export default function Terrain3DView'));
    for (const p of ['waterGate', 'mingTang', 'mingTangDetail', 'mountainLayers', 'qinXing', 'luopanLayers', 'luopanOpacity', 'sitting']) {
      // 用 `p?:` / `p,` 形态判，避免 `mingTangCenter` 之类前缀误伤
      expect(new RegExp('\b' + p + '\s*[?:]').test(body), `接口里仍有 ${p}`).toBe(false);
    }
    const mapView = stripComments(fs.readFileSync('src/components/panels/yin/YinMapView.tsx', 'utf8'));
    const start = mapView.indexOf('<Terrain3DViewLazy');
    const block = mapView.slice(start, mapView.indexOf('/>', mapView.indexOf('onToggleLayer', start)));
    for (const p of ['waterGate={', 'mingTang={', 'mountainLayers={', 'qinXing={', 'mingTangDetail={', 'luopanLayers={', 'luopanOpacity={', 'sitting={']) {
      expect(block, `YinMapView 仍在向 Terrain3DView 传 ${p}`).not.toContain(p);
    }
  });

  it('锁4（反证·只删该死的那一半）：全要素 3D（`YinTerrain3DScene`）仍收这些要素', () => {
    const scene = fs.readFileSync('src/components/visualizations/YinTerrain3DScene.tsx', 'utf8');
    // 注意：明堂在 `YinTerrain3DScene` 里是以 `mingTangCenter/mingTangArea` 的形式接的，
    // 不是 `mingTangDetail` ⇒ 反证清单里不能写它（否则锁自己假红）。
    for (const p of ['waterGate', 'mountainLayers', 'qinXing', 'mingTangCenter']) {
      expect(scene, `YinTerrain3DScene 缺 ${p}`).toContain(p);
    }
  });

  it('锁5：B5101 清掉的 4 个「冗余 prop」不许回来（接口 + 调用点两处）', () => {
    /**
     * 调用点必须**按元素块**判：同名 prop 在别的组件上通常是合法的
     * （实测 `ReportLayout.tsx` 里 `baziScoring={baziScoring}` 另有两处在给别的组件传）。
     */
    const blockOf = (src: string, tag: string): string => {
      const start = src.indexOf('<' + tag);
      expect(start, `找不到 <${tag}`).toBeGreaterThan(-1);
      const end = src.indexOf('/>', start);
      return src.slice(start, end > 0 ? end : start + 2000);
    };
    const cases: { file: string; prop: string; caller: string; tag: string }[] = [
      { file: 'src/components/visualizations/EventCrossValidationView.tsx', prop: 'title?:', caller: 'src/components/panels/OverviewPanel.tsx', tag: 'EventCrossValidationView' },
      { file: 'src/components/report/sections/DayunSection.tsx', prop: 'baziScoring?:', caller: 'src/components/report/ReportLayout.tsx', tag: 'DayunSection' },
      { file: 'src/components/report/sections/CrossValidationSection.tsx', prop: 'kinship?:', caller: 'src/components/report/ReportLayout.tsx', tag: 'CrossValidationSection' },
      { file: 'src/components/panels/DadingPanel.tsx', prop: 'isDeep?:', caller: 'src/App.tsx', tag: 'DadingPanel' },
    ];
    for (const c of cases) {
      const decl = stripComments(fs.readFileSync(c.file, 'utf8'));
      expect(decl, `${c.file} 接口里仍有 ${c.prop}`).not.toContain(c.prop);
      const block = blockOf(stripComments(fs.readFileSync(c.caller, 'utf8')), c.tag);
      const propName = c.prop.replace('?:', '=');
      expect(block, `${c.caller} 的 <${c.tag}> 仍在传 ${propName}`).not.toContain(propName);
    }
  });

  /**
   * B5101 —— **不再保留正则版“死 prop 棘轮”**。
   *
   * 试过两版自动扫描，都能在同一份代码上给出 9 / 133 两种结果：
   * `[\s\S]{0,900}` 版会跨过上一个函数（把别人的 `children` 算进来），
   * “参数块里不许有花括号”版又会把 JSX 调用点扫进参数。
   * ⇒ 自动判据在这里**不可靠**，硬当棘轮只会给后续批次制造假红（闸门自己不准比没闸门更糟）。
   * 剩下的死 prop 改为**台账里的人工清单**，修一个划掉一个；本文件只锁“**已修掉的 16+4 个不许回来**”。
   */
});
