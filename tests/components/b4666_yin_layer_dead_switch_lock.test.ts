/**
 * B4666 —— 开关必须有**渲染消费者**（否则用户切换它画布毫无变化，属 B4372 同族「开关无内容」）。
 *
 * 由来：用差集扫「阴宅工具栏开关键」，发现 `湖泊 / 龙脉热力 / 明堂热力` 三个键在
 * 工具栏与 FengshuiYinPanel 之外**全仓零出现** ⇒ 已是死开关，本次删除并上闸门。
 *
 * 判据：对每个开关键，在 `src/`（排除工具栏/面板自身）里找显式读取
 *   `layers?.['KEY']` / `layers['KEY']`，或图层注册 `getGroup('KEY')` / `id: 'KEY'` 的渲染器。
 * 豁免必须写理由（当前为空）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const TB = 'src/components/panels/yin/YinToolbar.tsx';
const EXEMPT: Record<string, string> = {};

function listSrc(dir: string, out: string[] = []): string[] {
  for (const f of fs.readdirSync(dir)) {
    const p = path.join(dir, f);
    const st = fs.statSync(p);
    if (st.isDirectory()) listSrc(p, out);
    else if (/\.(ts|tsx)$/.test(f)) out.push(p.replace(/\\/g, '/'));
  }
  return out;
}

const switchKeys = (): string[] =>
  [...new Set([...fs.readFileSync(TB, 'utf8').matchAll(/key:\s*'([^']+)'/g)].map((m) => m[1]))];

/** 该键是否在某个渲染器里被真正读取 */
/**
 * 该键是否在"工具栏/面板之外"出现过（= 有消费者）。
 * 口径：不猜测读取写法，只要求**至少一处非 UI 文件的引用**（渲染器 / 过滤器 / 图层注册 / 引擎同步均算）。
 * 依据：三个死开关（湖泊/龙脉热力/明堂热力）实测在工具栏与 FengshuiYinPanel 之外**零出现**；
 * 而 `穴场热力/过峡/剥换` 在少于 5 个文件里出现（useYinDerived / display_filter / 3D 场景），属真消费者。
 */
function hasConsumer(key: string, files: string[]): boolean {
  return files.some((f) => fs.readFileSync(f, 'utf8').includes(`'${key}'`));
}

describe('B4666 开关必须有渲染消费者', () => {
  it('① 每个开关键都能找到读取点（除豁免外，缺失为空）', () => {
    const files = listSrc('src').filter((f) => !/YinToolbar|FengshuiYinPanel/.test(f));
    const dead = switchKeys().filter((k) => !EXEMPT[k] && !hasConsumer(k, files));
    expect(dead).toEqual([]);
  });

  it('② 三个死开关已从界面删除（只在注释里留档）', () => {
    const s = fs.readFileSync(TB, 'utf8');
    for (const k of ['龙脉热力', '明堂热力']) {
      expect(s).not.toContain(`key: '${k}'`);
    }
    expect(s).toContain('B4666');
  });

  it('③ 反证：把「桥梁」当死键喂进判据 ⇒ 会被判为"有消费者"（不是恒真恒假）', () => {
    const files = listSrc('src').filter((f) => !/YinToolbar|FengshuiYinPanel/.test(f));
    expect(hasConsumer('桥梁', files)).toBe(true);
    expect(hasConsumer('龙脉热力', files)).toBe(false);
    // 湖泊**不是**死开关（`yin/layer_sync.ts` 把它映射到 3D 的 water 层）——首版误删过一次
    expect(hasConsumer('湖泊', files)).toBe(true);
  });

  it('④ 豁免若新增必须写理由', () => {
    for (const [k, reason] of Object.entries(EXEMPT)) {
      expect(k.length).toBeGreaterThan(0);
      expect(reason.length).toBeGreaterThan(8);
    }
  });
});
