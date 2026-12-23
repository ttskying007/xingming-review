import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * B812：阳宅流派详批定向 details 渲染守门
 *
 * 缺口：yanggong details.facingResult.notes（向法判定文本）与
 * xingfa details.fourSymbols（四兽得分）引擎产出但前端零消费——
 * 用户在吉凶通道看不到这两类判定结果。修复：SchoolCard 定向渲染。
 */
function read(p: string): string {
  return readFileSync(resolve(import.meta.dirname, '../../', p), 'utf-8');
}

describe('B812 流派 details 定向渲染守门', () => {
  it('SchoolCard 定向渲染 yanggong 向法判定', () => {
    const src = read('src/components/fengshui/SchoolsDetailSection.tsx');
    expect(src).toContain('yanggong');
    expect(src).toContain('向法判定');
    expect(src).toMatch(/facingResult\?\.notes/);
  });

  it('SchoolCard 定向渲染 xingfa 四兽得分', () => {
    const src = read('src/components/fengshui/SchoolsDetailSection.tsx');
    expect(src).toContain('四兽得分');
    expect(src).toMatch(/fourSymbols/);
  });

  it('引擎端两插件确有对应 details 产出（数据源存在性）', () => {
    const yg = read('src/engine/fengshui/yang/yanggong.ts');
    expect(yg).toMatch(/facingResult:\s*\{\s*notes/);
    const xf = read('src/engine/fengshui/yang/xingfa.ts');
    expect(xf).toMatch(/fourSymbols:\s*fourSymbols\.scores/);
  });
});
