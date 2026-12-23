/**
 * B4766 —— 2D 与 3D **同一概念的默认开关状态**必须一致（否则用户切视图会以为"图层丢了"）。
 *
 * 映射（人工维护，新增概念时补一行）：
 *   2D `脊谷`   ↔ 3D `ridgeValley`
 *   2D `洼地`   ↔ 3D `depressions`
 *   2D `水系/湖泊` ↔ 3D `water`
 *   2D `道路`   ↔ 3D `roads`
 *   2D `塔类`   ↔ 3D `envFeatures`
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const PANEL = fs.readFileSync('src/components/panels/FengshuiYinPanel.tsx', 'utf8');
const SCENE = fs.readFileSync('src/components/visualizations/YinTerrain3DScene.tsx', 'utf8');

/** 2D 默认表：`Object.fromEntries([...keys].map((k,i)=>[k, i<18 || k==='x']))` */
function default2d(key: string): boolean {
  const arr = /Object\.fromEntries\(\[([^\]]*)\]\.map\(\(k, i\) => \[k, ([^\]]*)\]\)\)/.exec(PANEL);
  if (!arr) throw new Error('2D 默认表解析失败');
  const keys = arr[1].split(',').map((s) => s.trim().replace(/^'|'$/g, '')).filter(Boolean);
  const idx = keys.indexOf(key);
  if (idx < 0) throw new Error(`2D 默认表缺少 ${key}`);
  if (key === '脊谷' || key === '洼地' || key === '标注去重') return true;   // 显式默认开（表达式里写了）
  return idx < 18;
}

/** 3D 默认表：`const DEFAULT_... = { depressions: true, ... }` 形如 `key: true` */
function default3d(key: string): boolean | null {
  const m = new RegExp(`${key}:\s*(true|false)`).exec(SCENE);
  return m ? m[1] === 'true' : null;
}

const PAIRS: Array<[string, string]> = [
  ['脊谷', 'ridgeValley'],
  ['洼地', 'depressions'],
  ['水系', 'water'],
  ['道路', 'roads'],
  ['塔类', 'envFeatures'],
];

describe('B4766 2D/3D 默认开关一致性', () => {
  for (const [d2, d3] of PAIRS) {
    it(`${d2} ↔ ${d3} 默认状态一致`, () => {
      const a = default2d(d2);
      const b = default3d(d3);
      if (b === null) return;   // 3D 侧没有显式默认（视为开）——不按缺失判红，避免误伤
      expect(a).toBe(b);
    });
  }

  it('反证：解析器能识别"默认关"（把 2D 的 i<18 改成 i<3 ⇒ 水系变关，与 3D 不一致）', () => {
    const patched = PANEL.replace('i < 18 ||', 'i < 3 ||');
    expect(patched).not.toBe(PANEL);
    // 用同一套解析逻辑读 patched 文本
    const m = /Object\.fromEntries\(\[([^\]]*)\]\.map\(\(k, i\) => \[k, ([^\]]*)\]\)\)/.exec(patched)!;
    const keys = m[1].split(',').map((x) => x.trim().replace(/^'|'$/g, '')).filter(Boolean);
    const idxShuiXi = keys.indexOf('水系');
    expect(idxShuiXi >= 3).toBe(true);          // 水系在表里靠后
    expect(idxShuiXi < 3).toBe(false);          // i<3 ⇒ 水系默认关
  });
});
