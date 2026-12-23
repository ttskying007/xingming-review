/**
 * B3866 — 择日（luming）与果老限运（qizheng_xianlun）：缺数据不许算成「比肩 +10 / 体用俱生」
 *
 * 两处形态：
 * ①`luming.ts`：`GAN_WUXING[..] ?? '土'` ×2 ⇒ 两侧都缺失判「同五行」⇒ 比肩 +10 / 劫财 −6 都会误判；
 * ②`qizheng_xianlun.ts`：`?? ''` ×3 ⇒ 两个空串相等 ⇒ **产出一条正式的「体用俱生」断语**（伪结论，比不判定更糟）。
 * 现统一先判 `*Resolved`，缺数据则整体跳过相关分支。
 *
 * 同时：检测器 `audit_fallback_comparisons` 现在**认识设防**——比较行里出现 `xxxResolved/xxxValid`
 * 即视为"已先判两侧有效性"，不再计入棘轮（否则修完也降不下去）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { FALLBACK_CMP_BASELINE_EXPECTED, FALLBACK_CMP_BASELINE_SOURCE } from '../fixtures/fallback_cmp_baseline';

const LUMING = fs.readFileSync('src/engine/date_selection/luming.ts', 'utf8');
const QZ = fs.readFileSync('src/engine/qizheng/qizheng_xianlun.ts', 'utf8');

describe('B3866 择日/果老：缺数据不产生结论', () => {
  it('锁1：luming 先判日/命五行可解析，缺数据时跳过同五行判定', () => {
    expect(LUMING).toContain('const wxResolved = !!ownerWxRaw && !!dayWxRaw;');
    expect(LUMING).toContain('if (wxResolved && dayWx === ownerWx &&');
  });

  it('锁2：luming 月令越界不再兜底成「土」（越界 ⇒ 不加不减）', () => {
    expect(LUMING).toContain('const monthQi = monthQiRaw ?? \'\';');
    expect(LUMING).toContain('const monthQiValid = !!monthQiRaw;');
    expect(LUMING).toContain('if (monthQiValid && monthQi === dayWuxing)');
  });

  it('锁3：qizheng 三条要素都可解析才比较（否则不产生「体用俱生/受克」断语）', () => {
    expect(QZ).toContain("const flyEleResolved = flyEle !== '' && shengWoEle !== '' && keWoEle !== '';");
    expect(QZ).toContain('if (flyEleResolved && shengGuarding && flyEle === shengWoEle) {');
    expect(QZ).toContain('} else if (flyEleResolved && flyEle === keWoEle) {');
  });

  it('锁4：检测器认识「Resolved/Valid」守卫，且棘轮基线为 0（B3868 清零）', () => {
    const gate = fs.readFileSync('scripts/audit_fallback_comparisons.mjs', 'utf8');
    expect(gate).toContain('/(Resolved|Valid)/.test(line)');
    expect(gate).toContain(FALLBACK_CMP_BASELINE_SOURCE);
  });
});
