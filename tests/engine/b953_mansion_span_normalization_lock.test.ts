/**
 * B953 永久测试：非 360 总跨宿度体系 弧长归一（SHOUSHI 365.25 / GUOLAO_SONG 359.50）
 *
 * 审计（B950 后续：非 360 体系的下游影响）：
 *   `MANSION_CONFIG` 中 SHOUSHI（授时历古度 365.25 周天）与 GUOLAO_SONG（果老歌 359.50）
 *   **总跨 ≠ 360**，而全部消费链（`locatePalaceAndMansion` / 殿宿判定 / 流月太阴宿 /
 *   七政庙度宿查询）都把「0-360 黄经弧」直接与表内 startArc 比对 →
 *     ① 全周**系统性错位**（SHOUSHI 末段误差达 5.25°）；
 *     ② 总跨 <360 的 GUOLAO_SONG 在 [359.5, 360) 存在**判不到的弧带**，旧实现未命中即
 *        回落首宿 → 该弧带**一律错判为「角」**。
 *   配置注记原已诚实登记「须由消费方显式缩放（365.25→360）」，但消费方均未履行。
 *
 * 修复（B953）：`mansion_config` 新增 `mansionTableSpan` / `normalizeArcToTable` /
 *   `matchMansion`（表总跨归一后比对，360 体系为恒等变换），四处查表点统一改经
 *   `matchMansion`；SHOUSHI 注记更新为「引擎已在查表入口统一缩放，调用方无需自行缩放」。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  MANSION_CONFIG,
  mansionTableSpan,
  normalizeArcToTable,
  matchMansion,
  resolveMansionSystem,
  getMansionFrameOffset,
} from '../../src/engine/mansion_config.ts';
import { locatePalaceAndMansion } from '../../src/engine/processor_natal.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const CL = MANSION_CONFIG.CLASSICAL_LIMIT;

describe('B953 表总跨事实与归一辅助', () => {
  it('五体系总跨：360/360/360/359.50/365.25', () => {
    expect(mansionTableSpan(CL)).toBeCloseTo(360, 6);
    expect(mansionTableSpan(MANSION_CONFIG.MODERN_ECLIPTIC)).toBeCloseTo(360, 6);
    expect(mansionTableSpan(MANSION_CONFIG.CHINESE_EQUATORIAL)).toBeCloseTo(360, 6);
    expect(mansionTableSpan(MANSION_CONFIG.GUOLAO_SONG)).toBeCloseTo(359.5, 6);
    expect(mansionTableSpan(MANSION_CONFIG.SHOUSHI)).toBeCloseTo(365.25, 6);
  });

  it('360 体系为恒等变换；非 360 体系按比例缩放', () => {
    for (const a of [0, 90, 180, 359.9]) {
      expect(normalizeArcToTable(a, CL)).toBe(a);
    }
    expect(normalizeArcToTable(360, MANSION_CONFIG.SHOUSHI)).toBeCloseTo(365.25, 6);
    expect(normalizeArcToTable(360, MANSION_CONFIG.GUOLAO_SONG)).toBeCloseTo(359.5, 6);
    expect(normalizeArcToTable(180, MANSION_CONFIG.SHOUSHI)).toBeCloseTo(182.625, 6);
  });

  it('未命中弧带不再回落首宿（GUOLAO_SONG 359.5~360 带）', () => {
    for (const a of [359.5, 359.7, 359.999]) {
      const m = matchMansion(a, MANSION_CONFIG.GUOLAO_SONG);
      expect(m, `${a}° 应命中存在`).toBeTruthy();
      expect(m!.name, `${a}° 不应错判为首宿「角」`).not.toBe('角');
    }
  });

  it('SHOUSHI 归一后全周可命中且无系统性错位（180° → 古度 182.625 所在宿）', () => {
    const shoushi = MANSION_CONFIG.SHOUSHI;
    const expected = shoushi.find((m) => 182.625 >= m.startArc && 182.625 < m.startArc + m.spanArc)!;
    expect(matchMansion(180, shoushi)!.name).toBe(expected.name);
    // 全周抽样均命中
    for (let a = 0; a < 360; a += 3) {
      expect(matchMansion(a, shoushi), `${a}° 未命中`).toBeTruthy();
    }
  });

  it('消费链无残留「直接比对 startArc」的裸查找', () => {
    for (const f of [
      'src/engine/processor_natal.ts',
      'src/engine/monthly_trigger_engine.ts',
      'src/engine/qizheng/qizheng_miao_table.ts',
    ]) {
      expect(read(f).includes('startArc && '), `${f} 仍有裸 startArc 比对`).toBe(false);
    }
  });
});

describe('B953 行为：非 360 体系经 locatePalaceAndMansion 正确落宿', () => {
  it('SHOUSHI：与「归一后手工查表」逐位一致（12 抽样）', () => {
    const shoushi = resolveMansionSystem('SHOUSHI');
    for (const lon of [10, 45, 90, 135, 180, 200, 240, 275, 300, 330, 350, 359]) {
      const got = locatePalaceAndMansion(lon, shoushi as never, undefined);
      // 函数内部先做岁差框架移位（jd 缺省 = J2000 锚），此处同式复算
      const frameLong = ((((lon % 360) + 360) % 360) - (getMansionFrameOffset(undefined) % 360) + 360) % 360;
      const arc = normalizeArcToTable(frameLong, shoushi);
      const want = shoushi.find((m) => arc >= m.startArc && arc < m.startArc + m.spanArc)!;
      expect(got.mansionName, `lon=${lon}`).toBe(want.name);
    }
  });

  it('CLASSICAL_LIMIT 行为不变（恒等缩放，抽样与裸查表一致）', () => {
    for (const lon of [5, 60, 123, 200, 300, 355]) {
      const got = locatePalaceAndMansion(lon, CL as never, undefined);
      const frameLong = ((((lon % 360) + 360) % 360) - (getMansionFrameOffset(undefined) % 360) + 360) % 360;
      const arc = normalizeArcToTable(frameLong, CL);
      const want = CL.find((m) => arc >= m.startArc && arc < m.startArc + m.spanArc)!;
      expect(got.mansionName, `lon=${lon}`).toBe(want.name);
    }
  });
});
