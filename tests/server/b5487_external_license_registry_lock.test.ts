/** B5487 —— 第三方许可台账：NC 不得进运行时，三项决定必须落盘 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const doc = fs.readFileSync('docs/第三方数据许可台账_20261204.md', 'utf8');

describe('B5487 第三方许可台账', () => {
  it('① 三项决定都是保守取值', () => {
    expect(doc).toContain('B：仅本地研究，不进运行时');
    expect(doc).toContain('A：仅手动');
    expect(doc).toContain('A：是');
  });
  it('② NC 明确禁入运行时', () => {
    expect(doc).toContain('CC BY-NC-SA 4.0');
    expect(doc).toContain('不得进入 `src/`、`server/`、`dist/`、导出报告');
    expect(doc).toContain('**禁入**');
  });
  it('③ 未核验 = 不引入运行时', () => {
    expect(doc).toContain('未核验 = 不引入运行时');
    expect(doc).toContain('拒绝（生物特征）');
    expect(doc).toContain('拒绝（外部接口）');
  });
  it('④ 运行时目录不得出现 NC 语料仓库名', () => {
    for (const dir of ['src', 'server']) {
      const hits = fs.readdirSync(dir, { recursive: true })
        .filter((f) => /\.(ts|tsx|js|mjs|json)$/.test(String(f)))
        .filter((f) => {
          try { return fs.readFileSync(`${dir}/${f}`, 'utf8').includes('nihai-diji-corpus'); } catch { return false; }
        });
      expect(hits).toEqual([]);
    }
  });
});
