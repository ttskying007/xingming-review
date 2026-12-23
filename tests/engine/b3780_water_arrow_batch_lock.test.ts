/**
 * B3780 — 水系流向箭头「每条 2 个 Mesh」= water 图层 100 个对象里的近一半
 *
 * 实测（B3779 后）：606 draw call / 26.4 fps；byLayer water **100**（每条水系：水面 + 光晕 + 2 箭头）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const SRC = fs.readFileSync(path.join(process.cwd(), 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts'), 'utf8');

describe('B3780 水系箭头合批', () => {
  it('锁1：箭头只收集参数，循环外统一 InstancedMesh + instanceColor', () => {
    expect(SRC).toContain('const arrowSpecs: { pos: THREE.Vector3; quat: THREE.Quaternion; color: number }[] = [];');
    expect(SRC).toContain('const arrowBatch = new THREE.InstancedMesh(');
    expect(SRC).toContain('arrowBatch.setColorAt(i, c.setHex(a.color));');
    expect(SRC).toContain('if (arrowBatch.instanceColor) arrowBatch.instanceColor.needsUpdate = true;');
  });

  it('锁2：循环里不再 new Mesh / new ConeGeometry（反证）', () => {
    /**
     * B4371（锁迁移）：原来用 `// B1030：**走向标签**` 当右边界，而 B4336 在这之前插了新的注释块
     * ⇒ 切片把后面的代码也包进来，`new THREE.Mesh(` 落在窗口内（**假红**）。
     * 改为以"箭头批量实例化"那一行为右边界（本锁真正关心的区间）。
     */
    const i = SRC.indexOf('// 流向箭头（中点与 3/4 处各一个');
    /**
     * 右边界取"箭头批量实例化"的**声明处**（`const arrowBatch =`），而不是第一次出现 `arrowBatch` 字样
     * —— 后者可能落在更靠后的注释里，把中间的水系缎带合批代码也圈进来（那里本就有 `new THREE.Mesh`）。
     */
    // 右边界：箭头循环结束后紧跟的**来去水标签**注释（B4336）。之后再往下的水系缎带合批本就有 Mesh，不该纳入本锁
    const j = SRC.indexOf('B4336 —— **来去水标签', i);
    expect(i).toBeGreaterThan(0);
    expect(j).toBeGreaterThan(i);
    const body = SRC.slice(i, j);
    expect(body).not.toContain('new THREE.Mesh(');
    expect(body).not.toContain('new THREE.ConeGeometry(');
    expect(body).toContain('arrowSpecs.push({');
  });

  it('锁3：批量仍挂水层、renderOrder 与单箭头一致（层级观感不变）', () => {
    expect(SRC).toContain('arrowBatch.renderOrder = 2;');
    expect(SRC).toContain("arrowBatch.userData = { type: 'water_arrow_batch', count: arrowSpecs.length };");
  });
});
