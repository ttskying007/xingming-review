/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 奇门遁甲模块 — 统一导出
 */

export {
  generateQimenChart,
  analyzeYongshen,
  detectQimenPatterns,
  STAR_LUCK,
  DOOR_LUCK,
  GOD_LUCK,
  NINE_PALACES,
  PALACE_DIZHI,
  THREE_WONDERS,
} from "./qimen_engine";

export type {
  QimenChart,
  QimenCell,
  QimenInput,
  YongshenResult,
  QimenPattern,
} from "./qimen_engine";

export {
  EIGHT_DOORS,
  EIGHT_GODS,
  NINE_STARS,
  THREE_WONDERS_SIX_INSTRUMENTS,
  SIX_INSTRUMENTS,
  YANG_DUN_JU,
  YIN_DUN_JU,
  XUNSHOU,
} from "./qimen_params";
