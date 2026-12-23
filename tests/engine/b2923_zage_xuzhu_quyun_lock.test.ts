// B2923 锁：真诠杂格徐注取运段（L366-418 附论杂格取运）——X1-X8 域 + L362-364 诚实登记
// 语证（0-based idx）：曲直 idx369（L370）/ 化气 idx373（L374）/ 倒冲 idx377（L378）/ 炎上 idx380（L381）/
// 朝阳 idx385（L386）/ 驳合禄 idx393（L394）/ 从财 idx397（L398）/ 从煞 idx401（L402）/ 从儿 idx413（L414）/
// 子遥 idx417（L418）/ 井栏 idx405（L406）/ 遥合 idx409（L410）
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { assessZhenquanZaGeQuyun } from '../../src/engine/bazi/bazi_zhenquan_jixiong_chunza.js';

type P = { gan: string; zhi: string };
const P = (gan: string, zhi: string): P => ({ gan, zhi });

const root = resolve(__dirname, '../..');
const corpus = readFileSync(resolve(root, 'docs/gj/txt/ziping_zhenquan.txt'), 'utf-8').split('\n');

describe('B2923 杂格徐注取运锁', () => {
  it('语证 idx369-417：徐注取运关键句逐字命中', () => {
    expect(corpus[369]).toContain('气势偏旺于木，宜行水木火运，官煞运最忌，财运亦不宜');
    expect(corpus[373]).toContain('化神喜行旺地，最宜东方寅卯辰比劫乡，而忌官煞，日主还原之地亦忌');
    expect(corpus[377]).toContain('两神成象，而气势偏于火土，为从旺格。最宜金运，泄土之气');
    expect(corpus[377]).toContain('所谓倒冲最忌填实');
    expect(corpus[380]).toContain('格成炎上，最宜土运泄火之气');
    expect(corpus[385]).toContain('气势偏于金水，以顺其性。行土金水运为美，火运为忌');
    expect(corpus[393]).toContain('月令偏官，年上透出，时上庚印化煞为用');
    expect(corpus[393]).toContain('岂非官煞混杂耶');
    expect(corpus[397]).toContain('运宜行土金水，南方火乡最忌，木亦不利');
    expect(corpus[401]).toContain('为弃命从煞格。金运最美，水土亦吉');
    expect(corpus[413]).toContain('其实乃从儿格也。气势偏于木，行运最喜木火');
    expect(corpus[417]).toContain('其实月令偏财，用财损印，何必另取格局');
    expect(corpus[405]).toContain('此俗所谓井栏叉格');
    expect(corpus[409]).toContain('此俗所谓丑遥巳格');
  });

  it('X1 方局格双注：吴相公例返出 Z1+X1 徐注气势偏旺', () => {
    const r = assessZhenquanZaGeQuyun([P('癸', '亥'), P('乙', '卯'), P('乙', '未'), P('壬', '午')]);
    expect(r.map((n) => n.verse)).toEqual(['杂格一方秀气喜印比', '杂格徐注方局气势偏旺取运']);
    expect(r[1].verdict).toContain('气势偏旺于木');
  });

  it('X2 化气取运：丁壬化木例返出 Z2+X2 喜旺地忌还原', () => {
    const r = assessZhenquanZaGeQuyun([P('甲', '戌'), P('丁', '卯'), P('壬', '寅'), P('甲', '辰')]);
    expect(r.map((n) => n.verse)).toEqual(['杂格从化喜化神印绶', '杂格徐注化气喜旺地忌还原']);
    expect(r[1].verdict).toContain('日主还原之地');
  });

  it('X3 从格取运：王十万例（从财）第二注土金水忌火乡；李侍郎例（从煞）第二注金运最美', () => {
    const r = assessZhenquanZaGeQuyun([P('庚', '申'), P('乙', '酉'), P('丙', '申'), P('己', '丑')]);
    expect(r.map((n) => n.verse)).toEqual(['杂格弃命保财喜伤食财', '杂格徐注从财运宜财党']);
    const r2 = assessZhenquanZaGeQuyun([P('乙', '酉'), P('乙', '酉'), P('乙', '酉'), P('甲', '申')]);
    expect(r2.map((n) => n.verse)).toEqual(['杂格弃命从煞喜财官', '杂格徐注从煞金运最美']);
  });

  it('X4 刑合从儿取运：十二节度使例返出 Z8+X4', () => {
    const r = assessZhenquanZaGeQuyun([P('乙', '未'), P('癸', '卯'), P('癸', '卯'), P('甲', '寅')]);
    expect(r.map((n) => n.verse)).toEqual(['杂格刑合忌填实金乡', '杂格徐注刑合实为从儿']);
    expect(r[1].verdict).toContain('不忌比劫');
  });

  it('X5 倒冲两神成象：戊午×4 返出 Z3+X5', () => {
    const r = assessZhenquanZaGeQuyun([P('戊', '午'), P('戊', '午'), P('戊', '午'), P('戊', '午')]);
    expect(r.map((n) => n.verse)).toEqual(['杂格倒冲忌填实', '杂格徐注倒冲两神成象']);
    expect(r[1].verdict).toContain('一杯水救车薪之火');
  });

  it('X6 金水偏旺：朝阳徐注例（戊辰辛酉辛酉戊子）返出 Z4+X6', () => {
    const r = assessZhenquanZaGeQuyun([P('戊', '辰'), P('辛', '酉'), P('辛', '酉'), P('戊', '子')]);
    expect(r.map((n) => n.verse)).toEqual(['杂格朝阳喜土金水', '杂格徐注金水偏旺顺取']);
  });

  it('X7 驳合禄俗名：赵丞相型（己酉辛未癸未庚申）双注并存——正文合禄+徐注驳', () => {
    const r = assessZhenquanZaGeQuyun([P('己', '酉'), P('辛', '未'), P('癸', '未'), P('庚', '申')]);
    expect(r.map((n) => n.verse)).toEqual(['杂格合禄忌填实官煞', '杂格徐注驳合禄俗名']);
    expect(r[1].verdict).toContain('官煞混杂');
  });

  it('X8 子遥巳实为财格：罗御史例（甲申甲戌甲子甲子）', () => {
    const r = assessZhenquanZaGeQuyun([P('甲', '申'), P('甲', '戌'), P('甲', '子'), P('甲', '子')]);
    expect(r).toHaveLength(1);
    expect(r[0].verse).toBe('杂格徐注子遥巳实为财格');
    expect(r[0].verdict).toContain('用财损印');
  });

  it('诚实登记：L362 一切无理之格置勿取 + L363-364 伤官伤尽驳论（方法论评议无可实装判据）', () => {
    const c = readFileSync(resolve(root, 'src/engine/bazi/bazi_zhenquan_jixiong_chunza.ts'), 'utf-8');
    expect(c).toContain('L362 拱禄拱贵等「一切无理之格既置勿取」原书自废不装');
    expect(c).toContain('L363-364 伤官伤尽辨为方法论评议（徐注已涵盖伤官忌官义于 B2915 S7 用官域）不装');
  });

  it('注释头更新：域链含 X 域', () => {
    const c = readFileSync(resolve(root, 'src/engine/bazi/bazi_zhenquan_jixiong_chunza.ts'), 'utf-8');
    expect(c).toContain('B2923 补：X 域徐注取运');
  });
});
