import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { HUMAN_ONLY, LEDGERS, isHumanOnly, humanReasonOk } from '../../scripts/lib/history_field_rules.mjs';

/**
 * B4995 —— **history 行字段：要么被机器读，要么写明"只给人看"**
 *
 * 起因：B4993 我加了 `medianClean` 就出现"打印了但判据没用它"（B4994 才补读者）；
 * 同文件的 `degradedNames` 到现在**只给人看** —— 那合理（名字用于人工追查），
 * 但**没人写明**时，下个会话要么以为它是死的、要么硬接进判据造成误判（B4243 三态同族）。
 *
 * 闸门：新字段必须在 `HISTORY_FIELDS` 登记；登记为 machine 的必须有真读者；
 * human 档必须写够理由（≥8 字）。
 */

describe('B4995 history 字段登记闸门', () => {
  it('① 受检台账 ≥4 个，human 声明 ≥1 条（B4997：从"全量登记"改成"只登记 human 档"）', () => {
    expect(LEDGERS.length).toBeGreaterThanOrEqual(4);
    expect(Object.keys(HUMAN_ONLY).length).toBeGreaterThan(0);
  });

  it('② 真跑闸门：未登记的字段 / machine 无读者 / human 理由过短 都必须 exit 1', () => {
    const out = execFileSync(process.execPath, ['scripts/audit_history_field_usage.mjs', '--json'], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
    const j = JSON.parse(out);
    expect(j.unreadUndeclared).toEqual([]);
    expect(j.humanShallow).toEqual([]);
    expect(j.staleDeclarations).toEqual([]);
    expect(j.ledgers.length).toBeGreaterThanOrEqual(4);
    expect(j.totalFields).toBeGreaterThan(30);
    expect(j.ok).toBe(true);
  });

  it('③ 反证：未声明的字段 isHumanOnly 必为 false（否则闸门对"没人读"不敏感）', () => {
    expect(isHumanOnly('history', 'medianClean')).toBe(false);
    expect(isHumanOnly('history', 'degradedNames')).toBe(true);
  });

  it('④ 反证：human 档理由 <8 字必须被判不合格（真声明都够长）', () => {
    for (const [k] of Object.entries(HUMAN_ONLY)) {
      const [lk, f] = k.split('.');
      expect(humanReasonOk(lk, f), `${k} 理由太短`).toBe(true);
    }
    expect(humanReasonOk('history', '未声明的字段')).toBe(true); // 没声明 ⇒ 归 machine 档
  });

  it('⑤ `degradedNames` 必须是 human 档 —— 它不是判据（drift 只认数量差）', () => {
    expect(isHumanOnly('history', 'degradedNames')).toBe(true);
    expect(HUMAN_ONLY['history.degradedNames']).toContain('不进判据');
  });

  it('⑥ 反证（判据自伤）：本文件不许出现 `new RegExp(` + 反斜杠 b 的写法', () => {
    // 该坑已踩 3 次：heredoc 把 \b 吃成 \b，模板串里变退格符 ⇒ 正则在"什么都能匹配"和"什么都不匹配"之间静默翻转
    const s = fs.readFileSync('scripts/audit_history_field_usage.mjs', 'utf8');
    const BS = String.fromCharCode(92);
    expect(s.includes('new RegExp(' + String.fromCharCode(96) + BS + 'b')).toBe(false);
  });
});
