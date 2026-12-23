import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * B3526 — 「AI 解读失败」要把服务端具体原因带给用户
 *
 * 背景：B3524 给 `/api/interpret` 加了配额（6 次/分钟）与命理模块守卫；而前端原本对任何 `!res.ok`
 * 都只抛「AI解盘服务器响应异常」——用户看到这句话，既不知道要不要等一分钟（429），
 * 也不知道该去兑换模块（403）。这类"改了策略但没改提示"的落差，等于把新策略藏起来。
 *
 * 处置：读响应体 `error`，并按状态码补一句可执行提示（429 稍后再试 / 403 去兑换 / 413 报告过大）。
 */
const root = resolve(__dirname, '../..');
const src = readFileSync(resolve(root, 'src/hooks/useAiInterpretation.ts'), 'utf8');

describe('B3526 AI 解读错误详情', () => {
  it('锁1：不再用笼统的「响应异常」覆盖服务端原因', () => {
    expect(src).not.toContain('throw new Error("AI解盘服务器响应异常")');
    expect(src).toContain('body?.error?.trim() ? body.error : fallbackByStatus');
  });

  it('锁2：服务端无 error 文本时按状态码兜底（429/403/413），有 do 不叠加重复提示', () => {
    expect(src).toContain("res.status === 429");
    expect(src).toContain('请求过于频繁');
    expect(src).toContain("res.status === 403");
    expect(src).toContain('需要命理模块授权');
    expect(src).toContain("res.status === 413");
  });

  it('锁3：最终文案仍明确是「AI 解读失败」且带详情（不吞掉原始错误）', () => {
    expect(src).toContain('AI 命理大模型解读失败：');
    expect(src).toContain('err.message');
  });
});
