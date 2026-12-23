/**
 * B4204 — `verify:prod` 也要单独报**视觉通道**（与 `patrol:health` 对齐）
 *
 * B4203 之后 `ai.ready` 只代表**文本通道**（主功能），视觉另有 `visionReady`。
 * 若不单独报，部署自证里"AI 视觉辅助坏了"仍然只有用户在页面上才会发现。
 * 同样**只打印不判失败**（可选增强）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = 'scripts/verify_prod.mjs';

describe('B4204 verify:prod 的视觉通道提示', () => {
  it('锁1：读 `visionReady` 并单独打印', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    expect(s).toContain('visionReady === false');
    expect(s).toContain('视觉');
  });

  it('锁2：402 时给出签到动作（不是只说 HTTP 402）', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    const i = s.indexOf('visionReady === false');
    const block = s.slice(i, i + 700);
    expect(block).toContain('402');
    expect(block).toContain('签到');
    expect(block).toContain('apinex.bond');
  });

  it('锁3：只打印不判失败（不 push 到 failures）', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    const i = s.indexOf('visionReady === false');
    const block = s.slice(i, i + 700);
    expect(block).not.toContain('failures.push');
    expect(block).not.toContain('fail(');
  });

  it('锁4：文本通道那条判据仍在（`ready === false`）', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    expect(s).toContain('ai.ready === false');
  });
});
