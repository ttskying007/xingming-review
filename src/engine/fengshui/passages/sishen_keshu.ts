/**
 * 《秘传四神课书仙机消纳水法》— 相传杨筠松（唐）撰，二册清抄本
 *
 * 三合水法之消纳分金秘本：三七二八分金加减法、吊宫九星分金、
 * 四墓水法为其独有内容（现库地理五诀/天玉经未覆盖）。
 * 原文来源：本地扫描 106 页清抄本
 * （OCR：补充资料_提取/秘传四神课书仙机消纳水法*.ocr.txt）。
 * 抄本行草 OCR 讹字甚多，条文为教义级释义校对稿，标 inferred。
 */
import { FengshuiPassage } from './types';

const source = '秘传四神课书';

export const sishenKeshuPassages: FengshuiPassage[] = [
  {
    id: 'SSKS_001', text: '分金之法，每一山之内两半分取，加阳加阴。取三七、二八之数加减其缝，避甲乙壬癸之孤虚，忌戊己之龟甲空亡，用丙丁庚辛之旺相，则不犯差错空亡。', source, chapter: '三七二八分金', sourceVerification: 'inferred', keywords: ['三七二八', '分金加减', '孤虚空亡', '旺相分金'], school: '三合派',
    rule: { dimension: 'facing', condition: { type: 'score_range', dimension: 'facing', min: 60 }, effect: { scoreDelta: 2, confidence: 0.65, aspect: '分金加减', recommendation: '立向后以三七或二八分金微调坐度，取丙丁庚辛旺相，避孤虚龟甲' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'SSKS_002', text: '吊宫九星分金：从本山卦上起贪狼，顺数九星（贪巨禄文廉武破辅弼），分金得贪狼、巨门、武曲三吉者吉，得破军、廉贞者凶。人家造葬多用武曲，以其得位而藏聚也。', source, chapter: '吊宫九星', sourceVerification: 'inferred', keywords: ['吊宫九星', '起贪狼', '三吉分金', '武曲得位'], school: '三合派',
  },
  {
    id: 'SSKS_003', text: '四墓水法：辰戌丑未为四墓库，乃水之所归。纳龙之气随分金而定，以分山水之灵、阴阳之精。水出本库为正，出他库为杂，墓库收水藏蓄之义也。', source, chapter: '四墓水法', sourceVerification: 'inferred', keywords: ['四墓库', '辰戌丑未', '水出本库', '墓库收水'], school: '三合派',
    rule: { dimension: 'water', condition: { type: 'score_range', dimension: 'water', min: 65 }, effect: { scoreDelta: 2, confidence: 0.6, aspect: '墓库收水', recommendation: '水口归本局墓库（辰戌丑未）为正出，藏蓄有情' }, applicableTo: ['yin', 'yang'] },
  },
  {
    id: 'SSKS_004', text: '消纳之法：以四神课水，收长生冠带临官帝旺之来水，消衰病死绝之去水，纳于墓库。禄马贵人之方来水尤吉，黄泉曜煞之方切忌来去相犯。', source, chapter: '消纳总义', sourceVerification: 'inferred', keywords: ['消纳水法', '长生收水', '禄马贵人', '黄泉曜煞'], school: '三合派',
    rule: { dimension: 'water', condition: { type: 'always' }, effect: { scoreDelta: 0, confidence: 0.7, aspect: '消纳次第', recommendation: '收生旺之来水、消衰绝之去水、纳于墓库，来去皆避黄泉曜煞' }, applicableTo: ['yin', 'yang'] },
  },
];
