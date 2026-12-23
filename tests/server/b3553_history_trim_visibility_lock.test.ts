import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

/**
 * B3553 — 历史裁剪必须留痕（而不是静默删除用户数据）
 *
 * 起因：B3551 我用**写探针**打生产 `/api/history`，触发了「单用户 30MB」裁剪，
 * 静默删掉了 `u_mv1yg78j_ip1kp9tu` 的一条真实记录（命×1996-06-22）。
 * 当时**没有任何日志**能说明"删了什么"，只能靠 `.bak` 快照比对才查出来。
 * → 两条裁剪路径（100 条上限 / 30MB 体积）都必须 `console.warn` 输出用户与被删 id。
 */
const src = () => readFileSync('server/routes/history.ts', 'utf8');

describe('B3553 历史裁剪留痕', () => {
  it('锁1：30MB 体积裁剪必须 warn 且带 userId / MB / 被删 id', () => {
    const s = src();
    const i = s.indexOf('VOLUME_CAP_BYTES) {');
    expect(i).toBeGreaterThan(-1);
    const block = s.slice(i, i + 1400);
    expect(block).toContain('console.warn');
    expect(block).toContain('userId');
    expect(block).toContain('trimIds');
    // B3554 起语义升级：先归档再删 → 措辞由「被删 id」改为「已归档 id」（能力不变：可精确找回）
    expect(block).toContain('已归档 id');
  });

  it('锁2：100 条上限裁剪同样必须 warn', () => {
    const s = src();
    const i = s.indexOf('mineAll.length > 100');
    expect(i).toBeGreaterThan(-1);
    const block = s.slice(i, i + 1200);
    expect(block).toContain('console.warn');
    // B3554 起：100 条上限也改为「先归档再删」→「已归档最旧」
    expect(block).toContain('已归档最旧');
  });

  it('锁3：裁剪仍然真的把行移出热库（不是只隐藏），且上限仍存在（B3554 起为自适应）', () => {
    const s = src();
    expect(s).toContain('file.history = file.history.filter((h) => h.userId !== userId || !trimIds.has(h.id));');
    // B3554：固定 30MB 换成 max(30MB, 2×最大单行)——单条 25–48MB 时固定值等于"刚存就超纲"
    expect(s).toContain('HISTORY_VOLUME_CAP_MB');
    expect(s).toContain('largest * 2');
  });
});
