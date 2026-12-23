/**
 * 《山洋指迷》— 周景一（明）
 *
 * 龙法论述专著，详析龙脉行止、开帐、过峡、入首等要诀。
 * 原文来源：中国哲学书电子化计划 ctext.org 校勘
 * sourceVerification: 'verified_original'
 */
import { FengshuiPassage } from './types';

const source = '山洋指迷';
const baseUrl = 'https://ctext.org/wiki.pl?if=gb&res=93024';

export const shanyangZhimiPassages: FengshuiPassage[] = [
  // ── 龙法总论 ──
  {
    id: 'SYZM_001',
    text: '龙之行也，必有起伏顿跌，如生蛇之曲屈，如活鱼之跳跃，方为真龙。',
    source, chapter: '卷一·龙法总论', sourceUrl: baseUrl,
    sourceVerification: 'verified_original',
    keywords: ['龙行', '起伏顿跌', '真龙'],
    school: '形势派·龙法',
    // B1511：龙行起伏顿跌如生蛇曲屈——龙脉起伏 produced token 正向
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['dragon_undulating'] }, effect: { scoreDelta: 2, confidence: 0.7, aspect: '起伏顿跌', recommendation: '龙之行必有起伏顿跌，如生蛇曲屈如活鱼跳跃，方为真龙（山洋指迷）' }, applicableTo: ['yin'] },
  },
  {
    id: 'SYZM_002',
    text: '龙有开帐，如贵人出行，必有旌旗仪仗；龙有束气，如蜂腰鹤膝，方见精神。',
    source, chapter: '卷一·龙法总论', sourceUrl: baseUrl,
    sourceVerification: 'verified_original',
    keywords: ['开帐', '束气', '蜂腰鹤膝'],
    school: '形势派·龙法',
  },
  {
    id: 'SYZM_003',
    text: '凡看龙须辨真假，真龙起伏多，假龙直硬过。真龙开帐穿心，假龙偏斜不正。',
    source, chapter: '卷一·龙法总论', sourceUrl: baseUrl,
    sourceVerification: 'verified_original',
    keywords: ['真假龙', '开帐穿心', '偏斜'],
    school: '形势派·龙法',
  },
  // ── 论龙脉行止 ──
  {
    id: 'SYZM_004',
    text: '龙脉之行，以蜿蜒曲折为贵，直来直去则为死龙。行龙必有跌断过峡，方见龙脉活泼之机。',
    source, chapter: '卷二·龙脉行止', sourceUrl: baseUrl,
    sourceVerification: 'verified_original',
    keywords: ['蜿蜒曲折', '死龙', '跌断过峡'],
    school: '形势派·龙法',
    rule: {
      dimension: 'dragon',
      condition: { type: 'feature_match', features: ['dragon_straight_no_turn'] },
      effect: { scoreDelta: -7, confidence: 0.85, aspect: '直来直去死龙', recommendation: '龙脉之行以蜿蜒曲折为贵，直来直去则为死龙不结穴' },
      applicableTo: ['yin'],
    },
  },
  {
    id: 'SYZM_005',
    text: '龙脉之行止，看其开面与否。开面则情意向内，不开面则背我而去，非真结作。',
    source, chapter: '卷二·龙脉行止', sourceUrl: baseUrl,
    sourceVerification: 'verified_original',
    keywords: ['开面', '结作', '情意'],
    school: '形势派·龙法',
  },
  {
    id: 'SYZM_006',
    text: '行龙如百足之虫，节节活动，方为生气勃勃。若一段直硬无起伏，则为死龙枯脉。',
    source, chapter: '卷二·龙脉行止', sourceUrl: baseUrl,
    sourceVerification: 'verified_original',
    keywords: ['百足之虫', '生气', '枯脉'],
    school: '形势派·龙法',
  },
  // ── 论开帐 ──
  {
    id: 'SYZM_007',
    text: '开帐者，龙脉展开帐幕也。大龙必有大帐，如王者出巡，旌旗蔽日，侍从如云。',
    source, chapter: '卷三·论开帐', sourceUrl: baseUrl,
    sourceVerification: 'verified_original',
    keywords: ['开帐', '大龙', '帐幕'],
    school: '形势派·龙法',
  },
  {
    id: 'SYZM_008',
    text: '帐要开阔，帐角要弯抱向内，方为有情。若帐角反背向外，虽有开帐亦为无情之龙。',
    source, chapter: '卷三·论开帐', sourceUrl: baseUrl,
    sourceVerification: 'verified_original',
    keywords: ['帐角', '弯抱', '有情无情'],
    school: '形势派·龙法',
  },
  {
    id: 'SYZM_009',
    text: '穿心者，龙脉从帐中穿出，如贵人从中门而出，两边侍从排列整齐，此为最贵之格。',
    source, chapter: '卷三·论开帐', sourceUrl: baseUrl,
    sourceVerification: 'verified_original',
    keywords: ['穿心', '贵人', '最贵之格'],
    school: '形势派·龙法',
  },
  // ── 论过峡 ──
  {
    id: 'SYZM_010',
    text: '过峡者，龙脉跌断处也。如人之腰，蜂之腰，细而有力，束气凝神，方为真峡。',
    source, chapter: '卷四·论过峡', sourceUrl: baseUrl,
    sourceVerification: 'verified_original',
    keywords: ['过峡', '跌断', '蜂腰', '束气'],
    school: '形势派·龙法',
    rule: {
      dimension: 'dragon',
      condition: { type: 'feature_match', features: ['guoxia_tight'] },
      effect: { scoreDelta: 6, confidence: 0.85, aspect: '过峡束气凝神', recommendation: '过峡如蜂之腰细而有力，束气凝神方为真峡' },
      applicableTo: ['yin'],
    },
  },
  {
    id: 'SYZM_011',
    text: '峡宜短不宜长，宜细不宜粗，宜有护砂夹送，不宜孤露受风吹。',
    source, chapter: '卷四·论过峡', sourceUrl: baseUrl,
    sourceVerification: 'verified_original',
    keywords: ['峡短细', '护砂夹送', '孤露'],
    school: '形势派·龙法',
  },
  {
    id: 'SYZM_012',
    text: '过峡有迎有送，前有迎山，后有送山，两旁有护砂，如贵人过关，前后护卫周全。',
    source, chapter: '卷四·论过峡', sourceUrl: baseUrl,
    sourceVerification: 'verified_original',
    keywords: ['迎送', '护砂', '贵人过关'],
    school: '形势派·龙法',
  },
  // ── 论入首 ──
  {
    id: 'SYZM_013',
    text: '入首者，龙脉将结穴时最后一段也。入首宜细嫩活泼，如蜂之入巢，如蛇之入洞。',
    source, chapter: '卷五·论入首', sourceUrl: baseUrl,
    sourceVerification: 'verified_original',
    keywords: ['入首', '细嫩', '蜂入巢'],
    school: '形势派·龙法',
    // B1490：入首细嫩如蜂入巢——蜂腰过峡 derived token 正向
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['wasp_waist_pass'] }, effect: { scoreDelta: 3, confidence: 0.7, aspect: '入首细嫩', recommendation: '入首者龙脉将结穴时最后一段也：宜细嫩活泼，如蜂之入巢（山洋指迷）' }, applicableTo: ['yin'] },
  },
  {
    id: 'SYZM_014',
    text: '入首有五种格局：直入、横入、回入、潜入、闪入。直入者正结，横入者侧结，回入者逆结。',
    source, chapter: '卷五·论入首', sourceUrl: baseUrl,
    sourceVerification: 'verified_original',
    keywords: ['入首五局', '直入横入', '正结侧结'],
    school: '形势派·龙法',
  },
  {
    id: 'SYZM_015',
    text: '看入首须看星辰，入首星辰秀丽则穴必佳，入首粗顽则穴必劣。',
    source, chapter: '卷五·论入首', sourceUrl: baseUrl,
    sourceVerification: 'verified_original',
    keywords: ['入首星辰', '秀丽', '粗顽'],
    school: '形势派·龙法',
  },
  // ── 论穴法 ──
  {
    id: 'SYZM_016',
    text: '穴者，龙脉止聚之处也。如人之脐，气之汇聚点。穴场宜平坦圆净，忌歪斜破碎。',
    source, chapter: '卷六·论穴法', sourceUrl: baseUrl,
    sourceVerification: 'verified_original',
    keywords: ['穴场', '止聚', '平坦圆净'],
    school: '形势派·穴法',
    // B1511：穴者龙脉止聚穴场平坦圆净——平地平坦 produced token 正向
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['flat_terrain'] }, effect: { scoreDelta: 2, confidence: 0.7, aspect: '穴场平坦', recommendation: '穴者龙脉止聚之处，气之汇聚点；穴场宜平坦圆净，忌歪斜破碎（山洋指迷）' }, applicableTo: ['yin'] },
  },
  {
    id: 'SYZM_017',
    text: '正穴必有微茫之水界气，隐隐隆隆，似有似无，如草蛇灰线，非眼力精者不能辨。',
    source, chapter: '卷六·论穴法', sourceUrl: baseUrl,
    sourceVerification: 'verified_original',
    keywords: ['正穴', '微茫之水', '草蛇灰线'],
    school: '形势派·穴法',
    // B1455 覆盖深化：微茫之水界气——水抱 token（water_extended/hydrology 实产）为界水聚气之验
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_embrace'] }, effect: { scoreDelta: 3, confidence: 0.7, aspect: '微茫界水', recommendation: '正穴必有微茫之水界气，隐隐隆隆似有似无；水抱则气聚，界水则止（山洋指迷·论穴法）' }, applicableTo: ['yin'] },
  },
  {
    id: 'SYZM_018',
    text: '穴有正穴、偏穴、怪穴之分。正穴五维均衡，偏穴龙强而他维不足，怪穴形异而气真。',
    source, chapter: '卷六·论穴法', sourceUrl: baseUrl,
    sourceVerification: 'paraphrased',
    keywords: ['正穴', '偏穴', '怪穴', '五维'],
    school: '形势派·穴法',
  },
  // ── 论砂法 ──
  {
    id: 'SYZM_019',
    text: '砂者，穴之侍卫也。青龙宜蜿蜒，白虎宜驯頫，朱雀宜翔舞，玄武宜垂头。',
    source, chapter: '卷七·论砂法', sourceUrl: baseUrl,
    sourceVerification: 'verified_original',
    keywords: ['砂', '青龙白虎', '朱雀玄武'],
    school: '形势派·砂法',
  },
  {
    id: 'SYZM_020',
    text: '案山如几案，宜端正圆净，不高不低，如宾主对坐，情意相亲。',
    source, chapter: '卷七·论砂法', sourceUrl: baseUrl,
    sourceVerification: 'verified_original',
    keywords: ['案山', '端正圆净', '宾主对坐'],
    school: '形势派·砂法',
  },
  // ── 论水法 ──
  {
    id: 'SYZM_021',
    text: '水者，气之界也。气乘风则散，界水则止。水来则气聚，水去则气散。',
    source, chapter: '卷八·论水法', sourceUrl: baseUrl,
    sourceVerification: 'verified_original',
    keywords: ['水', '界气', '气聚气散'],
    school: '形势派·水法',
    // B1490：界水则止——界水龙止 derived token 正向（水者气之界）
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['crossing_water_stops_dragon'] }, effect: { scoreDelta: 3, confidence: 0.7, aspect: '界水则止', recommendation: '气乘风则散，界水则止：水来则气聚，水去则气散（山洋指迷）' }, applicableTo: ['yin'] },
  },
  {
    id: 'SYZM_022',
    text: '来水宜屈曲有情，去水宜悠扬回顾。直来直去，谓之无情水，主财来财去。',
    source, chapter: '卷八·论水法', sourceUrl: baseUrl,
    sourceVerification: 'verified_original',
    keywords: ['来水屈曲', '去水悠扬', '无情水'],
    school: '形势派·水法',
  },
  // ── 论龙脉贵贱 ──
  {
    id: 'SYZM_023',
    text: '龙之贵贱，以祖山论之。祖山高大秀丽，出身正者，其龙必贵。祖山低矮粗顽，其龙必贱。',
    source, chapter: '卷九·论龙脉贵贱', sourceUrl: baseUrl,
    sourceVerification: 'verified_original',
    keywords: ['祖山', '贵贱', '高大秀丽'],
    school: '形势派·龙法',
  },
  {
    id: 'SYZM_024',
    text: '龙脉剥换，由粗入细，由老变嫩，如蝉脱壳，如蚕退丝，方见龙脉变化之妙。',
    source, chapter: '卷九·论龙脉贵贱', sourceUrl: baseUrl,
    sourceVerification: 'verified_original',
    keywords: ['剥换', '由粗入细', '蝉脱壳'],
    school: '形势派·龙法',
  },
  {
    id: 'SYZM_025',
    text: '山洋之法，山以龙为主，洋以水为先。山龙看起伏，平洋看水绕。水绕处即为龙脊，水聚处即为龙止。',
    source, chapter: '卷十·山洋法', sourceUrl: baseUrl,
    sourceVerification: 'verified_original',
    keywords: ['山洋', '山龙水洋', '水绕龙脊'],
    school: '形势派·龙法',
  },
];
