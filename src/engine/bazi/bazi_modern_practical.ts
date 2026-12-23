/**
 * 现代八字实务著作条文库 — 两书提炼
 *
 * 1.《八字用神流年点断真诀》（吴俊民系统，台湾现代著作，275命例）：
 *    用神取用总纲、流年点断诀（水火对峙/金木交战/疾病类属）、换柱法则。
 * 2.《八字务实研究》（梁湘润，台湾现代著作）：
 *    从格/专旺/化气格成格破格条件、强弱辨别与实证方法论。
 *
 * 来源：两书 OCR（补充资料_提取），繁体扫描本讹字较多，条文为
 * 校读后的核心口诀与方法论提炼（非古籍逐字原文），一律标 unverified；
 * 其中书内转引的古诀（如天元变化书）在 text 中注明转引出处。
 */
import type { BaziSourcePassage } from './bazi_source_passages';

// ═══ 八字用神流年点断真诀（8条核心） ═══
export const DIANDUAN_PASSAGES: BaziSourcePassage[] = [
  {
    id: 'DDZJ_001',
    text: '大凡看命，切须于年月日时上审见用神，用神气象特达，极妙！用神不得势，福禄薄少！（书中转引《天元变化书》）',
    source: '《八字用神流年点断真诀》',
    category: 'pattern',
    sourceVerification: 'unverified',
    keywords: ['用神', '取用', '福禄'],
  },
  {
    id: 'DDZJ_002',
    text: '全凭喜忌推休咎，一藉用神断吉凶。流年点断皆按八字喜忌用神法作断。',
    source: '《八字用神流年点断真诀》',
    category: 'dayun',
    sourceVerification: 'unverified',
    keywords: ['喜忌', '用神', '流年', '点断'],
  },
  {
    id: 'DDZJ_003',
    text: '诀曰：水火对峙，定有急变之厄；金木交战，将见毁伤之灾。',
    source: '《八字用神流年点断真诀》',
    category: 'jibing',
    sourceVerification: 'unverified',
    keywords: ['水火对峙', '金木交战', '急变', '毁伤'],
  },
  {
    id: 'DDZJ_004',
    text: '经云：金若遇火炎之地，血疾无疑。',
    source: '《八字用神流年点断真诀》',
    category: 'jibing',
    sourceVerification: 'unverified',
    keywords: ['火炎', '血疾', '疾病'],
  },
  {
    id: 'DDZJ_005',
    text: '诀曰：四柱火衰而岁运成金水者，难卜寿年之永。',
    source: '《八字用神流年点断真诀》',
    category: 'jibing',
    sourceVerification: 'unverified',
    keywords: ['火衰', '金水', '寿年'],
  },
  {
    id: 'DDZJ_006',
    text: '岁运天地冲，用神被冲则祸患必重；岁运并临于交脱之时，尤宜精细注意。',
    source: '《八字用神流年点断真诀》',
    category: 'dayun',
    sourceVerification: 'unverified',
    keywords: ['岁运', '天地冲', '用神被冲', '交脱'],
  },
  {
    id: 'DDZJ_007',
    text: '冬至不可换年柱，夜子必须换日柱。此为排盘定则：年柱以立春为界而非冬至，夜子时（23时后）日柱进一日。',
    source: '《八字用神流年点断真诀》',
    category: 'pattern',
    sourceVerification: 'unverified',
    keywords: ['冬至', '换年柱', '夜子', '换日柱', '排盘'],
  },
  {
    id: 'DDZJ_008',
    text: '天干地支之战：天克地冲之年，水火两伤、心肾不交，多主心血管与目疾之患；行业与八字类属相关者，其应尤速。',
    source: '《八字用神流年点断真诀》',
    category: 'jibing',
    sourceVerification: 'unverified',
    keywords: ['天克地冲', '心肾不交', '疾病类属'],
  },
];

// ═══ 八字务实研究（梁湘润，9条方法论） ═══
export const WUSHI_PASSAGES: BaziSourcePassage[] = [
  {
    id: 'LWSY_001',
    text: '学八字之法无他，以实例为师，多看实例；而理论上一定要按定格局、取用神、明十神、知五行、究神煞、探数术等步骤循序渐进。',
    source: '《八字务实研究》（梁湘润）',
    category: 'pattern',
    sourceVerification: 'unverified',
    keywords: ['实例为师', '定格局', '取用神', '方法论'],
  },
  {
    id: 'LWSY_002',
    text: '八字最困难的地方就是辨强弱与正偏格之辨别。以数据来决定强弱（律数法）仍有极大缺憾，须以实例验证为准。',
    source: '《八字务实研究》（梁湘润）',
    category: 'pattern',
    sourceVerification: 'unverified',
    keywords: ['辨强弱', '正偏格', '律数'],
  },
  {
    id: 'LWSY_003',
    text: '专旺格条件：日主当令，四柱印比多，官伤无力，地支有方局或会局。即曲直、炎上、稼穑、从革、润下五格。',
    source: '《八字务实研究》（梁湘润）',
    category: 'pattern',
    sourceVerification: 'unverified',
    keywords: ['专旺格', '曲直', '炎上', '稼穑', '从革', '润下'],
  },
  {
    id: 'LWSY_004',
    text: '从格之辨：天干透印而无根虚浮，仍可成从格；透印被克合者亦可从。唯从官煞格不可透印，盖官印相生也。',
    source: '《八字务实研究》（梁湘润）',
    category: 'pattern',
    sourceVerification: 'unverified',
    keywords: ['从格', '透印虚浮', '从官煞', '官印相生'],
  },
  {
    id: 'LWSY_005',
    text: '从财格透比劫而虚浮者仍从；从儿格可以见比劫。日主之根遭冲破（如根于子而午子冲之）则根破可从。',
    source: '《八字务实研究》（梁湘润）',
    category: 'pattern',
    sourceVerification: 'unverified',
    keywords: ['从财格', '从儿格', '比劫虚浮', '根破'],
  },
  {
    id: 'LWSY_006',
    text: '从格种类：从弱格有从财、从儿、从官煞、从势格；从强有从印格（母旺子虚）、从旺格；另有化气格、两神成象（相生相克两种）、子吾同心、母吾同心诸格。',
    source: '《八字务实研究》（梁湘润）',
    category: 'pattern',
    sourceVerification: 'unverified',
    keywords: ['从弱', '从强', '化气格', '两神成象', '母吾同心'],
  },
  {
    id: 'LWSY_007',
    text: '化气格破格之辨：化气见破格之字，若其字被克合且无根，格仍可成（如透庚破格，被丙克且无根，化木成格）；破格之字有根得地则以正格论。',
    source: '《八字务实研究》（梁湘润）',
    category: 'pattern',
    sourceVerification: 'unverified',
    keywords: ['化气格', '破格', '克合无根'],
  },
  {
    id: 'LWSY_008',
    text: '取用神在乎真神得用：真神得用，格局最高，富贵最大。如《穷通宝鉴》非仅调候，实教人取真神为用。',
    source: '《八字务实研究》（梁湘润）',
    category: 'pattern',
    sourceVerification: 'unverified',
    keywords: ['真神得用', '穷通宝鉴', '调候'],
  },
  {
    id: 'LWSY_009',
    text: '研究命例须有对照组：如疑双头劫早克父，则收集早克父之命例观其占比，另收集不早克父之命例为对照，以两组比例验证，否则易成偶中。',
    source: '《八字务实研究》（梁湘润）',
    category: 'liuqin',
    sourceVerification: 'unverified',
    keywords: ['对照组', '命例验证', '统计方法'],
  },
];

/** 两书现代实务条文合并 */
export const MODERN_PRACTICAL_PASSAGES: BaziSourcePassage[] = [
  ...DIANDUAN_PASSAGES,
  ...WUSHI_PASSAGES,
];
