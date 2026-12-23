/**
 * B3934 — `benMingShu` 双体系**改名**（B3928 裁定的执行）
 *
 * 两套口径都正确但不同义（B3928 已撤回"口径冲突"判定）：
 * ①铁板本命数：`(五音数×5 + 日命数 + 时运数 − 子) × 30 + 农历日`（书例 494）
 * ②大定流年本命数：`sum(四柱错数) + 阴阳策[年支]`（亥720/子360/丑360）
 * 同名会让后来者当成"同义两份"去合并（最坏会把正确实现统一掉）⇒ 起源函数改名：
 * `tiebanBenMingShu` / `dadingLiunianBenMingShu`；barrel 保留旧别名 `tbBenMingShu` 供外部调用。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { tiebanBenMingShu } from '../../src/engine/dading/dading_tieban.ts';
import { dadingLiunianBenMingShu } from '../../src/engine/dading/liunian_formula.ts';

const TIEBAN = fs.readFileSync('src/engine/dading/dading_tieban.ts', 'utf8');
const LIUNIAN = fs.readFileSync('src/engine/dading/liunian_formula.ts', 'utf8');
const RUNNER = fs.readFileSync('src/engine/dading/dading_liunian_runner.ts', 'utf8');
const FLOW = fs.readFileSync('src/engine/tieban/tieban_flow_tiansisheng.ts', 'utf8');
const BARREL = fs.readFileSync('src/engine/dading/index.ts', 'utf8');

describe('B3934 benMingShu 改名', () => {
  it('锁1：两个新名各自唯一，旧名不再 export', () => {
    expect(/export function tiebanBenMingShu\(/.test(TIEBAN)).toBe(true);
    expect(/export function dadingLiunianBenMingShu\(/.test(LIUNIAN)).toBe(true);
    expect(/export function benMingShu\(/.test(TIEBAN)).toBe(false);
    expect(/export function benMingShu\(/.test(LIUNIAN)).toBe(false);
  });

  it('锁2：行为不变（铁板 494 书例、大定阴阳策）', () => {
    expect(tiebanBenMingShu(3, 5, 2, 14)).toBe(494);
    expect(dadingLiunianBenMingShu([1, 2, 3, 4], '亥')).toBe(730);
    expect(dadingLiunianBenMingShu([1, 2, 3, 4], '卯')).toBe(10);
  });

  it('锁3：两个消费方 + barrel 都跟随（含保留的旧别名）', () => {
    expect(RUNNER).toContain('dadingLiunianBenMingShu(cuo, nianZhi)');
    expect(FLOW).toContain('tiebanBenMingShu(wy.num, rm, sy, input.lunarDay)');
    expect(BARREL).toContain('tiebanBenMingShu as tbBenMingShu,');
  });
});
