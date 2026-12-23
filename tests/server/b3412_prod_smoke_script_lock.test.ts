/**
 * B3412：生产冒烟脚本闸门
 *
 * 背景：B3411 证明「dev 修好 ≠ 生产修好」（maplibre worker 只在生产构建里失效）。
 * 为防这类问题再次只靠 build/tsc/vitest 蒙混过关，把生产冒烟固化为脚本 + 清单项。
 *
 * 本锁只校验脚本与文档的契约（不真的起服务，避免测试环境起端口）：
 *  - 脚本存在且会起 production 服务、等 health、复用面板冒烟、失败退出码 1
 *  - 发布检查清单包含该步骤
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');

describe('B3412 生产冒烟脚本', () => {
  it('锁1：脚本存在且以 NODE_ENV=production 起 dist/server.cjs', () => {
    expect(existsSync(join(ROOT, 'scripts/smoke_prod.mjs'))).toBe(true);
    const s = read('scripts/smoke_prod.mjs');
    expect(s).toContain("'dist/server.cjs'");
    expect(s).toContain("NODE_ENV: 'production'");
  });

  it('锁2：等待 health + 复用 14 面板冒烟 + 失败退出码 1', () => {
    const s = read('scripts/smoke_prod.mjs');
    expect(s).toContain('/api/health');
    expect(s).toContain('probe_vite7_panel_smoke.mjs');
    expect(s).toContain('stop(1)');
    expect(s).toContain('stop(0)');
  });

  it('锁3b：脚本含 API 层冒烟（登录 + /api/analyze 七板块断言）', () => {
    const s = read('scripts/smoke_prod.mjs');
    expect(s).toContain('/api/auth/login');
    expect(s).toContain('/api/analyze');
    for (const k of ['baziChart', 'ziweiChart', 'tiebanResult', 'shaoziResult', 'huangjiResult', 'dadingResult', 'qimenChart']) {
      expect(s, k).toContain(k);
    }
  });

  it('锁3：发布检查清单已登记该步骤（含 B3411 教训说明）', () => {
    const doc = read('docs/发布检查清单.md');
    expect(doc).toContain('node scripts/smoke_prod.mjs');
    expect(doc).toContain('Worker failed to load');
  });
});
