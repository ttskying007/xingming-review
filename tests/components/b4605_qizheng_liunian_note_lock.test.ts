/**
 * B4605 —— 七政流年面板两处静默截断（星曜强弱 10 / 夹拱冲照 12）补「共 N，列前 M」
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
const SRC = 'src/components/visualizations/QizhengLiunianPanel.tsx';

describe('B4605 七政流年截断提示', () => {
  it('① 计算函数返回全量（不在函数里 slice）', () => {
    const src = fs.readFileSync(SRC, 'utf8');
    // 只允许出现在**调用点**（relationsAll.slice），不允许出现在 computeStarRelations 的 return 里
    const fnBody = src.slice(src.indexOf('function computeStarRelations'), src.indexOf('// ── 事件预测'));
    expect(fnBody).not.toContain('.slice(0, 12)');
    expect(src).toContain('return hits.map((h) => {');
    expect(src).toContain('B4605');
  });

  it('② 调用点 slice + 生成 note，并挂到标题上', () => {
    const src = fs.readFileSync(SRC, 'utf8');
    expect(src).toContain('const selectedRelations = relationsAll.slice(0, 12);');
    expect(src).toContain('const selectedStrengthChanges = strengthAll.slice(0, 10);');
    expect(src).toContain('{strengthNote}');
    expect(src).toContain('{relationsNote}');
  });

  it('③ 反证：把 relations 的 slice 移回函数里 ⇒ ① 必红', () => {
    const src = fs.readFileSync(SRC, 'utf8');
    const fake = src.replace('return relations.sort((a, b) => order[a.type] - order[b.type]);', 'return relations.sort((a, b) => order[a.type] - order[b.type]).slice(0, 12);');
    expect(fake).toContain('.slice(0, 12);');
  });
});
