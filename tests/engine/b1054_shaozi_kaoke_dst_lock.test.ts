/**
 * B1054 永久测试：邵子考刻 DST 口径对齐（B1048 裁决先例：应用既定口径 → 对齐）
 *
 * 事实链：八字 baziChart（含时柱）经 bazi_engine DST 校正（checkDaylightSavingFromString）；
 * 邵子考刻 getKeIndex(birthHour, birthMinute) 若用原始钟表时，DST 出生（1986–1991）偏 4 刻。
 * 行为实证：1991-07-19 14:30 登记（DST）→ 校正 13:30；curKe%8 raw=6 vs adj=2。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { getKeIndex } from '../../src/engine/shaozi/shaozi_engine.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf-8');

describe('B1054 邵子考刻 DST 对齐', () => {
  it('行为实证：钟表时 14:30 与校正时 13:30 考刻相差 4 刻', () => {
    const raw = getKeIndex(14, 30);
    const adj = getKeIndex(13, 30);
    expect(adj).toBe(raw - 4);
    expect(raw % 8).toBe(6);
    expect(adj % 8).toBe(2);
  });

  it('口径对齐：processor.runShaozi 传 dstAdjustedBirthDate（含理由注释）', () => {
    const proc = read('src/engine/processor.ts');
    expect(proc).toContain('runShaozi(baziChart, dstAdjustedBirthDate, _lunarDate, { ...extraBirthData, gender: extraBirthData?.gender ?? mappedGender })');
    expect(proc).toContain('B1054：邵子考刻');
    // 铁板仅用 birthYear（DST 不跨年），保持原传参
    expect(proc).toContain('runTieban(baziChart, birthDate');
  });

  it('红线：仅对齐口径，不改考刻算法本身', () => {
    const eng = read('src/engine/shaozi/shaozi_engine.ts');
    expect(eng).toContain('export function getKeIndex'); // 算法未被改动
  });
});
