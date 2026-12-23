/**
 * 择日法方法论(正五行太岁三煞月建)
 * 基于古籍方法论生成 — 含识别法/计算法/断法
 */
import { FengshuiPassage } from '../types';
const src = (s: string, v: 'verified_original'|'paraphrased'|'inferred' = 'paraphrased') => ({ source: s, sourceUrl: 'https://ctext.org', sourceVerification: v });

export const genZeriMethodPassages: FengshuiPassage[] = [
  { id: 'GEN_ZERIMETHOD_001', text: '【正五行择日法】核心原则：日课四柱（年月日时各取天干地支）须与所做之事、所用之山向五行相配。计算法：第一确定事主命卦五行。第二确定所用山向五行。第三选取日课使日课五行生扶山向五行且不克事主命卦。具体操作：查万年历取年月日时四柱，分析四柱天干地支五行旺衰，取日干为日课之主，日干须生旺山向五行。忌：日课冲克坐山、冲克年命、犯三煞方、犯太岁。据《催官篇》「催官先须觅善日」及《协纪辨方书》择日总论。', ...src('催官篇','paraphrased'), chapter: '择日总法', keywords: ["正五行择日","日课四柱","生扶山向","忌冲克"], school: '择日派',
    rule: { dimension: 'overall', condition: { type: 'always' }, effect: { scoreDelta: 0, confidence: 1, aspect: '正五行择日', recommendation: '日课须：日干生扶山向五行、不冲克事主年命、避三煞太岁' }, applicableTo: ['yin','yang'] } },
  { id: 'GEN_ZERIMETHOD_002', text: '【太岁方位禁忌与推算】太岁方即流年地支所指方位：子年太岁在北（子方），丑年在东北偏北（丑方），依次类推。推算法：查当年天干地支之地支即知太岁方位。断法：太岁方绝对忌动土修造（不可在太岁方位挖土建房修墙），动则犯太岁主凶灾横祸官非。岁破方（太岁对面）同忌。识别法：以罗盘确定宅之二十四山方位，查当年地支确定太岁在何方。如2024甲辰年太岁在辰方（东南偏南），岁破在戌方（西北偏北），此二方忌动。据《协纪辨方书》太岁论。', ...src('协纪辨方书','paraphrased'), chapter: '太岁论', keywords: ["太岁方位","岁破","忌动土","流年地支"], school: '择日派',
    rule: { dimension: 'overall', condition: { type: 'feature_match', features: ["zeri_taisui_method"] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '太岁禁忌', recommendation: '当年地支方=太岁方，对面=岁破方，二者绝对忌动土' }, applicableTo: ['yin','yang'] } },
  { id: 'GEN_ZERIMETHOD_003', text: '【三煞方位推算法】三煞指劫煞、灾煞、岁煞三者合称。推算法按年支三合局：申子辰年三煞在南（巳午未方），寅午戌年三煞在北（亥子丑方），亥卯未年三煞在西（申酉戌方），巳酉丑年三煞在东（寅卯辰方）。记忆口诀："申子辰煞南，寅午戌煞北，亥卯未煞西，巳酉丑煞东"。断法：三煞方忌坐不忌向——即不可在三煞方坐山（修造时不可背靠三煞方），但可以朝向三煞方（面向三煞方反为制煞有力）。据《协纪辨方书》三煞论。', ...src('协纪辨方书','paraphrased'), chapter: '三煞论', keywords: ["三煞推算","申子辰寅午戌","忌坐不忌向","年支三合"], school: '择日派',
    rule: { dimension: 'overall', condition: { type: 'feature_match', features: ["zeri_sansha_method"] }, effect: { scoreDelta: -4, confidence: 0.75, aspect: '三煞方位', recommendation: '三煞按年支三合定：忌坐不忌向。申子辰年煞南，依此类推' }, applicableTo: ['yin','yang'] } },
  { id: 'GEN_ZERIMETHOD_004', text: '【月建吉凶与天德月德】月建即每月之建星（正月建寅、二月建卯...十二月建丑）。月破为月建之对冲方——正月破在申、二月破在酉...月破方大凶忌一切修造动工。天德月德为大吉神：天德按月份定（正月丁、二月申、三月壬、四月辛、五月亥、六月甲、七月癸、八月寅、九月丙、十月乙、十一月巳、十二月庚），月德按月份定（正月丙、二月甲、三月壬、四月庚为一组循环）。逢天德月德日百事可为百无禁忌。据《协纪辨方书》神煞篇。', ...src('协纪辨方书','paraphrased'), chapter: '月建论', keywords: ["月建","月破","天德月德","择吉神煞"], school: '择日派',
    rule: { dimension: 'overall', condition: { type: 'always' }, effect: { scoreDelta: 0, confidence: 0.75, aspect: '月建吉凶', recommendation: '月破(建之对冲)大凶忌用；天德月德日大吉百事可为' }, applicableTo: ['yin','yang'] } },
];
