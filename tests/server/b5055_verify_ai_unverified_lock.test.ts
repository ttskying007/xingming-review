import { describe, expect, it } from 'vitest';
import fs from 'node:fs';

/**
 * B5055 —— **自证与巡检要说同一句话**（B4204 的延续）
 *
 * B5053 让巡检把"配了但没调用过"的 AI 通道判 `na ai_llm_unverified`；
 * 而 `verify:prod` 只在 `ready === false` 时打印 ⇒ **新进程里一行都不打**，
 * 读自证的人会以为"AI 已验证可用"。二者必须同口径。
 *
 * 仍然**只打印不判失败**（AI 是可选增强，与 B3696/B4204 一致）。
 */

const VP = 'scripts/verify_prod.mjs';
const PATROL = 'scripts/health_patrol.mjs';

describe('B5055 自证与巡检对"AI 未测"同口径', () => {
  const vp = fs.readFileSync(VP, 'utf8');

  it('① 自证里有"已配置但本进程尚未调用过"这一档（不是静默）', () => {
    expect(vp).toContain('本进程尚未调用过');
  });

  it('② 判据与巡检一致：两个时间戳都为空', () => {
    expect(vp).toContain('ai.lastSuccessAt == null && ai.lastFailureAt == null');
    const patrol = fs.readFileSync(PATROL, 'utf8');
    expect(patrol).toContain('ai.lastSuccessAt == null && ai.lastFailureAt == null');
  });

  it('③ 只打印不判失败（AI 是可选增强，不许把自证打红）', () => {
    const i = vp.indexOf('本进程尚未调用过');
    const block = vp.slice(Math.max(0, i - 500), i + 300);
    expect(block).not.toContain('ok = false');
    expect(block).not.toContain('process.exit');
  });

  it('④ 反证：`ready === false` 的原有分支仍在（未就绪仍要报）', () => {
    expect(vp).toContain("ai.ready === false");
    expect(vp).toContain('AI 上游未就绪');
  });

  it('⑤ 反证：视觉通道单独报仍在（B4204 不被吃掉）', () => {
    expect(vp).toContain('AI **视觉**通道未就绪');
  });
});
