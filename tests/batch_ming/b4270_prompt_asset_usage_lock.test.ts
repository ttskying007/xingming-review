/**
 * B4270 —— **提示词资产使用矩阵**：每个 PROMPT_* 键要么被发送，要么显式登记"未使用"
 *
 * 现场：`批命/prompts.ts` 定义了 5 个 PROMPT_* 键，`services/geminiService.ts` 只拼了 4 个：
 *   `PROMPT_ROLE + PROMPT_LOGIC_DETAILED + PROMPT_LOGIC_STEP_1 + PROMPT_LOGIC_STEP_2`
 *   ⇒ **`PROMPT_FORMAT`（约 120 行输出格式规范）从未发送给模型**。
 *   而 `generateLifeCandles` 的解析又要靠"从散文里抠 JSON"容错（b3590 锁）——正是"格式要求没送到"的直接后果。
 *
 * 同一段里还有一套**错的条文区间**（父1000-1200／官运3100-3199／寿元7000-8000），
 * 与引擎（父1001-1256、destiny 3000-7998、annual 8000-11998、邵子 3159-3670）不一致 ⇒ 一并修正。
 *
 * 处置：区间改为引擎实际值；新增"使用矩阵"锁——**未使用的键必须进白名单并写明理由**，
 * 谁把它接上（或新增未使用键）都会立刻红。
 */
import { describe, it, expect } from 'vitest';
import fs from 'fs';

const PROMPT_SRC = fs.readFileSync('批命/prompts.ts', 'utf8');
const SERVICE_SRC = fs.readFileSync('批命/services/geminiService.ts', 'utf8');

/** 已登记"定义了但当前不发送"的键（必须带理由，见台账 B4270） */
const UNUSED_PROMPT_KEYS: Record<string, string> = {
  PROMPT_FORMAT: '输出格式规范（约120行）：当前未拼进 systemInstruction；直接接上会改变模型输出形状，属产品决定',
};

function definedKeys(): string[] {
  return [...PROMPT_SRC.matchAll(/^\s*"(PROMPT_[A-Z0-9_]+)":\s*`/gm)].map((m) => m[1]);
}

function usedKeys(): string[] {
  return [...SERVICE_SRC.matchAll(/prompts\.(PROMPT_[A-Z0-9_]+)/g)].map((m) => m[1]);
}

describe('B4270 批命提示词资产使用矩阵', () => {
  it('① 定义了 5 个键（判据自身有效）', () => {
    expect(definedKeys().sort()).toEqual(
      ['PROMPT_FORMAT', 'PROMPT_LOGIC_DETAILED', 'PROMPT_LOGIC_STEP_1', 'PROMPT_LOGIC_STEP_2', 'PROMPT_ROLE'].sort(),
    );
  });

  it('② 每个键要么被发送、要么在 UNUSED 白名单里（新增未使用键 ⇒ 红）', () => {
    const used = new Set(usedKeys());
    const uncovered = definedKeys().filter((k) => !used.has(k) && !(k in UNUSED_PROMPT_KEYS));
    expect(uncovered, `未使用且未登记的提示词键：${uncovered.join('、')}`).toEqual([]);
  });

  it('③ 白名单必须带理由（空字符串/过短不算）', () => {
    for (const [k, reason] of Object.entries(UNUSED_PROMPT_KEYS)) {
      expect(reason.length, `${k} 的理由太短`).toBeGreaterThan(10);
    }
  });

  it('④ 四键组合确实拼进 systemInstruction（PROMPT_FORMAT 除外）', () => {
    const NL = String.fromCharCode(10);
    const sysLines = SERVICE_SRC.split(NL).filter((l) => l.includes('systemInstruction:') && l.includes('prompts.'));
    expect(sysLines.length).toBeGreaterThan(0);
    // 去掉空白后逐个断言（避开引号/反斜杠转义带来的误判）
    const compact = sysLines.join('').replace(/[ \t]/g, '');
    for (const k of ['PROMPT_ROLE', 'PROMPT_LOGIC_DETAILED', 'PROMPT_LOGIC_STEP_1', 'PROMPT_LOGIC_STEP_2']) {
      expect(compact, `${k} 未拼进 systemInstruction`).toContain(`prompts.${k}`);
    }
    expect(usedKeys()).not.toContain('PROMPT_FORMAT');
  });

  it('⑤ 错区间不许复活，正确区间必须在场（B4258 同族，但这次在 PROMPT_FORMAT 段）', () => {
    expect(PROMPT_SRC).not.toContain('父1000-1200');
    expect(PROMPT_SRC).not.toContain('官运3100-3199');
    expect(PROMPT_SRC).not.toContain('寿元条文：7000-8000');
    expect(PROMPT_SRC).toContain('父1001-1256');
    expect(PROMPT_SRC).toContain('铁板 8000-11998');
    expect(PROMPT_SRC).toContain('邵子 3159-3670');
  });
});
