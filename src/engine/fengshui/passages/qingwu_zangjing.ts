/**
 * 《青乌先生葬经》— 青乌先生（托名汉人），金·兀钦仄注本
 *
 * 阴宅祖书之一，郭璞《葬书》所引"经曰"多出于此。
 * 文简而严、约而当：山水凝澄、气乘风散、四凶穴、七不葬等纲领皆出焉。
 * 原文来源：1994 重庆出版社《中国神秘文化典籍类编·堪舆集成》排印本
 * （OCR：补充资料_提取/类编_03堪舆集成1，汇考五 p160-164，排印清晰）。
 * 直录经文，OCR 讹字据通行本校勘（浑沦/丰财/囚侯/蜿蜒/腾漏/败椁/滴沥等）。
 */
import { FengshuiPassage } from './types';

const source = '青乌先生葬经';

export const qingwuZangjingPassages: FengshuiPassage[] = [
  // ── 气化本原 ──
  {
    id: 'QWZJ_001', text: '盘古浑沦，气萌大朴，分阴分阳，为清为浊，生老病死，谁实主之。', source, chapter: '堪舆集成·汇考五', sourceVerification: 'verified_original', keywords: ['盘古浑沦', '气萌大朴', '阴阳清浊'], school: 'luantou',
  },
  {
    id: 'QWZJ_002', text: '山川融结，峙流不绝，双眸若无，乌乎其别。福厚之地，雍容不迫，四合周顾，辨其主客。', source, chapter: '堪舆集成·汇考五', sourceVerification: 'verified_original', keywords: ['山川融结', '福厚之地', '雍容不迫', '四合周顾'], school: 'luantou',
  },
  // ── 山水凝澄 ──
  {
    id: 'QWZJ_003', text: '山欲其凝，水欲其澄。山来水回，逼贵丰财；山止水流，虏王囚侯。', source, chapter: '堪舆集成·汇考五', sourceVerification: 'verified_original', keywords: ['山凝水澄', '山来水回', '山止水流'], school: 'luantou',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_straight_incoming'] }, effect: { scoreDelta: -4, confidence: 0.85, aspect: '山止水流之诫', recommendation: '水直流不回为"山止水流，虏王囚侯"之象，宜择山来水回之地' }, applicableTo: ['yin'] },
  },
  {
    id: 'QWZJ_004', text: '山顿水曲，子孙千亿；山走水直，从人寄食。水过西东，财宝无穷；三横四直，官职弥崇。九曲委蛇，准拟沙堤；重重交锁，极品官资。', source, chapter: '堪舆集成·汇考五', sourceVerification: 'verified_original', keywords: ['山顿水曲', '山走水直', '九曲委蛇', '重重交锁'], school: 'luantou',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_curved_incoming'] }, effect: { scoreDelta: 4, confidence: 0.85, aspect: '山顿水曲', recommendation: '水曲九转如委蛇者主贵，山顿水曲子孙千亿' }, applicableTo: ['yin'] },
  },
  {
    id: 'QWZJ_005', text: '气乘风散，脉遇水止。藏隐蜿蜒，富贵之地。', source, chapter: '堪舆集成·汇考五', sourceVerification: 'verified_original', keywords: ['气乘风散', '脉遇水止', '藏隐蜿蜒'], school: 'luantou',
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['wind_exposed'] }, effect: { scoreDelta: -3, confidence: 0.85, aspect: '气乘风散', recommendation: '穴场受风则生气散逸，宜取藏隐蜿蜒、界水而止之地' }, applicableTo: ['yin'] },
  },
  // ── 四凶穴 ──
  {
    id: 'QWZJ_006', text: '不蓄之穴，是谓腐骨；不及之穴，主人绝灭；腾漏之穴，翻棺败椁；背囚之穴，寒泉滴沥。其为可畏，可不慎乎。', source, chapter: '堪舆集成·汇考五', sourceVerification: 'verified_original', keywords: ['不蓄之穴', '不及之穴', '腾漏之穴', '背囚之穴'], school: 'luantou',
  },
  // ── 感应之理 ──
  {
    id: 'QWZJ_007', text: '百年幻化，离形归真，精神入门，骨骸反根，吉气感应，鬼福及人。', source, chapter: '堪舆集成·汇考五', sourceVerification: 'verified_original', keywords: ['离形归真', '骨骸反根', '吉气感应', '鬼福及人'], school: 'luantou',
  },
  {
    id: 'QWZJ_008', text: '东山吐焰，西山起云，穴吉而温，富贵绵延；其或反是，子孙孤贫。', source, chapter: '堪舆集成·汇考五', sourceVerification: 'verified_original', keywords: ['东山吐焰', '西山起云', '穴吉而温'], school: 'luantou',
  },
  // ── 七不葬 ──
  {
    id: 'QWZJ_009', text: '童断与石，过独逼侧，能生新凶，能消已福。', source, chapter: '堪舆集成·汇考五', sourceVerification: 'verified_original', keywords: ['童断石', '过独逼侧', '不葬之山'], school: 'luantou',
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['barren_hill'] }, effect: { scoreDelta: -6, confidence: 0.9, aspect: '童山之诫', recommendation: '童山无生气不可葬，犯之能生新凶、能消已福' }, applicableTo: ['yin'] },
  },
  // ── 主客区卫 ──
  {
    id: 'QWZJ_010', text: '贵气相资，本原不脱，前后区卫，有主有客。水行不流，外狭内阔，大地平洋，杳茫莫测。沼沚池湖，真龙憩息，情当内求，慎勿外觅，形势弯趋，享用五福。', source, chapter: '堪舆集成·汇考五', sourceVerification: 'verified_original', keywords: ['前后区卫', '大地平洋', '沼沚池湖', '真龙憩息'], school: 'luantou',
  },
  {
    id: 'QWZJ_011', text: '势止形昂，前涧后冈，位至侯王；形止势缩，前案回曲，金谷碧玉。山随水著，迢迢来路，挹而注之，穴须回顾。', source, chapter: '堪舆集成·汇考五', sourceVerification: 'verified_original', keywords: ['势止形昂', '前涧后冈', '穴须回顾'], school: 'luantou',
  },
  {
    id: 'QWZJ_012', text: '天光下临，百川同归，真龙所泊，孰辨玄微。若乃断而复续，去而复留，奇形异相，千金难求。', source, chapter: '堪舆集成·汇考五', sourceVerification: 'verified_original', keywords: ['天光下临', '百川同归', '奇形异相'], school: 'luantou',
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_gate_locked'] }, effect: { scoreDelta: 3, confidence: 0.8, aspect: '重重交锁', recommendation: '水口重重交锁、百川同归者为真龙所泊，极品官资之地' }, applicableTo: ['yin'] },
  },
  {
    id: 'QWZJ_013', text: '草木郁茂，吉气相随，内外表里，或然或为。三冈全气，八方会势，前遮后拥，诸祥毕至。地贵平夷，土贵有支，穴取安止，水取迢递。', source, chapter: '堪舆集成·汇考五', sourceVerification: 'verified_original', keywords: ['草木郁茂', '三冈全气', '地贵平夷', '穴取安止'], school: 'luantou',
  },
  // ── 立向与葬诫 ──
  {
    id: 'QWZJ_014', text: '向定阴阳，切莫乖戾，差之毫厘，谬以千里。择术之善，建都立县，一或非宜，立主贫贱。', source, chapter: '堪舆集成·汇考五', sourceVerification: 'verified_original', keywords: ['向定阴阳', '差之毫厘', '谬以千里'], school: 'luantou',
  },
  {
    id: 'QWZJ_015', text: '葬不斩草，名曰盗葬；葬近祖坟，殃及儿孙。一坟荣盛，十坟孤贫。穴吉葬凶，与弃尸同，阴阳符合，天地交通。', source, chapter: '堪舆集成·汇考五', sourceVerification: 'verified_original', keywords: ['盗葬', '一坟荣盛', '穴吉葬凶'], school: 'luantou',
  },
  // ── 总诀 ──
  {
    id: 'QWZJ_016', text: '内气萌生，外气成形，内外相乘，风水自成。察以眼界，会以情性，若能悟此，天下横行。', source, chapter: '堪舆集成·汇考五', sourceVerification: 'verified_original', keywords: ['内气萌生', '外气成形', '内外相乘', '风水自成'], school: 'luantou',
  }, // B1559：总诀型 always+0 分伪 rule 撤除（幽灵收尾，删 rule 留条文）
];
