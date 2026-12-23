/**
 * B3166 福德宫分论锁（十二宫分论·福德段 24 句→90 行（4 句安星律不可达登记））
 * 坑：多星分支互斥须各自独立门（B3165 锁3 教训）；brightness 单串=首主星亮度，行级用 getBrightness(row.star)。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine';
import { assessFudeFenlun, assessTianzhaiFenlun, FUDE_TABLE, FUDE_TABLE_SIZE } from '../../src/engine/ziwei/ziwei_gongming_fenlun';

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

describe('B3166 福德宫分论锁', () => {
  it('锁1：源码结构锚（福德表规模 90+流年域不装+runner 3.2g 接线+通用内核）', () => {
    expect(FUDE_TABLE_SIZE).toBe(90);
    expect(SRC).toContain('assessGongFenlun(chart, \'福德\', FUDE_TABLE)');
    // 斗君/岁君流年域句不装（B3156 口径）
    expect(SRC).not.toContain('star: 斗君')
    expect(SRC).not.toContain('岁君大小限');
    // 结构性不可达 4 组合不装（紫微×天机/天相×天机/天相×太阳——43200 盘定谳 0 命中）
    expect(SRC).not.toContain("{ star: '紫微', companion: '天机'");
    expect(SRC).not.toContain("{ star: '天相', companion: '天机'");
    expect(SRC).not.toContain("{ star: '天相', companion: '太阳'");
    // runner 3.2g 接线
    expect(RUNNER).toContain('assessFudeFenlun');
    expect(RUNNER).toContain('ziweiFudeFenlunNotes');
  });

  it('锁2：福德宫基行触达（紫微福厚/天同快乐有福有寿/破军劳心费力）', () => {
    // 1984 甲子 d15 h0：福德宫寻紫微
    let hitZiwei = false, hitTong = false, hitPojun = false;
    for (let d = 1; d <= 20 && !(hitZiwei && hitTong && hitPojun); d++) {
      for (let h = 0; h < 12; h++) {
        const chart = makeChart({ gan: '甲', zhi: '子', d, h });
        const notes = assessFudeFenlun(chart);
        for (const n of notes) {
          if (n.gong !== '福德') continue;
          if (n.star === '紫微' && n.quote.includes('紫微福厚享福安乐')) hitZiwei = true;
          if (n.star === '天同' && n.quote.includes('天同快乐有福有寿')) hitTong = true;
          if (n.star === '破军' && n.quote.includes('破军劳心费力')) hitPojun = true;
        }
      }
    }
    expect(hitZiwei).toBe(true);
    expect(hitTong).toBe(true);
    expect(hitPojun).toBe(true);
  });

  it('锁3：companion 同度+亮度分叉（武曲劳心费力 vs 入庙安然享福+紫微破军同度）', () => {
    let hitLaoli = false, hitRumiao = false, hitPojun = false;
    const GANS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
    for (const gan of GANS) {
      for (const zhi of ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥']) {
        for (let d = 1; d <= 15; d++) {
          for (let h = 0; h < 12; h++) {
            const chart = makeChart({ gan, zhi, d, h });
            const notes = assessFudeFenlun(chart);
            for (const n of notes) {
              if (n.gong !== '福德') continue;
              if (n.star === '武曲' && n.note.includes('劳心费力（不入庙）')) hitLaoli = true;
              if (n.star === '武曲' && n.note.includes('安然享福（入庙）')) hitRumiao = true;
              if (n.star === '紫微+破军' && n.note.includes('劳心费力不安')) hitPojun = true;
            }
          }
        }
      }
    }
    expect(hitLaoli).toBe(true);
    expect(hitRumiao).toBe(true);
    expect(hitPojun).toBe(true);
  });

  it('锁4：煞族面（太阴加煞有忧有喜）+女命句（needGender 分流：男 0 命中/女触达）+田宅回归', () => {
    // needShaAny 面：任意盘寻太阴在福德且六煞同宫
    let hitSha = false;
    const GANS = ['丙', '辛'];
    for (const gan of GANS) {
      for (let d = 1; d <= 25 && !hitSha; d++) {
        for (let h = 0; h < 12 && !hitSha; h++) {
          const chart = makeChart({ gan, zhi: '辰', d, h });
          for (const n of assessFudeFenlun(chart)) {
            if (n.star === '太阴' && n.note.includes('有忧有喜不得安静（加煞）')) hitSha = true;
          }
        }
      }
    }
    expect(hitSha).toBe(true);
    // 女命句：太阳女人会吉星——female 才触达，male 不触达
    let maleHit = false, femaleHit = false;
    for (let d = 1; d <= 25; d++) {
      for (let h = 0; h < 12; h++) {
        const m = makeChart({ gan: '壬', zhi: '午', d, h, gender: 'male' });
        const f = makeChart({ gan: '壬', zhi: '午', d, h, gender: 'female' });
        for (const n of assessFudeFenlun(m)) if (n.note.includes('（女命）')) maleHit = true;
        for (const n of assessFudeFenlun(f)) if (n.note.includes('招贤明之夫')) femaleHit = true;
      }
    }
    expect(maleHit).toBe(false);
    expect(femaleHit).toBe(true);
    // B3165 田宅接口回归（同文件重构后签名不变）
    const chart = makeChart({ gan: '甲', zhi: '子', d: 15, h: 0 });
    expect(Array.isArray(assessTianzhaiFenlun(chart))).toBe(true);
  });
});
