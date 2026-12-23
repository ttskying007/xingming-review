/**
 * B2595 功能页首次跳转慢治理 — 悬停预取/空闲预热/optimizeDeps 补缺 三件套锁（用户反馈批）
 *
 * 用户反馈（2026-10-09）：「首页展示页面很快，但跳转到功能页面时就十分慢」。
 * 根因双源：①面板全部 lazyWithRetry 动态 import——dev 首切面板触发全依赖树按需转换瀑布
 * （重面板数百模块），prod 首切面板才发起 chunk 网络请求；②optimizeDeps.include 缺
 * konva/react-konva/jpeg-js/pngjs 等 src 实际 import 的依赖——首访相关面板触发 esbuild
 * 重优化 + 全页 reload（B2514 清单遗漏族）。
 *
 * 修复：①SideNav 导航按钮 onMouseEnter/onFocus/onTouchStart 预取目标面板 chunk
 * （dev 提前转换 / prod 提前 fetch，模块缓存去重后点击零等待）；
 * ②App 挂载后 requestIdleCallback 错峰预热高频面板（不悬停直达的第二道网）；
 * ③optimizeDeps.include 补缺 11 项（与 manualChunks 拆包面对齐）。
 *
 * 锁采用文本级源码锚（不动态加载面板模块树，防测试自身拉起重依赖）：
 *  - panel_prefetch_map.ts 对 App.tsx 每个面板 loader 表达式逐条对齐（同步登记红线）；
 *  - SideNav 两处按钮（标准+compact）接线 hoverPrefetchProps；
 *  - App 空闲预热接线 prefetchPanels；
 *  - vite.config.ts include 含 B2595 补缺项。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(process.cwd());
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8');

/** 从 panel_prefetch_map.ts 提取 key → import 路径映射 */
function parsePrefetchMap(): Record<string, string> {
  const src = read('src/components/layout/panel_prefetch_map.ts');
  const map: Record<string, string> = {};
  const re = /^\s{2}(\w+):\s*\(\)\s*=>\s*import\("([^"]+)"\)/gm;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) map[m[1]] = m[2];
  return map;
}

/** 从 App.tsx 提取面板组件名 → import 路径映射（lazyWithRetry 声明行） */
function parseAppLazyImports(): Record<string, string> {
  const src = read('src/App.tsx');
  const map: Record<string, string> = {};
  const re = /const\s+(\w+)\s*=\s*lazyWithRetry\(\(\)\s*=>\s*import\('([^']+)'\)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) map[m[1]] = m[2];
  return map;
}

describe('B2595 面板预取三件套（功能页首次跳转慢治理）', () => {
  it('面板预取映射覆盖全部 PanelKey（30 键无遗漏）', () => {
    const map = parsePrefetchMap();
    const hooks = read('src/hooks/useActivePanel.ts');
    // PanelKey 联合类型成员提取：useActivePanel.ts L10-40 的 | "xxx" 行
    const typeBlock = hooks.slice(hooks.indexOf('export type PanelKey'), hooks.indexOf('export interface ActivePanelState'));
    const keys = [...typeBlock.matchAll(/\|\s*"([a-zA-Z]+)"/g)].map(m => m[1]);
    expect(keys.length).toBeGreaterThanOrEqual(30);
    for (const k of keys) {
      expect(map[k], `PanelKey "${k}" 未在 panel_prefetch_map.ts 登记——新增面板须同步登记预取映射`).toBeTruthy();
    }
  });

  it('预取 import 路径与 App.tsx lazy 声明逐条对齐（同 chunk 同转换缓存）', () => {
    const appMap = parseAppLazyImports();
    const prefetchMap = parsePrefetchMap();
    // ModuleGate/LoginGate 为门控组件而非导航面板，不在预取映射范围（SideNav 不直接导航到它们）
    const gateExempt = new Set(['ModuleGate', 'LoginGate', 'AnnouncementModalLazy']);
    // App.tsx 声明（组件名 → 路径）与预取映射（key → 路径）的路径集合必须一致：
    // 每条 App lazy import 路径都能在预取映射中找到同路径条目（大小写/后缀归一）
    const norm = (p: string) => p.replace(/^\.\/components\/tools\//, '../tools/').replace(/^\.\/components\//, '../panels/').replace(/\.tsx$/, '');
    const appPaths = Object.entries(appMap).map(([comp, p]) => [comp, norm(p)] as const);
    const prefetchPaths = new Set(Object.values(prefetchMap).map(p => p.replace('../', '')));
    for (const [comp, ap] of appPaths) {
      if (gateExempt.has(comp)) continue;
      // 归一化后按尾部文件名匹配（目录层级 App 用 ./ 相对、prefetch_map 用 ../ 相对）
      const tail = ap.split('/').pop()!;
      const hit = [...prefetchPaths].some(pp => pp.split('/').pop() === tail);
      expect(hit, `App lazy 面板 ${tail} 未被预取映射覆盖`).toBe(true);
    }
  });

  it('SideNav 标准与 compact 两处导航按钮均接线 hoverPrefetchProps', () => {
    const src = read('src/components/layout/SideNav.tsx');
    expect(src).toContain('import { hoverPrefetchProps, prefetchPanel } from "./panel_prefetch.ts";');
    // 标准模式 + compact 模式共两处按钮接线（B2595：双模式全覆盖）
    const wired = src.match(/\.\.\.hoverPrefetchProps\(item\.key\)/g) ?? [];
    expect(wired.length).toBe(2);
  });

  it('App 挂载后空闲预热高频面板（第二道网：直达点击不悬停）', () => {
    const src = read('src/App.tsx');
    // B3734 起同一行还导入了 setPrefetchPaused（分析期暂停）→ 锁能力而不是整行原文
    expect(src).toContain('from "./components/layout/panel_prefetch.ts";');
    expect(src).toMatch(/import \{[^}]*prefetchPanels[^}]*\} from "\.\/components\/layout\/panel_prefetch\.ts";/);
    expect(src).toMatch(/useEffect\(\(\)\s*=>\s*\{\s*\n\s*prefetchPanels\(\[/);
    // 高频面板至少覆盖八字/紫微/阴阳宅
    const m = src.match(/prefetchPanels\(\[([\s\S]*?)\]/);
    expect(m).toBeTruthy();
    const keys = m![1];
    for (const k of ['bazi', 'ziwei', 'fengshuiYin', 'fengshuiYang']) {
      expect(keys).toContain(`"${k}"`);
    }
  });

  it('vite.config optimizeDeps.include 补缺 B2514 遗漏族（首访触发重优化根治）', () => {
    const cfg = read('vite.config.ts');
    for (const dep of ['konva', 'react-konva', 'jpeg-js', 'pngjs', 'geotiff', 'maplibre-gl', 'motion/react', 'ephemeris', 'radix-ui', '@supabase/supabase-js']) {
      expect(cfg).toContain(`'${dep}'`);
    }
    expect(cfg).toMatch(/B2595/);
  });

  it('panel_prefetch 语义锚：幂等去重 + 失败静默清出（源码锚）', () => {
    const src = read('src/components/layout/panel_prefetch.ts');
    expect(src).toContain('prefetched.has(key)');
    expect(src).toContain('prefetched.add(key)');
    // 失败清出允许重试（注释行可隔于其间）
    expect(src).toContain('prefetched.delete(key);');
    expect(src).toMatch(/load\(\)\.catch/);
  });
});
