/**
 * B5421 —— 阴宅 details 消费审计不认 `fsPick(data,'key')` 动态读取
 *
 * 现场：`fenjinAdvisory` 已在导出用 `pickStr(p,'fenjinAdvisory')` 读取，
 * 但审计只认 `details.key`/`details['key']`，仍报「无读者」；
 * 同类动态读取（fsPick/pick/pickStr/pickArr）都应算读者。
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';

const run = (): { rows: Array<{ key: string; status: string; files: string[] }>; noReaderKeys: string[] } => {
  const out = execFileSync(process.execPath, ['scripts/audit_yin_details_consumption.mjs', '--json'], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
  return JSON.parse(out);
};

describe('B5421 阴宅 details 动态读取审计', () => {
  it('① fenjinAdvisory 被识别为 consumed（导出 pickStr 读取）', () => {
    const j = run();
    const row = j.rows.find((r) => r.key === 'fenjinAdvisory');
    expect(row?.status).toBe('consumed');
    expect(row?.files.some((f) => f.includes('report_section_content'))).toBe(true);
  });

  it('② B5519 起无读者清零（wuxingValidation 已由 B5479 导出读取）', () => {
    const j = run();
    expect(j.noReaderKeys).toEqual([]);
  });
});
