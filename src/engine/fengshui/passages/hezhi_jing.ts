/**
 * 《何知经》— 相传管氏形势断验歌诀（《古今图书集成·堪舆部》第675卷辑录）
 *
 * "何知人家……"句式的峦头断验经典：以宅外山水形态直断家宅祸福，
 * 是形势派"望气断宅"的代表文献，与《阳宅十书》互为表里。
 * 原文来源：古今图书集成·艺术典·堪舆部（本地扫描 53 页
 * OCR：补充资料_提取/古今图书集成_阳宅十书*.ocr.txt）。
 * 木刻竖排 OCR 列序有乱，条文按歌诀逐句校对整理，标 paraphrased。
 */
import { FengshuiPassage } from './types';

const source = '何知经';

export const hezhiJingPassages: FengshuiPassage[] = [
  {
    id: 'HZJ_001', text: '何知人家贫了贫，山走山斜水返身。何知人家富了富，圆峰磊落皆朝护。', source, chapter: '贫富', sourceVerification: 'paraphrased', keywords: ['山走水返', '圆峰朝护', '贫富断'], school: 'luantou',
    rule: { dimension: 'sand', condition: { type: 'score_range', dimension: 'sand', max: 40 }, effect: { scoreDelta: -3, confidence: 0.75, aspect: '山走水返', recommendation: '四山走窜倾斜、水城反背为退财之象，砂水无情不聚财' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'HZJ_002', text: '何知人家贵了贵，文笔秀峰当案起。何知人家出富豪，一山高了一山高。', source, chapter: '富贵', sourceVerification: 'paraphrased', keywords: ['文笔峰', '当案', '层峦递高'], school: 'luantou',
    rule: { dimension: 'sand', condition: { type: 'score_range', dimension: 'sand', min: 75 }, effect: { scoreDelta: 3, confidence: 0.75, aspect: '文峰贵砂', recommendation: '案前文笔秀峰主贵，朝山层层递高主富，砂法上格' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'HZJ_003', text: '何知人家破败时，一山低了一山低。何知人家出孤寡，琵琶侧扇孤峰斜。', source, chapter: '破败孤寡', sourceVerification: 'paraphrased', keywords: ['层峦递低', '孤峰侧扇', '破败孤寡'], school: 'luantou',
    rule: { dimension: 'sand', condition: { type: 'score_range', dimension: 'sand', max: 45 }, effect: { scoreDelta: -2, confidence: 0.7, aspect: '砂形退败', recommendation: '朝山层层递低为退败之象，孤峰斜侧主孤，宜避此等砂形' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'HZJ_004', text: '何知人家少年亡，前也塘兮后也塘。何知人家不旺财，只少源头活水来。', source, chapter: '塘水', sourceVerification: 'paraphrased', keywords: ['前后夹塘', '源头活水', '少亡不旺'], school: 'luantou',
    rule: { dimension: 'overall', condition: { type: 'score_range', dimension: 'water', max: 45 }, effect: { scoreDelta: -3, confidence: 0.7, aspect: '塘水失宜', recommendation: '宅前宅后双塘夹峙为凶，水贵有源有情，死水无源不聚财' }, applicableTo: ['yang'] },
  },
  {
    id: 'HZJ_005', text: '何知人家受孤栖，水走明堂似簸箕。何知人家出残疾，只因水带黄泉入。', source, chapter: '明堂水法', sourceVerification: 'paraphrased', keywords: ['明堂簸箕水', '黄泉水', '孤栖残疾'], school: 'luantou',
    rule: { dimension: 'water', condition: { type: 'score_range', dimension: 'water', max: 40 }, effect: { scoreDelta: -3, confidence: 0.7, aspect: '明堂泄水', recommendation: '明堂水直泄如簸箕主孤，水路犯黄泉主疾，须关拦改道' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'HZJ_006', text: '何知人家吊颈死，龙虎头上有条路。何知人家忤逆生，龙虎山斗或开口。', source, chapter: '龙虎', sourceVerification: 'paraphrased', keywords: ['龙虎带路', '龙虎相斗', '龙虎开口'], school: 'luantou',
    rule: { dimension: 'sand', condition: { type: 'score_range', dimension: 'sand', max: 42 }, effect: { scoreDelta: -2, confidence: 0.65, aspect: '龙虎破损', recommendation: '龙虎砂头上开路为破，两砂相斗相射主家宅不和' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'HZJ_007', text: '何知人家被贼偷，一山走出一山钩。何知人家二姓居，一边山有一边无。', source, chapter: '护砂偏缺', sourceVerification: 'paraphrased', keywords: ['探头钩砂', '左右偏缺', '护砂不全'], school: 'luantou',
  },
  {
    id: 'HZJ_008', text: '何知人家被火烧，四边山脚似芭蕉。何知人家常发哭，面前有个鬼神屋。', source, chapter: '火形冲射', sourceVerification: 'paraphrased', keywords: ['山脚芭蕉', '鬼神屋', '火形煞'], school: 'luantou',
  },
  {
    id: 'HZJ_009', text: '何知人家修善果，面前有个香炉山。何知人家出蹒跛，前后金星齐带火。', source, chapter: '砂形应事', sourceVerification: 'paraphrased', keywords: ['香炉山', '金星带火', '砂形应事'], school: 'luantou',
  },
  {
    id: 'HZJ_010', text: '龙无气脉仔细相，相山并相水，断山祸福灵如见。千形万象在其中，不外此经而已矣。', source, chapter: '总结', sourceVerification: 'paraphrased', keywords: ['相山相水', '断验总诀', '形象察气'], school: 'luantou',
    rule: { dimension: 'overall', condition: { type: 'always' }, effect: { scoreDelta: 0, confidence: 0.8, aspect: '形象断验', recommendation: '断宅先相山水形象：砂水有情为福，走窜反背为祸，形象即气之表' }, applicableTo: ['yin', 'yang'] },
  },
];
