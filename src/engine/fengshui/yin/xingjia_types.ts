/**
 * M2-T2.3：形家要素结构化类型（spec §2）
 *
 * 统一要素类型，供评分（evaluateXuePoint 形家 delta）/ 条文（feature_registry
 * token）/ 图层（buildXingjiaAnnotations → R6 标注管线）三端消费。
 * 类型定义与设计 spec §2 完全对齐（id/type/label/score/metrics/geometry/tokens/
 * evidence/manualOverride）。
 */

/** 形家要素类型（结构化输出） */
export type XingjiaElementType =
  | 'mountain_shape'   // 山形：五星/九星判定结果
  | 'peak'             // 峰：尖/圆/方/直/曲五态
  | 'vein'             // 脉：来龙起伏/过峡/束气
  | 'water'            // 水：水法/水口/明堂
  | 'xue';             // 穴：窝钳乳突（脉息窟突）判形

/** 地理范围（供图层渲染） */
export interface XingjiaElementGeometry {
  lat: number;
  lng: number;
  /** 半径（公里）；有值 → circle 几何，无值 → point 几何 */
  radiusKm?: number;
}

/** 人工标注修正（卫星识别辅助路径） */
export interface XingjiaManualOverride {
  key: string;
  value: string;
  note?: string;
}

export interface XingjiaElement {
  /** 唯一ID（标注层联动锚点，与 MapAnnotation.id 一致） */
  id: string;
  type: XingjiaElementType;
  /** 中文名，如 "金星"、"天罡星" */
  label: string;
  /** 0-100 量化得分（形家判定置信度/贴合度） */
  score: number;
  /** 量化指标明细（可溯源，供 breakdown 展示） */
  metrics: Record<string, number | string>;
  /** 地理范围（供图层渲染；无值则标注生成时跳过） */
  geometry?: XingjiaElementGeometry;
  /** 对应条文 token（feature_registry 登记后的 produced key） */
  tokens: string[];
  /** 判定依据文本（人工复核/标注辅助） */
  evidence?: string;
  /** 人工标注修正（卫星识别辅助路径） */
  manualOverride?: XingjiaManualOverride;
}
