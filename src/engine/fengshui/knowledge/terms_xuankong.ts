/**
 * 玄空术语（K.2 terms_xuankong）
 * 出处以《沈氏玄空学》《地理辨正》义理为准，逐条标注核实等级。
 */
import type { FengshuiTerm } from './types';

export const XUANKONG_TERMS: FengshuiTerm[] = [
  {
    id: 'xuankong_yunshanxiang', name: '运山向盘', aliases: ['三盘', '运盘', '山盘', '向盘'],
    category: 'xuankong',
    definition: '玄空排盘的三张星盘：当运星入中的运盘，坐山运星入中飞布的山盘（管人丁），朝向运星入中飞布的向盘（管财禄）。',
    judgement: '山星宜到坐后高实处（旺丁），向星宜到向首见水处（旺财）；山向颠倒则丁财两失。',
    source: '沈氏玄空学·卷二', sourceVerification: 'paraphrased',
    relatedTermIds: ['xuankong_xiagua_tigua', 'xuankong_qidageju'], detectable: true,
  },
  {
    id: 'xuankong_xiagua_tigua', name: '下卦替卦', aliases: ['下卦', '替卦', '起星'],
    category: 'xuankong',
    definition: '坐向在各山中央9度内用下卦正盘；偏离中线3度以上（兼向）则依替卦口诀换星入中，称起星。',
    judgement: '下卦格局纯清为正；兼向须用替，替星得吉则化险为夷，替星失令反添凶咎。',
    source: '沈氏玄空学·卷三', sourceVerification: 'paraphrased',
    relatedTermIds: ['xuankong_yunshanxiang', 'xuankong_chengmen'], detectable: true,
  },
  {
    id: 'xuankong_qidageju', name: '玄空七大格局', aliases: ['旺山旺向', '上山下水', '双星到向', '双星到坐', '全盘合十', '伏吟反吟', '三般卦'],
    category: 'xuankong',
    definition: '玄空盘面大格局：旺山旺向（丁财两旺）、上山下水（丁财两败）、双星到坐/到向、全盘合十（通气）、伏吟反吟（大凶）、三般卦（通三元之气）。',
    judgement: '旺山旺向遇山水相称者上吉；上山下水须坐空朝满方可用；合十主通泰；伏吟反吟主灾病；连珠/父母三般卦为奇局能通气化凶。',
    source: '沈氏玄空学·卷四', sourceVerification: 'paraphrased',
    relatedTermIds: ['xuankong_yunshanxiang', 'xuankong_lingzheng'], detectable: true,
  },
  {
    id: 'xuankong_liufa', name: '玄空六法', aliases: ['谈氏玄空', '二元八运'],
    category: 'xuankong',
    definition: '谈养吾所传玄空别派，以雌雄、金龙、挨星、城门、太岁、救贫六法为纲，用二元八运。',
    judgement: '以金龙动处立向、城门引气为要；与沈氏三元九运体系并行的另一玄空流派，判法不可混用。',
    source: '玄空本义（谈养吾）', sourceVerification: 'paraphrased',
    relatedTermIds: ['xuankong_chengmen', 'xuankong_qidageju'], detectable: false,
  },
  {
    id: 'xuankong_lingzheng', name: '正神零神', aliases: ['零正', '正神', '零神'],
    category: 'xuankong',
    definition: '当运之方为正神（宜见山实地），与正神对宫合十之方为零神（宜见水）。',
    judgement: '正神方见山主旺人丁，零神方见水主旺财，谓之"正神正位装、拨水入零堂"；零正颠倒则损丁破财。',
    source: '地理辨正·天玉经', sourceVerification: 'paraphrased',
    relatedTermIds: ['xuankong_shousha', 'xuankong_qidageju'], detectable: true,
  },
  {
    id: 'xuankong_shousha', name: '收山出煞', aliases: ['收山', '出煞'],
    category: 'xuankong',
    definition: '将失令衰星安置得所：山星衰者置于低水处、向星衰者置于高山处，使煞气无所施展。',
    judgement: '旺星收于山水得用为收山，衰星置于无用之地为出煞；收得山来、出得煞去则全局皆活。',
    source: '沈氏玄空学·卷五', sourceVerification: 'paraphrased',
    relatedTermIds: ['xuankong_lingzheng', 'xuankong_yunshanxiang'], detectable: true,
  },
  {
    id: 'xuankong_chengmen', name: '城门诀', aliases: ['城门', '城门一诀'],
    category: 'xuankong',
    definition: '向首两旁邻宫（左右斜方）有水口缺口，其宫飞星得旺生之气者，可借气催财，谓之城门。',
    judgement: '城门得正马（邻宫合三般）为真城门主速发；城门方有水放光尤验；失令之城门反主败。',
    source: '沈氏玄空学·卷六', sourceVerification: 'paraphrased',
    relatedTermIds: ['xuankong_xiagua_tigua', 'water_shuikou'], detectable: true,
  },
];
