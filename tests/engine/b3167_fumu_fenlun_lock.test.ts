/**
 * B3167 父母宫分论锁（十二宫分论·父母段 33 句→95 行；总纲 2/方法论 1/昼夜生 3/斗君 2/廉武 1 登记）
 * 坑：廉武同宫不可达不得偷换府廉组合（B3166 教训前置）；亮度分叉行级 getBrightness；多星分支独立门。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine';
import { assessFumuFenlun, assessFudeFenlun, FUMU_TABLE, FUMU_TABLE_SIZE } from '../../src/engine/ziwei/ziwei_gongming_fenlun';

const SRC = readFileSync(resolve(__dirname, '../../src/engine/ziwei/ziwei_gongming_fenlun.ts'), 'utf-8');
const RUNNER = readFileSync(resolve(__dirname, '../../src/engine/runners/ziwei_runner.ts'), 'utf-8');

function makeChart(opts: { gan: string; zhi: string; d: number; h: number; m?: number; gender?: 'male' | 'female' }) {
  return calculateZiweiChart({
    lunarYear: 1984,
    lunarMonth: opts.m ?? 8,
    lunarDay: opts.d,
    hour: opts.h,
    yearGan: opts.gan,
    yearZhi: opts.zhi,
    gender: opts.gender ?? 'male',
  } as any);
}

describe('B3167 父母宫分论锁', () => {
  it('锁1：源码结构锚（表规模 95+登记不装域+runner 3.2h 接线+廉武不偷换）', () => {
    expect(FUMU_TABLE_SIZE).toBe(95);
    // 登记不装负断言：廉武不可达组合不装且未偷换为府廉（FUMU_TABLE 数组级精确断言）
    expect(FUMU_TABLE.some((r) => r.companion === '武曲' && r.star === '廉贞')).toBe(false);
    expect(FUMU_TABLE.some((r) => r.star === '天府' && r.companion === '廉贞')).toBe(false);
    // 斗君流年域不装
    expect(SRC).not.toContain("star: '斗君'");
    // 总纲昼夜生句不装
    expect(SRC).not.toContain('夜生者主母在');
    // runner 3.2h 接线
    expect(RUNNER).toContain('assessFumuFenlun');
    expect(RUNNER).toContain('ziweiFumuFenlunNotes');
  });

  it('锁2：父母宫基行触达（紫微无克/天府双全/七杀克早）', () => {
    let hitZiwei = false, hitTianfu = false, hitQisha = false;
    for (let d = 1; d <= 20 && !(hitZiwei && hitTianfu && hitQisha); d++) {
      for (let h = 0; h < 12; h++) {
        const chart = makeChart({ gan: '甲', zhi: '子', d, h });
        for (const n of assessFumuFenlun(chart)) {
          if (n.gong !== '父母') continue;
          if (n.star === '紫微' && n.quote.includes('紫微无克')) hitZiwei = true;
          if (n.star === '天府' && n.quote.includes('天府父母双全')) hitTianfu = true;
          if (n.star === '七杀' && n.quote.includes('七杀克早离祖')) hitQisha = true;
        }
      }
    }
    expect(hitZiwei).toBe(true);
    expect(hitTianfu).toBe(true);
    expect(hitQisha).toBe(true);
  });

  it('锁3：companion 同度+亮度分叉（天机太阴免刑/天机庙旺无刑 vs 陷地加煞二姓寄居）', () => {
    let hitTaiyin = false, hitMiaoWang = false, hitXian = false;
    const GANS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
    for (const gan of GANS) {
      for (const zhi of ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥']) {
        for (let d = 1; d <= 15; d++) {
          for (let h = 0; h < 12; h++) {
            const chart = makeChart({ gan, zhi, d, h });
            for (const n of assessFumuFenlun(chart)) {
              if (n.gong !== '父母') continue;
              if (n.star === '天机+太阴' && n.note.includes('免刑')) hitTaiyin = true;
              if (n.star === '天机' && n.note.includes('无刑（庙旺）')) hitMiaoWang = true;
              if (n.star === '天机' && n.note.includes('陷地加煞')) hitXian = true;
            }
          }
        }
      }
    }
    expect(hitTaiyin).toBe(true);
    expect(hitMiaoWang).toBe(true);
    expect(hitXian).toBe(true);
  });

  it('锁4：aux/sha 星族（文昌加吉入庙/擎羊刑克早/左辅加文昌相生）+福德回归', () => {
    let hitWC = false, hitQY = false, hitZB = false;
    const GANS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
    for (const gan of GANS) {
      for (const zhi of ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥']) {
        for (let m = 1; m <= 12 && !(hitWC && hitZB); m++) {
          for (let d = 1; d <= 10 && !(hitWC && hitZB); d++) {
            for (let h = 0; h < 12 && !(hitWC && hitZB); h++) {
              const chart = makeChart({ gan, zhi, m, d, h });
              for (const n of assessFumuFenlun(chart)) {
                if (n.gong !== '父母') continue;
                if (n.star === '文昌' && n.note.includes('无刑（加吉·入庙不硬判）')) hitWC = true;
                if (n.star === '擎羊' && n.note.includes('刑克早')) hitQY = true;
                if (n.star === '左辅+文昌' && n.note.includes('无刑（加文昌相生）')) hitZB = true;
              }
            }
          }
        }
      }
    }
    expect(hitWC).toBe(true);
    expect(hitQY).toBe(true);
    expect(hitZB).toBe(true);
    // B3166 福德接口回归
    const chart = makeChart({ gan: '甲', zhi: '子', d: 15, h: 0 });
    expect(Array.isArray(assessFudeFenlun(chart))).toBe(true);
  });
});
