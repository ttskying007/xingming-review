/**
 * B4074 — 探针的"验证边界"必须写进输出，不许把未验证折成 pass
 *
 * 实机已证输入侧（三下拉/默认未采集/能设值/分析完成/零 error），
 * 但 `BazhaiGrid` 的「主/灶」标记面**未进入**（结果面板在右 rail EdgeDrawer，入口是图标按钮）。
 * 判据必须是两段：`verified.inputSide` / `verified.bazhaiMarkerSide`，后者 false 时输出 warning。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const PROBE = fs.readFileSync('scripts/probe_b4074_yang_sanyao_ui.mjs', 'utf8');

describe('B4074 探针诚实性', () => {
  it('锁1：两段式 verified 结构在位（B4075 后验证面从八宅盘改为「阳宅三要」块）', () => {
    // 锁**能力**不锁文案：`verified` 必须把"输入侧"与"展示面"分成两个独立字段
    expect(PROBE).toContain('out.steps.verified = {');
    expect(PROBE).toContain('inputSide:');
    expect(PROBE).toContain('sanyaoBlock:');
  });

  it('锁2：未达到展示面时必须输出 warning（不是静默）', () => {
    // 具体文案会随验证面变化（B4075 从 BazhaiGrid 改为阳宅三要块），只锁"必须 push 到 warnings"
    expect(PROBE).toContain('out.warnings = []');
    expect(PROBE).toContain('out.warnings.push(');
  });

  it('锁3：passA 判据里**不包含**盘面项（避免把两件事混成一个布尔）', () => {
    // 用行区间取判据块（正则跨行在 CRLF 下不稳）
    const lines = PROBE.split(String.fromCharCode(10));
    const start = lines.findIndex((l) => l.startsWith('const passA ='));
    expect(start).toBeGreaterThan(-1);
    // 判据块到第一个以 `;` 结尾的行为止（多取会把下一行 verified 的 onBazhaiTab 带进来 → 假红）
    let end = start;
    while (end < lines.length && !lines[end].trimEnd().endsWith(';')) end++;
    const block = lines.slice(start, end + 1).join(String.fromCharCode(10));
    expect(block).toContain('out.steps.analysisDone');
    expect(block).not.toContain('onBazhaiTab');
    expect(block).not.toContain('uncollectedNotice');
  });

  it('锁4（B4083 收口）：清空三向后必须**重新分析**才能断言推定标注（否则读到旧报告）', () => {
    // 首版清空后直接看结果 ⇒ "推定标注为 0" 引用了未重算的旧报告（B4075 挂账项）
    expect(PROBE).toContain('const yangBefore = yangReq.count;');
    expect(PROBE).toContain('await waitFor(async () => yangReq.count > yangBefore, 90000);');
    expect(PROBE).toContain('assumedTagsShownWhenCleared');
  });

  it('锁5：24 山不含八卦名（探针用 子 而不是 坎）', () => {
    expect(PROBE).toContain("const vals = ['巽', '子', '乾'];");
    expect(PROBE).toContain('八卦名（坎/离/艮/坤）不在其中');
  });
});
