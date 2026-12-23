/**
 * 风水术语知识库 Schema（K.1）
 *
 * 与条文库（passages/FengshuiPassage="规则+原文"）职责分离：
 * 术语库承载"概念+定义+吉凶断法"，通过 MapAnnotation.termId 关联，
 * 点击图上标注弹出术语知识卡（TermKnowledgeCard）。
 */

/** 术语分类（对应 8 个分类术语文件） */
export type FengshuiTermCategory =
  | 'dragon'    // 龙法：太祖山/剥换/开帐/过峡/入首九势等
  | 'sand'      // 砂法：案朝/龙虎/捍门/华表/北辰/罗星/官曜等
  | 'water'     // 水法：随龙水/虾须合襟/金城九曲/天门地户等
  | 'xue'       // 穴法：太极晕/穴星/窝钳乳突等
  | 'bazhai'    // 八宅：东四西四/大游年/四吉四凶星
  | 'xuankong'  // 玄空：运山向盘/下卦替卦/格局/城门诀等
  | 'liunian'   // 流年：紫白九星/三元九运/太岁三煞五黄等
  | 'form';     // 形法：六事三要/五虚五实/四兽五败/冲煞等

/** 古籍出处核实等级（与条文库 FengshuiSourceVerification 同口径） */
export type TermSourceVerification =
  | 'verified_original'   // 已核实原文
  | 'paraphrased'         // 古籍义理转述
  | 'inferred'            // 由古籍原则推断
  | 'modern_composition'; // 现代整理归纳

/** 风水术语条目 */
export interface FengshuiTerm {
  /** 唯一ID（MapAnnotation.termId 引用），命名约定：{类别前缀}_{拼音}，
   *  如 dragon_bohuan / sand_hanmen / sha_tianzhan / liushi_door / xingjia_baihu */
  id: string;
  /** 术语名 */
  name: string;
  /** 别名/俗称 */
  aliases: string[];
  category: FengshuiTermCategory;
  /** 定义（概念解释，100字内） */
  definition: string;
  /** 吉凶断法（如何据此判吉凶） */
  judgement: string;
  /** 古籍出处（书名·篇名） */
  source: string;
  sourceVerification: TermSourceVerification;
  /** 相关术语（弹卡内跳转） */
  relatedTermIds: string[];
  /** 是否可由引擎自动检测（false=仅知识展示，需人工判断） */
  detectable: boolean;
}
