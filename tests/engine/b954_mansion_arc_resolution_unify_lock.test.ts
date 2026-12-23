/**
 * B954 永久测试：宿度框架解析（含 CHINESE_EQUATORIAL 赤经分支）统一收口
 *
 * 审计（B953 后续）：宿度查表前的「黄经 → 表框架弧」解析有两步——
 *   ① 岁差框架移位（Spica 锚 `getMansionFrameOffset`）；
 *   ② `CHINESE_EQUATORIAL` 专属：J2000 回退 + **黄→赤变换** + 距星赤经锚（该表是
 *      距星赤经累计弧，不是黄道弧）。
 * 该分支历史上**只在** `locatePalaceAndMansion` 与 `qizheng_miao_table` 两处实现；
 * **殿宿判定**（`checkStarState`）与**流月太阴宿**（`monthly_trigger_engine`）只有第 ① 步
 * → `CHINESE_EQUATORIAL` 用户在这两条路径上错宿。
 *
 * 修复（B954）：`mansion_config` 抽出 `resolveMansionArc`（两步合一）与 `locateMansion`
 * （框架解析 + 总跨归一 + 命中一步到位），四处消费点统一调用；并清理重构产生的未使用导入。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  MANSION_CONFIG,
  resolveMansionArc,
  matchMansion,
  locateMansion,
  getMansionFrameOffset,
} from '../../src/engine/mansion_config.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const EQ = MANSION_CONFIG.CHINESE_EQUATORIAL;
const CL = MANSION_CONFIG.CLASSICAL_LIMIT;

describe('B954 resolveMansionArc 语义', () => {
  it('非赤道体系 = 仅岁差框架移位', () => {
    const jd = 2460000.5;
    for (const lon of [0, 45, 123, 300]) {
      const norm = ((lon % 360) + 360) % 360;
      expect(resolveMansionArc(lon, CL, jd)).toBeCloseTo((norm - (getMansionFrameOffset(jd) % 360) + 360) % 360, 9);
    }
  });

  it('CHINESE_EQUATORIAL 走赤经分支（与「仅移位」结果显著不同）', () => {
    const jd = 2460000.5;
    let diffCount = 0;
    for (let lon = 0; lon < 360; lon += 10) {
      const norm = ((lon % 360) + 360) % 360;
      const frameOnly = (norm - (getMansionFrameOffset(jd) % 360) + 360) % 360;
      if (Math.abs(resolveMansionArc(lon, EQ, jd) - frameOnly) > 0.5) diffCount++;
    }
    expect(diffCount, '赤经分支应产生实质差异').toBeGreaterThan(20);
  });

  it('locateMansion = 框架解析 + 总跨归一 + 命中（与两步手算一致）', () => {
    const jd = 2460000.5;
    for (const [list, lon] of [
      [CL, 37], [CL, 200], [EQ, 37], [EQ, 200],
      [MANSION_CONFIG.SHOUSHI, 37], [MANSION_CONFIG.GUOLAO_SONG, 359.9],
    ] as const) {
      const want = matchMansion(resolveMansionArc(lon, list, jd), list);
      expect(locateMansion(lon, list, jd)?.name, `lon=${lon}`).toBe(want?.name);
    }
  });
});

describe('B954 消费链统一（源码锁）', () => {
  const sites = [
    'src/engine/processor_natal.ts',
    'src/engine/monthly_trigger_engine.ts',
    'src/engine/qizheng/qizheng_miao_table.ts',
  ];

  it('三文件均经 resolveMansionArc（不再各自实现框架分支）', () => {
    for (const f of sites) {
      expect(read(f), `${f} 未使用 resolveMansionArc`).toContain('resolveMansionArc(');
    }
  });

  it('不再有内联赤经分支残留（MANSION_FRAME_ANCHOR_J2000 等符号）', () => {
    for (const f of sites) {
      const s = read(f);
      expect(s.includes('MANSION_FRAME_ANCHOR_J2000(') || s.includes('eclipticToRightAscension('),
        `${f} 仍有内联赤经计算`).toBe(false);
    }
  });

  it('重构产生的未使用导入已清理', () => {
    expect(read('src/engine/monthly_trigger_engine.ts')).not.toContain('getMansionFrameOffset');
    expect(read('src/engine/qizheng/qizheng_miao_table.ts')).not.toContain('EQUATORIAL_ANCHOR_RA_J2000');
    expect(read('src/engine/processor_natal.ts')).not.toContain('MANSION_FRAME_ANCHOR_J2000');
  });
});
