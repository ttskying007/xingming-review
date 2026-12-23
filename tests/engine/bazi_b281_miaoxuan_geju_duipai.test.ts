/**
 * B281 兰台妙选具名纳音格局对拍测试
 *
 * 语料锚：源书《兰台妙选》（lantai_miaoxuan.txt 在库全文）+《三命通会》卷一三十纳音论转引。
 * 落表原则：起例以妙选原文为正、通会差异作 variantNotes；解释型不计分（红线 5）。
 */
import { describe, it, expect } from 'vitest';
import {
  MIAOXUAN_GEJU, WUXING_RUYUAN, getMiaoxuanGeju, listMiaoxuanGejuByDeps,
} from '../../src/engine/bazi/bazi_miaoxuan_geju';
import { getNayin } from '../../src/engine/bazi/bazi_nayin';

describe('B281 妙选格局完整性', () => {
  it('54 格全量且结构完备（B281 收 34 + B284 补收 20）', () => {
    expect(MIAOXUAN_GEJU.length).toBe(131) // B2454 诚实核对真值;；B3205 补收四批 131 // B1303 补录四格（蛇化青龙入天池/麟逢凤沼/水绕花堤/驾海长虹）
    for (const g of MIAOXUAN_GEJU) {
      expect(g.name.length).toBeGreaterThan(1);
      expect(g.couplet.length).toBeGreaterThan(3);
      expect(g.condition.length).toBeGreaterThan(10);
      expect(g.miaoxuanRaw.length).toBeGreaterThan(5);
      expect(g.inputDeps.length).toBeGreaterThan(0);
    }
  });

  it('格名唯一无重', () => {
    const names = MIAOXUAN_GEJU.map((g) => g.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it('通会转引关键格局全部在库', () => {
    for (const name of [
      '藏珠于渊海', '蚌珠照月', '脱体化神', '昆山片玉', '玉兔东生', '猛虎哨风',
      '烈风雷雨', '天地中分', '雷霆得门', '金马嘶风', '暗灯添油', '魁星指南',
      '火土入堂', '日月分秀', '月生沧海', '月照寒潭', '月桂芬芳', '桑柳成林',
      '花红柳绿', '杨柳拖金', '石榴喷火', '苍松冬秀', '苍龙驾海', '萤火照水', '灵槎入天河',
    ]) {
      expect(getMiaoxuanGeju(name), `缺格 ${name}`).not.toBeNull();
    }
  });
});

describe('B281 妙选原文直证起例', () => {
  it('藏珠于渊海：癸亥喜逢甲子（与通会甲子见癸亥互逆一致）', () => {
    const g = getMiaoxuanGeju('藏珠于渊海')!;
    expect(g.condition).toContain('癸亥喜逢于甲子');
    expect(g.variantNotes).toContain('珠藏渊海');
  });

  it('脱体化神五行分命全表抽核', () => {
    const g = getMiaoxuanGeju('脱体化神')!;
    expect(g.condition).toContain('金命甲子乙丑');
    expect(g.condition).toContain('木命壬子癸丑');
    expect(g.condition).toContain('土命庚子辛丑');
    expect(g.condition).toContain('火命丙寅丁卯');
    expect(g.condition).toContain('水命丙子丁丑');
    expect(g.condition).toContain('得丙午丁未'); // 水命归宿=超凡入圣
  });

  it('天地中分通则：同干支冲序差30（甲子↔甲午/乙丑↔乙未/戊子↔戊午）', () => {
    const g = getMiaoxuanGeju('天地中分')!;
    expect(g.condition).toContain('甲子生甲午');
    expect(g.condition).toContain('乙丑见乙未');
    expect(g.variantNotes).toContain('戊子见戊午');
  });

  it('雷霆得门：戊子己丑见卯+春夏月令+不宜水多', () => {
    const g = getMiaoxuanGeju('雷霆得门')!;
    expect(g.condition).toContain('卯为雷门');
    expect(g.condition).toContain('生于春夏');
    expect(g.inputDeps).toContain('月令');
  });

  it('月桂芬芳/月照寒潭/丹桂秋香：己未系三格并存', () => {
    expect(getMiaoxuanGeju('月桂芬芳')!.condition).toContain('三四木为桂');
    expect(getMiaoxuanGeju('月照寒潭')!.condition).toContain('须有申酉');
    expect(getMiaoxuanGeju('丹桂秋香')!.condition).toContain('丹桂生于秋月');
  });

  it('金白水清：妙选严限秋月（与通会剑锋金不限秋异文登记）', () => {
    const g = getMiaoxuanGeju('金白水清')!;
    expect(g.condition).toContain('相间生于秋月');
    expect(g.variantNotes).toContain('异文注记');
  });
});

describe('B281 诚实化依赖标注', () => {
  it('昼夜依赖格（暗灯添油/火土入堂/萤火照水）明示不臆造判定', () => {
    for (const name of ['暗灯添油', '火土入堂', '萤火照水']) {
      expect(listMiaoxuanGejuByDeps('昼夜').map((g) => g.name)).toContain(name);
    }
  });

  it('月令依赖格齐全', () => {
    const m = listMiaoxuanGejuByDeps('月令').map((g) => g.name);
    for (const name of ['雷霆得门', '月照寒潭', '月桂芬芳', '苍松冬秀', '石榴喷火', '金白水清']) {
      expect(m, `缺 ${name}`).toContain(name);
    }
  });
});

describe('B281 五行入垣对照', () => {
  it('金乙丑水壬辰木癸未火甲戌土丙辰（魁星入垣=官居五府）', () => {
    expect(WUXING_RUYUAN['金']).toBe('乙丑');
    expect(WUXING_RUYUAN['水']).toBe('壬辰');
    expect(WUXING_RUYUAN['木']).toBe('癸未');
    expect(WUXING_RUYUAN['火']).toBe('甲戌');
    expect(WUXING_RUYUAN['土']).toBe('丙辰');
    // 入垣库柱纳音自洽：乙丑海中金、壬辰长流水、癸未杨柳木、甲戌山头火、丙辰沙中土
    expect(getNayin(WUXING_RUYUAN['金'])).toBe('海中金');
    expect(getNayin(WUXING_RUYUAN['水'])).toBe('长流水');
    expect(getNayin(WUXING_RUYUAN['木'])).toBe('杨柳木');
    expect(getNayin(WUXING_RUYUAN['火'])).toBe('山头火');
    expect(getNayin(WUXING_RUYUAN['土'])).toBe('沙中土');
  });
});
