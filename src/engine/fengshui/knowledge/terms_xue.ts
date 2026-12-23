/**
 * 穴法术语（K.2 terms_xue）
 * 出处以《葬书》《雪心赋》《人子须知》义理为准，逐条标注核实等级。
 */
import type { FengshuiTerm } from './types';

export const XUE_TERMS: FengshuiTerm[] = [
  {
    id: 'xue_taijiyun', name: '太极晕', aliases: ['穴晕', '晕轮'],
    category: 'xue',
    definition: '真穴处土色隐隐隆起如日月之晕、圆晕微茫的痕迹，为生气融结之外征。',
    judgement: '晕圆净微茫、隐约可辨者穴真气聚；开挖见晕心五色土者尤验；无晕之穴多为花假。',
    source: '雪心赋·卷二', sourceVerification: 'paraphrased',
    relatedTermIds: ['xue_wokan', 'water_xiaxu', 'sand_chanyi'], detectable: false,
  },
  {
    id: 'xue_wangqi', name: '望气', aliases: ['望气寻龙'],
    category: 'xue',
    definition: '古法于凌晨远望山川之上气色以寻真龙的方法，气盛处紫气如盖。',
    judgement: '气色光润、紫气盘旋处为龙气旺盛之地；气色枯槁灰暗者地气已衰。属传统经验法，无法自动检测。',
    source: '疑龙经（义理归纳）', sourceVerification: 'inferred',
    relatedTermIds: ['xue_taijiyun', 'dragon_taizu'], detectable: false,
  },
  {
    id: 'xue_xuexing', name: '穴星', aliases: ['穴山', '主星'],
    category: 'xue',
    definition: '结穴之山本体，按形分金（圆）、木（直）、水（曲）、火（尖）、土（方）五星。',
    judgement: '穴星开面端正、脉络分明者结穴；金星宜窝、木星宜节、土星宜角，火星炎燥多不结穴。',
    source: '撼龙经·九星篇（义理归纳）', sourceVerification: 'paraphrased',
    relatedTermIds: ['xue_wokan', 'dragon_fumu', 'sand_chaer'], detectable: true,
  },
  {
    id: 'xue_wokan', name: '窝钳乳突', aliases: ['四象穴形', '穴之四格'],
    category: 'xue',
    definition: '穴形四大类：窝（开口如窝）、钳（两臂如钳）、乳（垂乳下坠）、突（平中起突）。',
    judgement: '窝穴宜弦棱明白、窝中微突；钳穴宜两臂环抱；乳穴宜两旁有夹；突穴宜四畔拱卫。形真则穴真，形破则穴伤。',
    source: '葬书·内篇（义理归纳）', sourceVerification: 'paraphrased',
    relatedTermIds: ['xue_xuexing', 'xue_taijiyun'], detectable: true,
  },
  {
    id: 'xue_huashengnao', name: '化生脑', aliases: ['化阴化阳', '化生', '小脑'],
    category: 'xue',
    definition: '山头起顶落脉处的阴阳变化机制（《山阳指迷》）：山顶前之微突连于山顶者是也。山之起顶乃是阴体，欲落脉必先作隐隐分开之势，将硬气荡开两边，隐分之叉下有一呼之微，此阴化阳而为阳；从此化阳之前生起小脑，是为化生脑，此阳化而为阴。阴阳变化、呼吸浮沉之机朕兆于此，脉从此动而气从此生。',
    judgement: '顶前有此脑推出而穴中不见其顶者可成地；有此脑而必从化阳之前生出，若不从化阳之前生出则阴煞未化亦不成地；无此脑而穴中直见其顶者固不成地。横龙贴脊结穴者亦须有化生脑为毬簷。',
    source: '山阳指迷·化生脑（义理归纳）', sourceVerification: 'paraphrased',
    relatedTermIds: ['xue_xuexing', 'xue_taijiyun', 'xue_wokan'], detectable: false,
  },
];
