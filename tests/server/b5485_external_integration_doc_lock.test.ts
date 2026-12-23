/** B5485 —— 外部能力整合评估：不得悄悄变成「直接安装第三方 skill」 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const doc = fs.readFileSync('docs/外部能力整合评估_20261204.md', 'utf8');

describe('B5485 外部能力整合评估', () => {
  it('① 四个 GitHub 源都在（含许可结论）', () => {
    for (const u of [
      'Renhuai123/ziwei-doushu',
      'Renhuai123/nihai-diji-corpus',
      'voidforall/fengshui.skill',
      'dhicoc/chinese-traditional-wisdom-skill',
    ]) expect(doc).toContain(u);
    expect(doc).toContain('CC BY 4.0');
    expect(doc).toContain('CC BY-NC-SA');
    expect(doc).toContain('MIT');
  });
  it('② 明确「不安装 / 不执行 / NC 不入商用」', () => {
    expect(doc).toContain('不安装、不运行任何第三方 Skill 脚本');
    expect(doc).toContain('不执行第三方 `scripts/**`');
    expect(doc).toContain('NC 一律不入运行时');
    expect(doc).toContain('禁商用');
  });
  it('③ 分期有验收（P1/P2/P3 + oracle 不进 bundle）', () => {
    expect(doc).toContain('### P1：PD 古籍入库');
    expect(doc).toContain('### P2：dev-only 对拍 oracle');
    expect(doc).toContain('不进 bundle、不进默认 CI');
    expect(doc).toContain('### P3：AI 阐释三层范式');
  });
});
