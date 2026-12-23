/**
 * R8 商业化 — generated 条文空 stub（条文物理剥离）
 *
 * 商用构建（VITE_STRIP_PASSAGES=1）时 vite alias 把 './generated' 指向本文件，
 * 产物不含 5500+ 批量生成条文；运行时由 customPassageInjection 检测静态源为空
 * 且已授权后，经 GET /api/license/passages/generated 拉取分片 injectPassages 注入。
 * 普通 dev 构建不设开关，行为完全不变。
 */
import type { FengshuiPassage } from './types';

export const allGeneratedPassages: FengshuiPassage[] = [];
