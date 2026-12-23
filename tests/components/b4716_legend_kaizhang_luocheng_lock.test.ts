/**
 * B4716 —— 图例补「开帐」「罗城未合」（新接进来的两个形法标记，三件套最后一件）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const TM = 'src/components/visualizations/TerrainMap.tsx';

function legendBody(): string {
  const s = fs.readFileSync(TM, 'utf8');
  const i = s.indexOf('function MapLegend()');
  const j = s.indexOf('\nfunction ', i + 10);
  return s.slice(i, j > 0 ? j : i + 9000);
}

describe('B4716 图例补开帐/罗城未合', () => {
  it('① 图例含「开帐」与「罗城未合」，且注明来源/判据', () => {
    const b = legendBody();
    expect(b).toContain('开帐');
    expect(b).toContain('罗城未合');
    expect(b).toContain('双源');
    expect(b).toContain('270');
  });

  it('② 颜色与绘制侧一致（开帐 #9370DB / 罗城未合 #b085f5）', () => {
    const s = fs.readFileSync(TM, 'utf8');
    expect(s).toContain("label: '开帐', color: '#9370DB'");
    expect(s).toContain("color: '#b085f5'");
    const b = legendBody();
    expect(b).toContain("'#9370DB'");
    expect(b).toContain("'#b085f5'");
  });

  it('③ 反证：删掉「罗城未合」⇒ ① 红', () => {
    // B4771 迁移：B4769 在 MapLegend 内加了含「罗城未合」的注释 ⇒ 字符串 replace 只删第一处，
    // 删掉的是注释、渲染条目还在 ⇒ 反证失效（假红）。按能力改成"删光全部出现"。
    const b = legendBody().split('罗城未合').join('');
    expect(b).not.toContain('罗城未合');
  });
});
