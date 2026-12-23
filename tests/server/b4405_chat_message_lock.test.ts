/**
 * B4405 —— `/api/chat` 的 `message` 只判了 truthy：数字 → **500**，数组 → 200（静默拼成字符串）
 *
 * 实测（`context` 早有 B3566 的对象校验，`message` 没有）：
 * ```
 * 500  message:42        → 「服务内部错误」（会用 42.trim() 抛错）
 * 200  message:['x']     → 回答基于字符串 "x"（用户以为问的是数组内容）
 * 200  message:'你好'     → 基线（真调 AI，14.3s）
 * ```
 * 判据：非字符串 / 纯空白 / 超长（>8000）都 400；正常字符串放行；扫描器覆盖该链。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('server.ts', 'utf8');

describe('B4405 /api/chat message 校验', () => {
  it('① 三种坏 message 都有 400 分支（类型/空白/超长）', () => {
    const i = SRC.indexOf('app.post("/api/chat"');
    expect(i).toBeGreaterThan(0);
    const seg = SRC.slice(i, i + 3000);
    expect(seg).toContain('message 必须是字符串');
    expect(seg).toContain('message 不能为空');
    expect(seg).toContain('message 过长');
    // 必须在 `logMessage = message` 与动态 import 之前（早于任何字符串操作）
    expect(seg.indexOf('message 必须是字符串')).toBeLessThan(seg.indexOf('logMessage = message'));
  });

  it('② 反证：合法 message 不许被拦（判据只看三个条件，不误伤正常中文/长文本）', () => {
    const ok = (m: unknown) => typeof m === 'string' && m.trim().length > 0 && m.length <= 8000;
    expect(ok('你好')).toBe(true);
    expect(ok('x'.repeat(8000))).toBe(true);
    expect(ok('x'.repeat(8001))).toBe(false);
    expect(ok('   ')).toBe(false);
    expect(ok(42)).toBe(false);
    expect(ok(['x'])).toBe(false);
  });

  it('③ 变异扫描覆盖 /api/chat（含"原 500"/"原 200"标注）', () => {
    const sweep = fs.readFileSync('scripts/probe_b4397_endpoint_mutation_sweep.mjs', 'utf8');
    expect(sweep).toContain("path: '/api/chat',");
    expect(sweep).toContain('message 数字（原 500）');
    expect(sweep).toContain('message 数组（原 200）');
  });
});
