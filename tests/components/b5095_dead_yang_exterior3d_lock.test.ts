/**
 * B5095 —— **死组件 `YangExterior3D`（459 行）+ 一个"自己测自己"的类型契约**
 *
 * 现场（2026-11-25）：
 * - `src/components/visualizations/YangExterior3D.tsx` **全仓零引用**（`src/` / `tests/` / `scripts/` 除自身外无命中）；
 * - **不进构建产物**（`dist/assets/` 无对应 chunk）；
 * - 唯一"引用"是 `tests/engine/terrain_3d_r6.test.ts` 的「类型契约」块，而那 4 条锁里 **3 条是自证**：
 *   `四象配置完整` / `24山名完整` / `评分颜色映射正确` 都是**在测试里定义字面量再断言字面量**，
 *   对产品 0 覆盖；唯一真实的那条只证明"默认导出是个函数"。
 * - 它还被 `exhaustive-deps` 标出"`luopanScale` 缺依赖" —— 而 **`luopanScale` 全仓没有任何消费者传**
 *   （组件本身没人用），于是那条警告连"修了有没有效果"都无从谈起。
 *
 * 同类先例：B5084 删 `ZiweiCard`（被 `ZiweiDeepCard` 取代）、AGENTS 记的 `YangLuopanOverlay`
 * （无引用，实际走 `YangMapCenterOverlay`）。该组件的注释写的就是"**在地图中心叠加 3D 场景**"，
 * 而这件事现由 `YangMapCenterOverlay` 承担（阳宅 `YangMapOverlays.tsx` 与门店面板都在用）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { stripComments } from '../../scripts/lib/comment_strip.mjs';

const walk = (dir: string, out: string[] = []) => {
  for (const n of fs.readdirSync(dir)) {
    const p = path.join(dir, n);
    const st = fs.statSync(p);
    if (st.isDirectory()) walk(p, out);
    else if (/\.(ts|tsx)$/.test(n)) out.push(p);
  }
  return out;
};

describe('B5095 死组件清理：YangExterior3D', () => {
  it('锁1：文件已删除', () => {
    expect(fs.existsSync('src/components/visualizations/YangExterior3D.tsx')).toBe(false);
  });

  it('锁2：全仓零引用（src / tests / scripts 都不许再提它）', () => {
    const hits: string[] = [];
    for (const dir of ['src', 'scripts']) {
      for (const f of walk(dir)) {
        if (fs.readFileSync(f, 'utf8').includes('YangExterior3D')) hits.push(f);
      }
    }
    /**
     * B5102b —— 判据从「白名单文件」改成「**剥注释后不许出现**」。
     * 台账/注释里会不断有人提到它（本锁、`terrain_3d_r6` 的说明、B5102 的“同族”引用），
     * 白名单每加一处就要改一次锁 —— 那是“锁位置”。真正要禁的是**代码里引用它**。
     */
    const SELF = 'tests/components/b5095_dead_yang_exterior3d_lock.test.ts'; // 本锁的断言必然点名它
    for (const f of walk('tests')) {
      if (f.split(path.sep).join('/') === SELF) continue;
      const raw = fs.readFileSync(f, 'utf8');
      if (!raw.includes('YangExterior3D')) continue;
      const code = stripComments(raw);
      expect(code.includes('YangExterior3D'), `代码里仍引用：${f.split(path.sep).join('/')}`).toBe(false);
    }
    expect(hits, `仍有引用：${hits.join(', ')}`).toEqual([]);
  });

  it('锁3（反证·防过度删除）：取代者 `YangMapCenterOverlay` 仍在，且真的被面板用着', () => {
    expect(fs.existsSync('src/components/visualizations/YangMapCenterOverlay.tsx')).toBe(true);
    const consumers = walk('src').filter((f) => {
      if (f.endsWith('YangMapCenterOverlay.tsx')) return false;
      return fs.readFileSync(f, 'utf8').includes('YangMapCenterOverlay');
    });
    // 至少两处真实使用（阳宅叠加 + 门店面板）
    expect(consumers.length).toBeGreaterThanOrEqual(2);
    expect(consumers.some((f) => f.includes('YangMapOverlays'))).toBe(true);
  });

  it('锁4（反证·只删该死的那块）：`terrain_3d_r6` 其余 4 个真契约段都还在', () => {
    const src = fs.readFileSync('tests/engine/terrain_3d_r6.test.ts', 'utf8');
    for (const keep of ['Web Mercator 瓦片坐标', 'YinTerrain3DConfig R6-1 字段', 'R6-3 图层同步 layer_sync', 'R6-2 forge3d 客户端']) {
      expect(src, `误删：${keep}`).toContain(keep);
    }
    // 旧的"类型契约"块必须消失
    expect(src).not.toContain("describe('YangExterior3D 类型契约'");
  });

  it('锁5：产物里没有它的 chunk（死代码不该进构建）', () => {
    if (!fs.existsSync('dist/assets')) return; // 未构建的机器跳过（不假红）
    const chunks = fs.readdirSync('dist/assets').filter((n) => /YangExterior3D/i.test(n));
    expect(chunks).toEqual([]);
  });
});
