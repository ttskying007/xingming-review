/**
 * B5102 —— 三个「看着在用、其实全死」的入口
 *
 * | 位置 | 事实 | 为什么要动 |
 * |---|---|---|
 * | `panels/StarCoordinatesPanel.tsx`（99 行） | `src/` `tests/` `scripts/` **零引用**，`dist/assets` 无 chunk | 与 B5095 的 `YangExterior3D` 同族：星坐标早已由 `AstroChartSVG` / `QizhengChartSVG` / `ZiweiQizhengSection` 三个活组件渲染，它只是一份没接上的旧实现 |
 * | `FloorPlanEditor.stageHeight` | 调用方传 `stageHeight={450}`，组件**只解构不用**（G54 自适应后高度由宽度推，`stageWidth` 仍在用） | 叫“高度”却改不了高度 —— 传参方会以为能调 |
 * | `IsometricRenderer.onRoomClick` | **没有任何调用方传它** | 房间点击从未接上；留个 handler prop 会让人以为“已经能点” |
 *
 * 三个都不是“以后可能用”：它们现在就在让读者对产品能力产生错误印象。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { stripComments } from '../../scripts/lib/comment_strip.mjs';

const walk = (dir: string, out: string[] = []): string[] => {
  for (const n of fs.readdirSync(dir)) {
    const p = path.join(dir, n);
    const st = fs.statSync(p);
    if (st.isDirectory()) walk(p, out);
    else if (/\.(ts|tsx)$/.test(n)) out.push(p);
  }
  return out;
};

const ALLOWED = new Set([
  'tests/components/b5102_dead_entries_cleanup_lock.test.ts', // 本文件（判据本身必然提到这些名字）
]);

describe('B5102 死入口清理', () => {
  it('锁1：`StarCoordinatesPanel.tsx` 已删除且全仓零引用', () => {
    expect(fs.existsSync('src/components/panels/StarCoordinatesPanel.tsx')).toBe(false);
    const hits: string[] = [];
    for (const dir of ['src', 'tests', 'scripts']) {
      for (const f of walk(dir)) {
        const rel = f.split(path.sep).join('/');
        if (ALLOWED.has(rel)) continue;
        if (fs.readFileSync(f, 'utf8').includes('StarCoordinatesPanel')) hits.push(rel);
      }
    }
    expect(hits, `仍有引用：${hits.join(', ')}`).toEqual([]);
  });

  it('锁2（反证·内容没丢）：星坐标仍由三个活组件渲染 `StarPosition`', () => {
    for (const f of ['src/components/astro/AstroChartSVG.tsx', 'src/components/visualizations/QizhengChartSVG.tsx', 'src/components/report/sections/ZiweiQizhengSection.tsx']) {
      expect(fs.readFileSync(f, 'utf8'), `${f} 不再碰 StarPosition`).toContain('StarPosition');
    }
  });

  it('锁3：`FloorPlanEditor.stageHeight` 与 `IsometricRenderer.onRoomClick` 已从接口/解构/传参三处清掉', () => {
    // 剥注释再判（B5102 的说明注释里必然出现这些名字）
    const editor = stripComments(fs.readFileSync('src/components/visualizations/FloorPlanEditor.tsx', 'utf8'));
    expect(editor).not.toMatch(/stageHeight\s*[?:=]/);
    // 反证：`stageWidth` 仍在用（不是把两个一起删了）
    expect(editor).toContain('stageWidth = 800');
    expect(editor).toContain('useState(stageWidth)');

    const iso = stripComments(fs.readFileSync('src/components/visualizations/IsometricRenderer.tsx', 'utf8'));
    expect(iso).not.toContain('onRoomClick');

    const modals = stripComments(fs.readFileSync('src/components/panels/yang/YangModals.tsx', 'utf8'));
    expect(modals).not.toContain('stageHeight');
    expect(modals).toContain('stageWidth={780}'); // 反证：另一个尺寸参数还在传
  });

  it('锁4：产物里没有它的 chunk（死代码不该进构建）', () => {
    if (!fs.existsSync('dist/assets')) return; // 未构建的机器跳过（不假红）
    expect(fs.readdirSync('dist/assets').filter((n) => /StarCoordinates/i.test(n))).toEqual([]);
  });
});
