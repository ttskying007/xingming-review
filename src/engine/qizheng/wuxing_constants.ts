/**
 * 七政四余五星五行常量表（B3004 拆分自 processor_natal.ts）
 *
 * 由来（B3004）：qizheng_classic_link 等轻消费方只为这三个纯表值引 processor_natal.ts，
 * 而 processor_natal 值引 bazi_engine/date_selection_engine（重链）——紫微同构问题再现，
 * 导致 qizheng_classic_link 静态绑定 engine-cross-system→九系 runner 全链。
 * 三个 MAP 迁此独立（零依赖纯数据），processor_natal re-export 保 API 兼容。
 */

/** 星曜→五行表（果老星宗五星四余十一曜） */
export const STAR_ELEMENTS_MAP: Record<string, "木" | "火" | "土" | "金" | "水"> = {
  "木星": "木", "紫气": "木",
  "火星": "火", "太阳": "火", "罗睺": "火",
  "土星": "土", "计都": "土",
  "金星": "金",
  "水星": "水", "太阴": "水", "月孛": "水"
};

/** 五行相生 */
export const ELEMENT_GENERATES_MAP: Record<string, string> = {
  "木": "火", "火": "土", "土": "金", "金": "水", "水": "木"
};

/** 五行相克 */
export const ELEMENT_OVERCOMES_MAP: Record<string, string> = {
  "木": "土", "土": "水", "水": "火", "火": "金", "金": "木"
};
