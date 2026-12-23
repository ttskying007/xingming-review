/**
 * B2987 面板切换管线治理锁（前端性能 goal 第二批，B2986 测量实锤驱动）
 *
 * B2986 实测定谳（docs/问题发现台账.md 三百八十四）：
 *  - 面板首开 ~1s = AnimatePresence mode="wait" 退场串行（实测 236-360ms，
 *    mode="wait" 下新面板 lazy 挂载被阻塞至旧面板 exit 完成）+ 挂载 Layout ~700ms；
 *  - store 首开 1347ms 含 chunk 网络等待（fengshuiStoreLayout/graveRelocation/
 *    fengshuiOpenDate 不在 App 空闲预热清单，loader 已在 panel_prefetch_map.ts）。
 *
 * 本批两处改动（均 App.tsx 单文件）：
 *  1. AnimatePresence mode="wait"→"popLayout"（exit 元素脱流重叠淡出，新面板立即挂载）
 *     + exit 精简（去 y 位移防 popLayout 布局跳变）+ duration 0.3→0.18；
 *  2. 空闲预热清单补全 3 面板 + stagger 600→400。
 *
 * 锁为源码文本锚（AnimatePresence 是 motion/react 运行时行为，jsdom 无法真实测量；
 * 语义效果由实机探针 _tmp_b2987_phase.mjs 复测验证，非 vitest 范围）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(process.cwd());
const appSrc = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf8');

describe('B2987 面板切换管线治理（退场串行消除 + 预热清单补全）', () => {
  it('① AnimatePresence 禁用 mode="wait"（退场串行根因，B2986 实测 236-360ms/切换）', () => {
    expect(appSrc).not.toMatch(/mode="wait"/);
    expect(appSrc).toMatch(/mode="popLayout"/);
    // B2987 注释锚在位（防误回退）
    expect(appSrc).toMatch(/B2987：原串行 wait 模式改 popLayout/);
  });

  it('② exit 精简去 y 位移（popLayout 下 exit 元素脱流，y 位移会露底）', () => {
    // exit={{ opacity: 0, scale: 0.99 }} —— 不含 y
    expect(appSrc).toMatch(/exit=\{\{\s*opacity:\s*0,\s*scale:\s*0\.99\s*\}\}/);
  });

  it('③ duration 压缩至 0.18（0.3 过长，B2986 测量支撑）', () => {
    expect(appSrc).toMatch(/transition=\{\{\s*duration:\s*0\.18,\s*ease:\s*"easeOut"\s*\}\}/);
  });

  it('④ 空闲预热清单补全 3 风水面板（store/reloc/openDate）', () => {
    const m = appSrc.match(/prefetchPanels\(\[([\s\S]*?)\],\s*(\d+)\)/);
    expect(m).toBeTruthy();
    const keys = m![1];
    for (const k of ['bazi', 'ziwei', 'fengshuiYin', 'fengshuiYang']) {
      expect(keys).toContain(`"${k}"`); // B2595 原清单保持
    }
    for (const k of ['fengshuiStoreLayout', 'graveRelocation', 'fengshuiOpenDate']) {
      expect(keys).toContain(`"${k}"`); // B2987 补全
    }
    expect(Number(m![2])).toBe(400); // stagger 600→400
  });

  it('⑤ 预取语义不变：panel_prefetch_map.ts 仍覆盖全部 PanelKey（B2595 锁联动）', () => {
    const mapSrc = fs.readFileSync(path.join(ROOT, 'src/components/layout/panel_prefetch_map.ts'), 'utf8');
    for (const k of ['fengshuiStoreLayout', 'graveRelocation', 'fengshuiOpenDate']) {
      expect(mapSrc).toMatch(new RegExp(`^\\s{2}${k}:\\s*\\(\\)\\s*=>\\s*import\\(`, 'm'));
    }
  });
});
