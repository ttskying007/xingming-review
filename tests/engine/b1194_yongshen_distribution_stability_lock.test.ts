/**
 * B1194 永久锁：yongshen methodology 分布稳定性（B1182 全量直标纪律 + B1189 回归特征封锁）
 *
 * 背景：B1186 引入专旺分支时杂格（category='special' 非五专旺名）误入 congge 通道，
 * 20 例真值探针 congge 爆炸 1→10（B1189 修复：五专旺格名单限定）。本锁用 12 例固定
 * 真值/标准盘（multi_case 8 例 + 真值库 A/B2/毛/鲁迅）钉住分布精确值，防两类回归：
 *   ① 通道误吞膨胀（congge/tongguan 虚增）；② B1184 用忌互斥守卫被绕过（喜忌同五行）。
 * 锚点：1988-03-08 盘（戊辰 乙卯 壬戌 甲辰）从儿格合法性已核验——wangshuaiScore 21.43
 * 偏弱 ≤ B1186 从格阈值 32、无金印、乙卯甲辰伤食成势，congge=顺势取木非误吞。
 * 毛（1893-12-26 辰时）tiaohou 用木 = B356《穷通宝鉴》校勘表调候通道锚（B1189 对拍吻合）。
 */
import { describe, it, expect } from 'vitest';
import { calculateBazi } from '../../src/engine/bazi/bazi_engine';
import { analyzeYongShen } from '../../src/engine/bazi/bazi_yongshen';
import { calculateBaziScoring } from '../../src/engine/bazi/bazi_scoring';

const SAMPLES: Array<[string, '男' | '女', string]> = [
  ['1984-06-15 12:00:00', '男', '甲日寅月'],
  ['1990-08-20 12:00:00', '女', '案例B'],
  ['1988-03-08 08:30:00', '男', '从儿盘'],
  ['1995-11-25 15:00:00', '女', '乙日酉月'],
  ['1979-01-10 06:00:00', '男', '丙日丑月'],
  ['2001-07-01 22:30:00', '女', '丁日午月'],
  ['1968-09-15 13:00:00', '男', '戊日申月'],
  ['1992-12-30 11:00:00', '女', '己日子月'],
  ['1984-12-10 10:00:00', '男', '真值A'],
  ['1991-07-19 14:00:00', '女', '真值B2'],
  ['1893-12-26 08:00:00', '男', '毛'],
  ['1881-09-25 12:00:00', '男', '鲁迅（时辰不详取午）'],
];

function yongOf(birth: string, gender: '男' | '女') {
  const bazi = calculateBazi(birth, 114.3, 30.6, 'Asia/Shanghai', gender);
  return {
    bazi,
    ys: analyzeYongShen(bazi as any, calculateBaziScoring(bazi as any) as any) as any,
  };
}

describe('B1194 yongshen 分布稳定锁（12 例直标）', () => {
  it('① methodology 分布精确锚定：fuyi4 / tongguan4 / tiaohou3 / congge1（防通道误吞膨胀）', () => {
    const dist: Record<string, number> = { fuyi: 0, tongguan: 0, tiaohou: 0, congge: 0, bingYao: 0, huage: 0 };
    for (const [birth, gender] of SAMPLES) {
      const { ys } = yongOf(birth, gender);
      expect(Object.prototype.hasOwnProperty.call(dist, ys.methodology), `未知 methodology ${ys.methodology} @ ${birth}`).toBe(true);
      dist[ys.methodology] += 1;
    }
    // 精确值 = B1189 修复后基线（探针实测 2026-09-24）。任何偏离均为格局/用神通道回归。
    expect(dist).toEqual({ fuyi: 4, tongguan: 4, tiaohou: 3, congge: 1, bingYao: 0, huage: 0 });
  });

  it('② B1184 用忌互斥守卫全量生效：secondaryYongShen/rescueYongShen ≠ jiShen', () => {
    for (const [birth, gender, label] of SAMPLES) {
      const { ys } = yongOf(birth, gender);
      expect(ys.secondaryYongShen, `${label} secondary===ji`).not.toBe(ys.jiShen);
      if (ys.rescueYongShen !== undefined) {
        expect(ys.rescueYongShen, `${label} rescue===ji`).not.toBe(ys.jiShen);
      }
    }
  });

  it('③ 从儿盘合法锚定：wangshuaiScore 偏弱（≤32）+ congge + 用神=木（顺势取伤食）', () => {
    const { bazi, ys } = yongOf('1988-03-08 08:30:00', '男');
    // 四柱锁定防日期漂移
    expect(`${bazi.year.gan}${bazi.year.zhi}`).toBe('戊辰');
    expect(`${bazi.month.gan}${bazi.month.zhi}`).toBe('乙卯');
    expect(`${bazi.day.gan}${bazi.day.zhi}`).toBe('壬戌');
    expect(`${bazi.hour.gan}${bazi.hour.zhi}`).toBe('甲辰');
    const sc = calculateBaziScoring(bazi as any) as any;
    expect(sc.wangshuaiScore, '从格构成需 B1186 阈值 32 以内的极弱').toBeLessThanOrEqual(32);
    expect(ys.methodology).toBe('congge');
    expect(ys.primaryYongShen, '从儿用伤食本势（甲乙木）').toBe('木');
  });

  it('④ 调候锚定：毛盘 tiaohou 且用神=木（B356 穷通校勘·甲木腊月先丁）', () => {
    const { ys } = yongOf('1893-12-26 08:00:00', '男');
    expect(ys.methodology).toBe('tiaohou');
    expect(ys.primaryYongShen).toBe('木');
  });

});
