/**
 * 分金兼向断语 advisory（B1421）——《二十四山罗经》48 条逐字语证规则化
 *
 * 输入：穴位罗盘坐山 + 兼向坐山（luopan_engine 山内偏移 diff>阈值 判兼，
 * jianSitting 为偏移方向相邻山）；查《二十四山罗经》分金断语表输出逐字断语。
 *
 * 诚实化边界：
 *  - 正线（非兼）不产断语（语料为兼向断，无正线条文）；
 *  - 断语仅作 advisory 展示，不计入评分（不无据改动打分面，1081 先例）；
 *  - 断语以坐山兼向立断（语料体例），朝向分金另论——disclaimer 明示；
 *  - 表中无对应配对（非相邻山等）诚实缺省 undefined。
 */
import { ershisishanLuojingPassages } from '../passages/ershisishan_luojing';

export interface FenjinAdvisory {
  /** 兼向标记，如「壬山兼子」 */
  tag: string;
  /** 逐字断语（verified_original） */
  text: string;
  /** 条文 id（ESSLJ_001..048） */
  passageId: string;
  source: '二十四山罗经';
  sourceVerification: 'verified_original';
  /** 诚实化声明（断语体例为坐山兼向、吉凶断语非现代语义） */
  disclaimer: string;
}

const FENJIN_INDEX = new Map<string, { text: string; id: string }>();
for (const p of ershisishanLuojingPassages) {
  // 条文原格式「X山兼Y：断语」，取「X山兼Y」为键
  const m = p.text.match(/^([坤艮震巽坎离乾兑甲乙丙丁庚辛壬癸子丑寅卯辰巳午未申酉戌亥]山兼[坤艮震巽坎离乾兑甲乙丙丁庚辛壬癸子丑寅卯辰巳午未申酉戌亥])：/);
  if (m) FENJIN_INDEX.set(m[1], { text: p.text, id: p.id });
}

/**
 * 兼向分金断语查询。
 * @param sitting 穴位坐山（如 '壬'）
 * @param jianSitting 兼向坐山（luopan_engine jianDetails.jianSitting；正线为 null/undefined）
 */
export function getFenjinAdvisory(
  sitting: string | undefined,
  jianSitting: string | null | undefined,
): FenjinAdvisory | undefined {
  if (!sitting || !jianSitting) return undefined;
  const tag = `${sitting}山兼${jianSitting}`;
  const hit = FENJIN_INDEX.get(tag);
  if (!hit) return undefined;
  return {
    tag,
    text: hit.text,
    passageId: hit.id,
    source: '二十四山罗经',
    sourceVerification: 'verified_original',
    disclaimer: '《二十四山罗经》兼向分金断语（坐山兼向体例），仅作传统语证展示，不构成现代结论、不计入评分',
  };
}
