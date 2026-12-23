/**
 * B3930 — 喜忌篇两份同名函数改名（条文注记版 / 规则判定版）
 *
 * B3924 普查发现 `assessXijiPian` 出现在两个文件：
 * ①`bazi_xiji_pian.ts`：`(pillars, dayGan) => XijiNote[]`（条文注记）
 * ②`bazi_xiji_pian1.ts`：`(chart: BaziChart) => XijiPianResult`（规则判定）
 * 入参、返回、来源都不同 ⇒ 同名会诱使调用方拿错版本。按 B3924 裁定改名为
 * `assessXijiPianNotes` / `assessXijiPianRules`，重复函数普查 13 → 12。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const A = fs.readFileSync('src/engine/bazi/bazi_xiji_pian.ts', 'utf8');
const B = fs.readFileSync('src/engine/bazi/bazi_xiji_pian1.ts', 'utf8');
const RUNNER = fs.readFileSync('src/engine/runners/bazi_runner.ts', 'utf8');
const REPORT = fs.readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf8');

describe('B3930 喜忌篇改名', () => {
  it('锁1：两个名字各自唯一，旧名不再被 export', () => {
    expect(A).toContain('export function assessXijiPianNotes(');
    expect(B).toContain('export function assessXijiPianRules(');
    expect(/export function assessXijiPian\(/.test(A)).toBe(false);
    expect(/export function assessXijiPian\(/.test(B)).toBe(false);
  });

  it('锁2：两个消费方都跟着改（runner→Rules，报表→Notes）', () => {
    expect(RUNNER).toContain('assessXijiPianRules(baziChart)');
    expect(REPORT).toContain('assessXijiPianNotes(shidiPillars');
  });

  it('锁3：两份实现都在注释里写明"与另一份的区别"（防误用）', () => {
    expect(A).toContain('规则判定版');
    expect(B).toContain('条文注记版');
  });
});
