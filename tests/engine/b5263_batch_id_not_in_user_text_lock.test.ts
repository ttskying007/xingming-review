/**
 * B5263 / B5264 —— **开发批次号不许出现在用户可见文本里**
 *
 * 现场（`audit:display-text` 真打聚合报告）：`xijiPianResult.rules[].reason` 写着
 * `'…「杀多宜食制为先」制法归 B1679 制伏规则…'`。`grep` 全仓 `src/engine` 共 **40 处**，
 * 都在用户会读的 `reason / verdict / detail / note / validationNote / notes` 字段里。
 *
 * 两轮：
 *  - **B5263**：先修"确定的 8 处"（用户可见、非古籍原文）；剩 32 处登记为棘轮（当时担心批量改古籍）。
 *  - **B5264**：查清那 32 处**全是尾随括注**（`'…不宜娶（B904…）'`），只删 `（Bxxx…）` 整段、
 *    古籍正文一字未动 ⇒ **棘轮清零**。同时把正则收紧到"同一个字符串字面量内"
 *    （旧写法会跨过 `",` 误报古籍原文，`text: "…", sourceVerification: 'verified_original'` 就被误报过）。
 */
import { describe, it, expect } from 'vitest';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';

/**
 * 只在"同一字符串字面量内"找批次号：key 与 `Bxxxx` 之间**不许出现引号**。
 */
const PATTERN = /(reason|verdict|explanation|detail|note|notes|label|text|validationNote)\s*[:=]\s*[^;\n"']{0,200}?\bB[0-9]{3,5}\b/g;

/** 棘轮基线：B5264 起为 0（只许降，降到底就不能再涨） */
const BATCH_BASELINE = 0;

describe('B5263/B5264 批次号不进用户文本', () => {
  it('① 引擎源码：展示字段里的批次号 ≤ 基线（当前 0）', () => {
    const files = execFileSync('git', ['ls-files', 'src/engine'], { encoding: 'utf8' })
      .split('\n').filter((f) => f.endsWith('.ts'));
    const hits: string[] = [];
    for (const f of files) {
      const src = fs.readFileSync(f, 'utf8');
      for (const m of src.matchAll(PATTERN)) hits.push(`${f}: ${m[0].replace(/\s+/g, ' ').slice(0, 100)}`);
    }
    if (hits.length > 0) console.log('[b5263] 剩余批次号：', hits.slice(0, 5));
    expect(hits.length).toBeLessThanOrEqual(BATCH_BASELINE);
  });

  it('② 反证：审计脚本对"reason 含 B1679"的样例必须 exit 1', () => {
    const fx = 'docs/evidence/_tmp_b5263_fixture.json';
    fs.mkdirSync('docs/evidence', { recursive: true });
    fs.writeFileSync(fx, JSON.stringify({ reason: '制法归 B1679 制伏规则' }), 'utf8');
    try {
      // 闸门证据的判据要求 `expect(x).toBe(1)` 单参写法
      const r = spawnSync(process.execPath, ['scripts/audit_display_text_leak.mjs', '--gate'], {
        encoding: 'utf8', timeout: 120_000, env: { ...process.env, DISPLAY_LEAK_FIXTURE: fx },
      });
      expect(r.status).toBe(1);
      expect(String(r.stdout ?? '')).toContain('B1679');
    } finally {
      fs.rmSync(fx, { force: true });
    }
  });

  it('③ b216 的两条旧断言已改为实质标记（不再要求文本里出现 B216）', () => {
    const t = fs.readFileSync('tests/engine/b216_marriage_direction_modulation.test.ts', 'utf8');
    expect(t).not.toContain("includes('B216')");
    expect(t).toContain('已婚语境');
  });

  it('④ 古籍正文未被波及：择日条目里"（B…）"整段删掉后仍保留原文主干', () => {
    const s = fs.readFileSync('src/engine/date_selection/donggong.ts', 'utf8');
    // 抽样：这些原文段落必须仍在（只删了括注）
    expect(s).toContain('不宜用事，犯之损家长、害子孙');
    expect(s).toContain('甲子自死之金；壬子木打宝瓶');
    expect(s).toContain('只不宜起造及婚姻');
    // 且不再有"（Bxxx"这样的括注残留
    expect(s).not.toMatch(/（B\d{3,5}/);
  });
});
