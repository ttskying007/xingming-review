/**
 * 前端零重算断言（dragon-vein-overhaul 检查点 6）
 *
 * 红线：龙脉几何/剪枝/排序只允许在后端完成；
 * 前端仅允许：a) 显示层显隐开关（veinHidden） b) 按 level 样式分组 c) 消费契约字段。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '..', '..');

/** 违规模式：对 veins 数组做几何相关的 filter/sort/map 重算（坐标推导） */
const FORBIDDEN_PATTERNS: Array<{ re: RegExp; why: string }> = [
  // distM 类内联距离计算过滤支脉（重构前的 useYinDerived dragonVeinsFiltered 已删除）
  {
    re: /const\s+distM\s*=\s*\(p/,
    why: '前端自行计算距穴距离分级过滤（应由后端 branchVeins 剪枝承担）',
  },
];

describe('检查点6：前端零重算', () => {
  const files = [
    'src/components/panels/yin/useYinDerived.ts',
    'src/components/panels/yin/YinMapView.tsx',
    'src/components/panels/yin/VeinListPanel.tsx',
    'src/components/panels/yin/useCesiumScene.ts',
    'src/components/visualizations/TerrainMap.tsx',
  ];

  it('无前端几何重算模式（distM 过滤等）', () => {
    for (const f of files) {
      const p = join(ROOT, f);
      if (!existsSync(p)) continue;
      const src = readFileSync(p, 'utf-8');
      for (const { re, why } of FORBIDDEN_PATTERNS) {
        expect(src.match(re), `${f} 违反零重算红线：${why}`).toBeNull();
      }
    }
  });

  it('渲染端消费契约：useYinDerived 直接使用 veinStandard 分支列表', () => {
    const src = readFileSync(join(ROOT, 'src/components/panels/yin/useYinDerived.ts'), 'utf-8');
    expect(src).toContain('veinStandard.branchVeins.map');
  });

  it('version 兜底：契约版本不一致时回退旧管线并输出告警', () => {
    const src = readFileSync(join(ROOT, 'src/components/panels/yin/useYinDerived.ts'), 'utf-8');
    expect(src).toContain('veinContractMismatch');
    expect(src).toContain('已回退旧渲染管线');
  });

  it('3D 渲染上限契约驱动（不硬编码 MAX_3D_VEINS 直连）', () => {
    const src = readFileSync(join(ROOT, 'src/components/panels/yin/useCesiumScene.ts'), 'utf-8');
    expect(src).toContain('maxDisplayBranches');
  });
});
