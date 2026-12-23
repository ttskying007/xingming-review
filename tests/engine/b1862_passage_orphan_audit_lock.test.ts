// B1862 风水条文库注册完整性审计锁（index.ts vs 文件系统）
// 审计结论：5 个死副本已删（hanlongjing_passages/zangshu_passages/
// tianyu_passages/cuiguan_passages/qingnang_aoyu_passages）；
// QNA_026~030 五条自旧 qingnang_aoyu_passages.ts 迁入
// qingnang_aoyu.ts（B1834 重构遗漏尾 5 条=真缺口已修复）。
import { describe, it, expect } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = join(process.cwd(), 'src/engine/fengshui/passages');

describe('B1862 条文库注册完整性', () => {
  const idx = readFileSync(join(dir, 'index.ts'), 'utf-8');
  const registered = new Set(
    Array.from(idx.matchAll(/from '\.\/([a-z0-9_]+)'/g)).map((m) => m[1]),
  );
  const files = new Set(
    readdirSync(dir)
      .filter((f) => f.endsWith('.ts') && f !== 'index.ts' && f !== 'types.ts')
      .map((f) => f.slice(0, -3)),
  );

  it('1.1 死副本已删除（5 个旧命名文件不存在）', () => {
    for (const f of [
      'hanlongjing_passages',
      'zangshu_passages',
      'tianyu_passages',
      'cuiguan_passages',
      'qingnang_aoyu_passages',
    ]) {
      expect(existsSync(join(dir, f + '.ts'))).toBe(false);
    }
  });

  it('1.2 无未注册的条文文件（infra 文件白名单除外）', () => {
    const infra = new Set([
      'coverage_audit',
      'generated_stub',
      'passage_provider',
      'source_registry',
    ]);
    const orphans = Array.from(files).filter((f) => !registered.has(f) && !infra.has(f));
    expect(orphans).toEqual([]);
  });

  it('1.3 QNA_026~030 正本在 supp_b1834（B1834 补录），主文件 25 条——死副本删除不丢条', () => {
    const main = readFileSync(join(dir, 'qingnang_aoyu.ts'), 'utf-8');
    const supp = readFileSync(join(dir, 'qingnang_aoyu_supp_b1834.ts'), 'utf-8');
    // 主文件保持 25 条（QNA_001~025），正本 26~30 在 supp
    expect((main.match(/id: 'QNA_/g) || []).length).toBe(25);
    for (let n = 26; n <= 30; n++) {
      expect(supp).toContain(`QNA_0${n}`);
    }
  });

  it('1.4 index 注册的全部模块名均有对应文件（generated=目录模块，types=仅类型导出）', () => {
    for (const r of registered) {
      // generated 是目录模块（generated/index.ts），types 是类型导出源
      const isDir = existsSync(join(dir, r)) && r === 'generated';
      const isTypeOnly = r === 'types';
      expect(isDir || isTypeOnly || files.has(r)).toBe(true);
    }
  });
});
