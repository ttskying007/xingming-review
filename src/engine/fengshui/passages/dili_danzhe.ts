/**
 * 《地理啖蔗录》— 袁守定（清）
 *
 * 形势派经典，广录博辑历代堪舆精华，以阴阳五行、龙脉穴法为核心。
 * 书名"啖蔗"比喻研习风水初艰后甘。
 */
import { FengshuiPassage } from './types';

const source = '地理啖蔗录';

export const diliDanzhePassages: FengshuiPassage[] = [
  // ── 论龙 ──
  {
    id: 'DDZ_001',
    text: '龙脉之源，必出于大山。大山为祖，分支派脉，如树之有干，干之有枝。',
    source,
    chapter: '论龙',
    sourceVerification: 'verified_original',
    keywords: ['龙脉', '祖山', '干枝'],
    school: 'luantou',
  },
  {
    id: 'DDZ_002',
    text: '龙之贵贱，以祖山定之。祖山尊贵，则龙贵；祖山卑小，则龙贱。',
    source,
    chapter: '论龙',
    sourceVerification: 'verified_original',
    keywords: ['龙贵贱', '祖山', '尊贵'],
    school: 'luantou',
  },
  {
    id: 'DDZ_003',
    text: '行龙必有博换。博换者，脱胎换骨也。由粗变精，由大变小，方为行度之妙。',
    source,
    chapter: '论龙',
    sourceVerification: 'verified_original',
    keywords: ['博换', '脱胎换骨', '粗变精'],
    school: 'luantou',
  },
  {
    id: 'DDZ_004',
    text: '过峡乃龙之关隘也。峡中细嫩，两旁有迎送之砂，此真龙之证也。',
    source,
    chapter: '论龙',
    sourceVerification: 'verified_original',
    keywords: ['过峡', '关隘', '迎送'],
    school: 'luantou',
    // B1498：过峡两旁有迎送之砂——过峡紧固 derived token 正向
    rule: { dimension: 'dragon', condition: { type: 'feature_match', features: ['guoxia_tight'] }, effect: { scoreDelta: 3, confidence: 0.7, aspect: '迎送护峡', recommendation: '过峡乃龙之关隘也：峡中细嫩两旁有迎送之砂此真龙之证也（地理啖蔗录）' }, applicableTo: ['yin'] },
  },
  // ── 论穴 ──
  {
    id: 'DDZ_005',
    text: '穴者，龙之止也，气之聚也。龙不止则无穴，气不聚则非真穴。',
    source,
    chapter: '论穴',
    sourceVerification: 'verified_original',
    keywords: ['穴', '龙止', '气聚'],
    school: 'luantou',
    rule: {
      dimension: 'xue',
      condition: { type: 'feature_match', features: ['qi_dispersed'] },
      effect: { scoreDelta: -8, confidence: 0.85, aspect: '龙不止气不聚', recommendation: '龙不止则无穴，气不聚则非真穴，穴须龙止气聚方为真' },
      applicableTo: ['yin'],
    },
  },
  {
    id: 'DDZ_006',
    text: '真穴必有太极晕。太极晕者，穴中之微茫界水，圆晕如太极图也。',
    source,
    chapter: '论穴',
    sourceVerification: 'verified_original',
    keywords: ['太极晕', '微茫界水', '圆晕'],
    school: 'luantou',
  },
  {
    id: 'DDZ_007',
    text: '穴之吉凶，以龙脉定之。龙真穴正，虽砂水稍逊，亦不失为吉地。',
    source,
    chapter: '论穴',
    sourceVerification: 'verified_original',
    keywords: ['穴吉凶', '龙真穴正'],
    school: 'luantou',
  },
  {
    id: 'DDZ_008',
    text: '点穴之法，先辨阴阳。阴来阳受，阳来阴受。阴阳交媾，方为真穴。',
    source,
    chapter: '论穴',
    sourceVerification: 'verified_original',
    keywords: ['阴阳', '交媾', '真穴'],
    school: 'luantou',
  },
  // ── 论砂 ──
  {
    id: 'DDZ_009',
    text: '砂者，穴之侍从也。有情向穴则为吉砂，反背无情则为凶砂。',
    source,
    chapter: '论砂',
    sourceVerification: 'verified_original',
    keywords: ['砂', '有情', '反背'],
    school: 'luantou',
    rule: {
      dimension: 'sand',
      condition: { type: 'feature_match', features: ['sand_facing_away'] },
      effect: { scoreDelta: -6, confidence: 0.8, aspect: '砂反背无情', recommendation: '砂为穴之侍从，有情向穴则吉，反背无情则凶' },
      applicableTo: ['yin'],
    },
  },
  {
    id: 'DDZ_010',
    text: '砂之贵贱，以形体辨之。端正秀丽者贵，歪斜破碎者贱。',
    source,
    chapter: '论砂',
    sourceVerification: 'verified_original',
    keywords: ['砂贵贱', '形体', '秀丽'],
    school: 'luantou',
  },
  {
    id: 'DDZ_011',
    text: '水口砂为一方之门户。关锁严密者地大，关锁稀疏者地小。',
    source,
    chapter: '论砂',
    sourceVerification: 'verified_original',
    keywords: ['水口砂', '门户', '关锁'],
    school: 'luantou',
    // B1498：水口砂关锁严密者地大——水口锁闭 produced token 正向
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_gate_locked'] }, effect: { scoreDelta: 3, confidence: 0.7, aspect: '水口关锁', recommendation: '水口砂为一方之门户：关锁严密者地大关锁稀疏者地小（地理啖蔗录）' }, applicableTo: ['yin'] },
  },
  // ── 论水 ──
  {
    id: 'DDZ_012',
    text: '水法之要，在于来去有情。来欲其弯环，去欲其回顾。直来直去，凶莫大焉。',
    source,
    chapter: '论水',
    sourceVerification: 'verified_original',
    keywords: ['水法', '弯环', '回顾'],
    school: 'luantou',
    // B1461 覆盖深化：来欲其弯环——弯环来水 token（water_extended 实产，首次接通）为来去有情之验
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_curved_incoming'] }, effect: { scoreDelta: 3, confidence: 0.7, aspect: '来水弯环', recommendation: '水法之要在来去有情，来欲其弯环去欲其回顾；弯环则气聚（地理啖蔗录·论水）' }, applicableTo: ['yin'] },
  },
  {
    id: 'DDZ_013',
    text: '水之大忌，曰冲、射、斜、飞、反、弓、割、漏。犯此八忌者皆凶。',
    source,
    chapter: '论水',
    sourceVerification: 'verified_original',
    keywords: ['水忌', '冲射斜飞', '八忌'],
    school: 'luantou',
  },
  {
    id: 'DDZ_014',
    text: '明堂水聚为吉。水聚则气蓄，气蓄则富贵可期。',
    source,
    chapter: '论水',
    sourceVerification: 'verified_original',
    keywords: ['明堂', '水聚', '气蓄'],
    school: 'luantou',
    // B1461 覆盖深化：明堂水聚为吉——水聚 token（water_extended/hydrology 实产，首次接通）为气蓄之验
    rule: { dimension: 'water', condition: { type: 'feature_match', features: ['water_gathering'] }, effect: { scoreDelta: 3, confidence: 0.7, aspect: '明堂水聚', recommendation: '明堂水聚为吉，水聚则气蓄，气蓄则富贵可期（地理啖蔗录·论水）' }, applicableTo: ['yin'] },
  },
  // ── 论明堂 ──
  {
    id: 'DDZ_015',
    text: '明堂有小明堂、中明堂、大明堂之分。小明堂在穴前，中明堂在龙虎内，大明堂在案山外。',
    source,
    chapter: '论明堂',
    sourceVerification: 'verified_original',
    keywords: ['明堂', '小明堂', '中明堂', '大明堂'],
    school: 'luantou',
  },
  {
    id: 'DDZ_016',
    text: '明堂宜平正圆净，不宜倾斜破碎。倾斜则气不聚，破碎则煞气侵。',
    source,
    chapter: '论明堂',
    sourceVerification: 'verified_original',
    keywords: ['明堂', '平正圆净', '倾斜破碎'],
    school: 'luantou',
    // B1498：明堂宜平正圆净——明堂 present produced token 正向（倾斜破碎为反例）
    rule: { dimension: 'xue', condition: { type: 'feature_match', features: ['mingtang_present'] }, effect: { scoreDelta: 2, confidence: 0.7, aspect: '堂平正圆净', recommendation: '明堂宜平正圆净不宜倾斜破碎：倾斜则气不聚破碎则煞气侵（地理啖蔗录）' }, applicableTo: ['yin'] },
  },
  // ── 论葬法 ──
  {
    id: 'DDZ_017',
    text: '葬法之要，乘生气也。浅深得宜，高低合法，方能乘得生气。',
    source,
    chapter: '论葬法',
    sourceVerification: 'verified_original',
    keywords: ['葬法', '乘生气', '浅深'],
    school: 'luantou',
  },
  // ── 总论 ──
  {
    id: 'DDZ_018',
    text: '啖蔗之喻，谓学地理者初觉艰难，及其深入，则渐入佳境，如食甘蔗，初硬后甜。',
    source,
    chapter: '总论',
    sourceVerification: 'paraphrased',
    keywords: ['啖蔗', '初艰后甘', '学地理'],
    school: 'luantou',
  },
  {
    id: 'DDZ_019',
    text: '地理家以龙穴砂水为四大纲领，而向法居其中。五者兼备，方成全格。',
    source,
    chapter: '总论',
    sourceVerification: 'paraphrased',
    keywords: ['四大纲领', '龙穴砂水', '五者兼备'],
    school: 'luantou',
  },
  {
    id: 'DDZ_020',
    text: '寻龙之法，先观其祖山，次察其行度，再审其过峡，终验其入首结穴。',
    source,
    chapter: '总论',
    sourceVerification: 'verified_original',
    keywords: ['寻龙', '祖山', '行度', '过峡', '入首'],
    school: 'luantou',
  },
];
