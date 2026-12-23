// B3240 滴天髓君臣母子四象机判锁（ditiansui_chanwei_clean.txt @126707-131200）
import { describe, it, expect } from 'vitest';
import { assessDitiansuiSixiang } from '../../src/engine/bazi/bazi_ditiansui_sixiang.ts';

const P = (g: string, z: string) => ({ gan: g, zhi: z });

describe('B3240 滴天髓四象', () => {
  it('君象：满局木+官一二金（语例 甲寅×3+庚午/戊寅）', () => {
    // 语例：戊寅 甲寅 甲寅 庚午——满盘皆木+时上庚金无根，午火通关臣顺君安
    const a = assessDitiansuiSixiang([P('戊', '寅'), P('甲', '寅'), P('甲', '寅'), P('庚', '午')]);
    const jun = a.find(n => n.xiang === '君象');
    expect(jun).toBeTruthy();
    expect(jun!.negative).toBe(false); // 有火通关
    expect(jun!.verdict).toContain('火');
  });

  it('君象无通关 → 负注', () => {
    const a = assessDitiansuiSixiang([P('癸', '卯'), P('乙', '卯'), P('甲', '寅'), P('辛', '未')]);
    const jun = a.find(n => n.xiang === '君象');
    expect(jun).toBeTruthy();
    expect(jun!.negative).toBe(true); // 无火
  });

  it('臣象：满局木+财一二土', () => {
    const a = assessDitiansuiSixiang([P('甲', '寅'), P('甲', '寅'), P('甲', '寅'), P('己', '亥')]);
    const chen = a.find(n => n.xiang === '臣象');
    expect(chen).toBeTruthy();
    expect(chen!.verdict).toContain('财星一二');
  });

  it('母象：满局木+食伤一二火（语例 戊午甲寅乙卯己卯）', () => {
    const a = assessDitiansuiSixiang([P('戊', '午'), P('甲', '寅'), P('乙', '卯'), P('己', '卯')]);
    const mu = a.find(n => n.xiang === '母象');
    expect(mu).toBeTruthy();
    expect(mu!.negative).toBe(false); // 无水（印）→ 宜助子势
  });

  it('母象见印 → 负注（母多了病见水子伤）', () => {
    const a = assessDitiansuiSixiang([P('癸', '卯'), P('丙', '辰'), P('甲', '寅'), P('乙', '亥')]);
    const mu = a.find(n => n.xiang === '母象');
    expect(mu).toBeTruthy();
    expect(mu!.negative).toBe(true); // 癸水透=母之母（印）
  });

  it('子象：满局木+印一二水（语例 癸亥乙卯甲寅乙亥）', () => {
    const a = assessDitiansuiSixiang([P('癸', '亥'), P('乙', '卯'), P('甲', '寅'), P('乙', '亥')]);
    const zi = a.find(n => n.xiang === '子象');
    expect(zi).toBeTruthy();
    expect(zi!.verdict).toContain('子众母衰');
  });

  it('子象见财 → 负注（子恋妇不顾母）', () => {
    const a = assessDitiansuiSixiang([P('己', '卯'), P('乙', '卯'), P('甲', '寅'), P('甲', '子')]);
    const zi = a.find(n => n.xiang === '子象');
    expect(zi).toBeTruthy();
    expect(zi!.negative).toBe(true); // 己土=财
  });

  it('非满局不注（异党干透≥3 无四象）', () => {
    // 异党干透 3：混合盘无满局结构
    const a = assessDitiansuiSixiang([P('丙', '子'), P('辛', '卯'), P('壬', '子'), P('丁', '卯')]);
    expect(a.length).toBe(0);
  });

  it('同柱两象并存（君象+臣象同官财…互斥：官=君，君象优先场景互不覆盖）', () => {
    // 满局木+金二+土一 → 君象（官一二）+臣象不触发（臣=财一二未达）……实际上臣象=财星
    const a = assessDitiansuiSixiang([P('庚', '申'), P('甲', '寅'), P('甲', '寅'), P('甲', '戌')]);
    expect(a.filter(n => n.xiang === '君象').length).toBe(1);
  });
});
