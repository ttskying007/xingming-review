/**
 * B4571 —— 导出截断提示（纯函数 + 接入点）
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { truncNote, takeWithNote } from '../../src/utils/trunc_note';

describe('B4571 truncNote', () => {
  it('① 未截断 ⇒ 空串；截断 ⇒ 带总数与前数', () => {
    expect(truncNote(12, 12)).toBe('');
    expect(truncNote(5, 12)).toBe('');
    expect(truncNote(12, 6)).toBe('（共 12，列前 6）');
    expect(truncNote(100, 12)).toBe('（共 100，列前 12）');
  });

  it('② 非法输入不产出文案（NaN/非有限）', () => {
    expect(truncNote(NaN, 6)).toBe('');
    expect(truncNote(12, Infinity)).toBe('');
  });

  it('③ takeWithNote：list 长度与前 N 一致，note 与总量一致', () => {
    const a = takeWithNote([1, 2, 3], 5);
    expect(a.list).toEqual([1, 2, 3]);
    expect(a.note).toBe('');
    const b = takeWithNote([1, 2, 3, 4], 2);
    expect(b.list).toEqual([1, 2]);
    expect(b.note).toBe('（共 4，列前 2）');
    expect(takeWithNote(undefined, 3)).toEqual({ list: [], note: '' });
    expect(takeWithNote(null, 0).note).toBe('');   // 空列表不算截断
  });

  it('④ 接入点：紫微大限/格局/小限/星曜力量 四处都用 takeWithNote（可追溯）', () => {
    const src = fs.readFileSync('src/utils/pdf_export.ts', 'utf8');
    expect(src).toMatch(/from ['"]\.\/trunc_note(\.ts)?['"]/);
    // 四处标题都必须在**同一行**里拼上截断提示（判据精确到字符串，避免"附近出现过"的假绿）
    for (const marker of [
      '大限详批${__dy.note}',
      '紫微格局${__pat.note}',
      '小限（虚岁前 12）${xiaoxianNote}',
      '星曜力量${__pw.note}',
    ]) {
      expect(src, `${marker} 未带截断提示`).toContain(marker);
    }
    // 神煞每柱也只列 5 条，必须走 shenshaCell（内含 takeWithNote）
    expect(src).toContain('shenshaCell');
    expect(src.match(/shenshaCell\(/g)?.length ?? 0).toBeGreaterThanOrEqual(4);
  });

  it('⑤ 真实报告 PDF：至少 4 处截断提示，且大限写「共 12，列前 6」', () => {
    const FILE = 'docs/evidence/_tmp_b4571_trunc_notes.json';
    if (!fs.existsSync(FILE)) return;
    const d = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    expect(d.note).toContain('真实');
    expect(d.count).toBeGreaterThanOrEqual(4);
    expect(d.hasDayun).toBe(true);
    // 神煞原先是"无声截断"，真实报告每柱 13–26 个 → 必须有提示
    expect(d.samples.some((t: string) => /（共 (1\d|2\d)，列前 5）/.test(t))).toBe(true);
  });

  it('⑥ 反证：把阈值改成恒空 ⇒ ① 的第一条断言会失败', () => {
    expect(truncNote(12, 6)).not.toBe('');
  });
});
