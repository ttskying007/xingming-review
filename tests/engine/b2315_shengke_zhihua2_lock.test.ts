/** B2315 锁：论生尅制化批二 10 判（引语 flatten 唯一 + 夹具命中锁定）
 * 探针实证命中集（2026-10-06，_tmp_b2315_dbg 已删）：
 * r14=[ciWeiSun,zhiHou,dangHeShuangZheng] r15=[woShengWoKe,guanGuiChengTing,shenBuRen] r16=[xianGanYi,zhiHou,woShengWoKe,shengKeLaiWang,shanEZhongGua,guanGuiChengTing]
 * r17=[zhongXiong,chunYang,shanEZhongGua] r18=[zhiHou,maDaiJian,chunYang,chongShenKeRu,guanGuiChengTing,shenBuRen]
 * r19=[ciWeiSun,juShenQingLeng] r20=[zhiQian,kongWangGuiQi,guanGuiChengTing] r21=[zhiQian,maWuJiang,guanGuiChengTing,shaJianGuanYin]
 * r22=[zhongXiong,chunYang,guanGuiChengTing,shaJianGuanYin,shenBuRen] r23=[zhongXiong,kongWangGuiQi,guanGuiChengTing,shenBuRen]
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessShengKeZhihua } from '../../src/engine/bazi/bazi_shengke_zhihua';

const P = (s: string) => { const [gan, zhi] = s.split(''); return { gan, zhi }; };

describe('B2315 论生尅制化批二', () => {
  const fx: Array<[string[], string]> = [
    [['戊辰', '乙丑', '甲辰', '乙亥'], 'dangHeShuangZheng'],
    [['甲戌', '丙子', '甲戌', '己巳'], 'woShengWoKe'],
    [['丁丑', '壬子', '甲寅', '己亥'], 'shengKeLaiWang'],
    [['庚子', '庚子', '甲申', '庚子'], 'shanEZhongGua'],
    [['甲申', '庚午', '甲寅', '庚午'], 'chongShenKeRu'],
    [['乙卯', '乙卯', '甲寅', '乙卯'], 'juShenQingLeng'],
    [['己戌', '甲子', '甲子', '辛未'], 'kongWangGuiQi'],
    [['庚申', '丁亥', '甲戌', '丁卯'], 'guanGuiChengTing'],
    [['庚戌', '戊子', '甲戌', '庚午'], 'shaJianGuanYin'],
    [['戊戌', '戊戌', '甲戌', '辛酉'], 'shenBuRen'],
  ];
  const labels = ['党合双争', '我生我克', '合主扶持', '善恶众寡', '冲神克入', '局神清冷', '空亡消息', '抑扶称停', '煞见官隐', '身不能任'];
  fx.forEach(([arr, key], i) => {
    it(labels[i] + ' 夹具命中', () => {
      const r = assessShengKeZhihua(arr.map(P), '甲');
      expect(r.map((x) => x.key)).toContain(key);
    });
  });
  it('空柱负例', () => { expect(assessShengKeZhihua([], '甲')).toEqual([]); });
  it('引语 10 条 flatten 全库唯一', () => {
    const t = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
    const flat = t.replace(/[^一-鿿]/g, '');
    const quotes = ['党合双争妻财两义', '我生我尅情能退他尅他生气自归', '生尅来往合主扶持', '善恶繁难时分众寡', '善恶冲神尅则入生则通', '局神无取闲来一清冷', '空亡消息数端岂止十干缺处', '官贵抑扶两立称停一路镃基', '煞见官隠以托情官显煞藏而立义', '物皆妙意身不能任'];
    for (const q of quotes) expect(flat.split(q).length - 1).toBe(1);
  });
  it('台账已落 B2315', () => { expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2315（八百七十'); });
});
