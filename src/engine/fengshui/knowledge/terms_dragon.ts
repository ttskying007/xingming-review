/**
 * 龙法术语（K.2 terms_dragon）
 * 出处以《撼龙经》《疑龙经》《葬书》义理为准，逐条标注核实等级。
 */
import type { FengshuiTerm } from './types';

export const DRAGON_TERMS: FengshuiTerm[] = [
  {
    id: 'dragon_taizu', name: '太祖山', aliases: ['祖山', '太祖'],
    category: 'dragon',
    definition: '一方山脉的发源高峰，群山之祖，多为一域最高、耸拔云霄之山。',
    judgement: '太祖山高大端严、耸立云表者，龙气雄厚，所出之龙贵；祖山低矮破碎者龙力薄弱。',
    source: '撼龙经·统论', sourceVerification: 'paraphrased',
    relatedTermIds: ['dragon_shaozu', 'dragon_fumu'], detectable: true,
  },
  {
    id: 'dragon_shaozu', name: '少祖山', aliases: ['应星'],
    category: 'dragon',
    definition: '龙脉自太祖山发出后，中途再起的高大星峰，距穴场较近的一节祖山。',
    judgement: '少祖山秀丽光彩、形如尖圆方者吉；臃肿破碎、崩石带煞者凶。',
    source: '疑龙经·上卷', sourceVerification: 'paraphrased',
    relatedTermIds: ['dragon_taizu', 'dragon_fumu'], detectable: true,
  },
  {
    id: 'dragon_fumu', name: '父母山', aliases: ['主山', '玄武顶'],
    category: 'dragon',
    definition: '穴后最近的一节山峰，穴星所自出之山，如父母之于子息。',
    judgement: '父母山端正丰满、开面有情者，穴场得气；倾斜背反者穴不真。',
    source: '疑龙经·中卷', sourceVerification: 'paraphrased',
    relatedTermIds: ['dragon_shaozu', 'xue_xuexing', 'dragon_taixi'], detectable: true,
  },
  {
    id: 'dragon_taixi', name: '胎息孕育', aliases: ['胎息'],
    category: 'dragon',
    definition: '父母山下龙脉束咽再起穴星的过程：落脉为胎、束气为息、再起星面为孕、成穴为育。',
    judgement: '胎息分明、束咽细嫩者生气融结；粗顽直硬无胎息者为死龙。',
    source: '葬书·内篇（义理归纳）', sourceVerification: 'inferred',
    relatedTermIds: ['dragon_fumu', 'dragon_shuqi', 'xue_xuexing'], detectable: false,
  },
  {
    id: 'dragon_bohuan', name: '剥换', aliases: ['脱卸', '剥龙换骨'],
    category: 'dragon',
    definition: '龙脉行进中由粗老渐变细嫩、由高山渐降平冈的蜕变过程，如蝉蜕壳。',
    judgement: '剥换愈多愈吉，老龙剥出嫩枝方能结穴；不经剥换的粗顽之龙不结地。',
    source: '撼龙经·剥换篇', sourceVerification: 'paraphrased',
    relatedTermIds: ['dragon_guoxia', 'dragon_kaizhang'], detectable: true,
  },
  {
    id: 'dragon_kaizhang', name: '开帐', aliases: ['帐幕', '开帐穿心'],
    category: 'dragon',
    definition: '龙脉两侧横向展开支脉如帐幕张开，正脉从帐中穿出，谓之开帐穿心。',
    judgement: '开帐穿心为贵龙之证，帐幕重重者力量愈大；无帐之龙孤单力薄。',
    source: '撼龙经·帐幕篇', sourceVerification: 'paraphrased',
    relatedTermIds: ['dragon_bohuan', 'dragon_zhijiao'], detectable: true,
  },
  {
    id: 'dragon_guoxia', name: '过峡', aliases: ['峡', '龙峡'],
    category: 'dragon',
    definition: '龙脉两山之间跌断再起的低细处，是审辨龙之真伪贵贱的关键节点。',
    judgement: '峡宜细嫩紧束、两旁有护送扛夹者真；峡长风吹水劫、无护者龙气受伤。',
    source: '疑龙经·下卷', sourceVerification: 'paraphrased',
    relatedTermIds: ['dragon_shuqi', 'dragon_bohuan'], detectable: true,
  },
  {
    id: 'dragon_shuqi', name: '束咽', aliases: ['束气', '蜂腰鹤膝'],
    category: 'dragon',
    definition: '龙脉入首前收束细窄如咽喉的部位，形如蜂腰鹤膝，聚敛生气。',
    judgement: '束咽细嫩有力则气聚穴真；粗肿松散则气不收束，穴场无力。',
    source: '葬书·内篇（义理归纳）', sourceVerification: 'inferred',
    relatedTermIds: ['dragon_guoxia', 'dragon_rushou'], detectable: true,
  },
  {
    id: 'dragon_rushou', name: '入首五式', aliases: ['入首', '龙之入首'],
    category: 'dragon',
    definition: '龙脉临穴最后一节的入穴方式，分直龙（撞背入首）、横龙（侧入）、回龙（翻身顾祖）、飞龙（腾起高结）、潜龙（落平坦结）五式。',
    judgement: '直龙气壮发福速；横龙须鬼乐撑托；回龙情深主眷顾；飞龙贵而穴高须藏风；潜龙脉隐须水证。入首节最重，管初年祸福。',
    source: '疑龙经·入式歌（义理归纳）', sourceVerification: 'paraphrased',
    relatedTermIds: ['dragon_jiushi', 'dragon_shuqi', 'sand_leshan', 'sand_guixing'], detectable: true,
  },
  {
    id: 'dragon_jiushi', name: '龙之九势', aliases: ['九龙', '九势'],
    category: 'dragon',
    definition: '按龙脉行度形态分回龙、出洋、降龙、生龙、飞龙、卧龙、隐龙、腾龙、领群九种气势类型。',
    judgement: '生龙起伏活动、飞龙腾跃高昂者力大贵速；卧龙稳重发迟；隐龙脉细须细审；势逆散漫者不结。',
    source: '撼龙经（义理归纳）', sourceVerification: 'inferred',
    relatedTermIds: ['dragon_rushou', 'dragon_bohuan'], detectable: true,
  },
  {
    id: 'dragon_zhijiao', name: '枝脚桡棹', aliases: ['枝脚', '桡棹'],
    category: 'dragon',
    definition: '龙身两侧横出的短支脉，如船之桡棹，护卫正龙、平衡龙身。理论条目：需支脉级山脊识别，当前引擎未实现自动检测。',
    judgement: '枝脚均匀对称、向前有情者龙贵；枝脚反逆尖射、边有边无者龙贱。',
    source: '疑龙经·上卷', sourceVerification: 'paraphrased',
    relatedTermIds: ['dragon_kaizhang', 'sand_hucong'], detectable: false,
  },
];
