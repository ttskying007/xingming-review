/**
 * B2928 测试锁：真诠·论墓库刑冲之说（L150-160）注记域 assessZhenquanMuKuXingChong
 *
 * 语证（1-indexed）：L150 杂气定义透干清用 / L156 俗书财官入库不冲不发=子平无是说 /
 * L157 财官属土冲则库启（甲用戊财辰戌冲）·为水冲则反累（己生辰月壬财戌冲劫动、丁生辰月壬官戌冲伤官）/
 * L158 出库为投库之谬+身坐库根 / L159 四墓土冲=冲动非冲克（癸生辰月透戊官戌冲不破格）/ L160 总结句。
 *
 * 真锚用例（古例取自原文）：
 * - 甲用戊财辰戌冲=土财官库启（L157 原例甲生辰月戊土透+辰戌冲）
 * - 己生辰月壬财戌冲=水财反累劫动（L157 原例）
 * - 丁生辰月壬官戌冲=水官反累伤官（L157 原例）
 * - 癸生辰月透戊官戌冲=土官冲动非冲克不破格（L159 原例）
 * - 非墓月带库求冲=谬（L158 后半）
 * 诚实登记：L152-154 有情无情精微辨析 defer；M 域优先级=透干清用>冲墓性质>出库谬>兜底。
 */
import { describe, it, expect } from 'vitest';
import { assessZhenquanMuKuXingChong } from '../../src/engine/bazi/bazi_zhenquan_jixiong_chunza.ts';

const P = (qian: string, yue: string, ri: string, shi: string) => [
  { gan: qian[0], zhi: qian[1] }, { gan: yue[0], zhi: yue[1] }, { gan: ri[0], zhi: ri[1] }, { gan: shi[0], zhi: shi[1] },
];

describe('B2928 真诠墓库刑冲注记锁', () => {
  it('M1a 财官属土+冲墓=冲则库启（甲生辰月戊透+戌冲，L157 原例）', () => {
    // 甲日，辰月（戊乙癸），戊土偏财透年干，时支戌冲辰
    const r = assessZhenquanMuKuXingChong(P('戊辰', '戊辰', '甲子', '甲戌'));
    expect(r.length).toBeGreaterThanOrEqual(1);
    const hit = r.find((n) => n.verse === '财官属土冲则库启');
    expect(hit).toBeTruthy();
    expect(hit!.quote).toContain('冲则库启');
    expect(hit!.verdict).toContain('戊');
    expect(hit!.verdict).toContain('干既透即不冲而亦得');
  });

  it('M1b 财透无冲=杂气透干取清（甲生辰月戊透无冲）', () => {
    const r = assessZhenquanMuKuXingChong(P('戊辰', '戊辰', '甲子', '甲子'));
    const hit = r.find((n) => n.verse === '杂气财官透干取清');
    expect(hit).toBeTruthy();
    expect(hit!.quote).toContain('透干会取其清者用之');
  });

  it('M2a 财为水+冲墓=冲则反累（己生辰月壬财透+戌冲，L157 原例）', () => {
    // 己日，辰月藏戊乙癸，壬水正财透年，时支戌冲辰（土动劫起）
    const r = assessZhenquanMuKuXingChong(P('壬申', '戊辰', '己卯', '甲戌'));
    const hit = r.find((n) => n.verse === '财官为水冲则反累');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('劫动');
    expect(hit!.quote).toContain('冲则反累');
  });

  it('M2b 官为水+冲墓=反累伤官（丁生辰月壬官透+戌冲，L157 原例）', () => {
    // 丁日，辰月，壬水正官透年，时支戌冲辰
    const r = assessZhenquanMuKuXingChong(P('壬寅', '甲辰', '丁卯', '庚戌'));
    const hit = r.find((n) => n.verse === '财官为水冲则反累');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('伤官');
  });

  it('M3 土为官星+冲墓=冲动非冲克不破格（癸生辰月透戊官+戌冲，L159 原例）', () => {
    // 癸日，辰月藏戊（正官），戊土官透年干，时支戌冲辰
    const r = assessZhenquanMuKuXingChong(P('戊戌', '庚辰', '癸丑', '辛亥'));
    const hit = r.find((n) => n.verse === '四墓土官冲动非冲克');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('冲动之冲');
    expect(hit!.quote).toContain('非冲克之冲');
  });

  it('M4 月令非四墓+带库≥2=求冲之谬（L158 后半）', () => {
    // 甲日，酉月（正官格），年辰时戌带库
    const r = assessZhenquanMuKuXingChong(P('戊辰', '癸酉', '甲寅', '戊戌'));
    const hit = r.find((n) => n.verse === '月令非四墓带库求冲之谬');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('种种谬论');
  });

  it('M5 出库为投库之谬（L158 前半）：库物透干+局带冲支', () => {
    // 甲日辰月，癸印透时干（辰中癸透=库物已出），日支戌冲辰——不当求冲
    const r = assessZhenquanMuKuXingChong(P('丙戌', '壬辰', '甲寅', '癸酉'));
    // 癸=正印非财官 → 落 M3 出库谬域
    const hit = r.find((n) => n.verse === '出库为投库之谬');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('已干头透出');
  });

  it('M6 兜底：四墓月无透无冲=杂气定义句（L150）', () => {
    const r = assessZhenquanMuKuXingChong(P('甲子', '壬辰', '甲寅', '甲子'));
    const hit = r.find((n) => n.verse === '杂气藏而不杂');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('辰藏戊乙癸');
  });

  it('M7 非墓月且带库<2=空出（域静默正确性）', () => {
    const r = assessZhenquanMuKuXingChong(P('甲子', '癸酉', '甲寅', '甲子'));
    expect(r.every((n) => n.verse !== '月令非四墓带库求冲之谬')).toBe(true);
  });
});
