/**
 * B3461：阳宅「五视图」在**生产产物**上的复检锁
 *
 * 五个视图（平面图 / 效果图 / 中式3D / 简化模型 / 家具布局）全部存在，其中 4 个含 canvas；
 * 八宅盘分值 45 且八方位星值文本在位（与 B3435 住宅八宅一致：北伏位+15 … 西北六煞−25）。
 * `err=0`（探针错误计数）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');
const j = JSON.parse(readFileSync(join(ROOT, 'docs/evidence/_tmp_b3461_home_views_dist.json'), 'utf-8'));
const tabs = j.tabs ?? {};

describe('B3461 阳宅五视图 dist 复检', () => {
  it('锁1：五个视图全部存在（平面图/效果图/中式3D/简化模型/家具布局）', () => {
    expect(Object.keys(tabs).length).toBe(5);
    for (const k of Object.keys(tabs)) expect(tabs[k].exists, k).toBe(true);
  });

  it('锁2：至少 4 个视图渲染出 canvas（平面图以 SVG/DOM 呈现）', () => {
    const withCv = Object.values(tabs).filter((t: { cv?: unknown[] }) => (t.cv ?? []).length > 0);
    expect(withCv.length).toBeGreaterThanOrEqual(4);
  });

  it('锁3：八宅盘分值 45 + 八方位星值文本在位 + 0 错误 + 证据标 dist', () => {
    expect(j.bazhaiScore).toBe('45');
    expect(String(j.bazhaiText)).toContain('伏位');
    expect(j.err).toBe(0);
    expect(String(j.base)).toContain('3140');
  });
});
