/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 阳宅界严格分区调色板令牌
 *
 * 确保相邻层高对比度、无同色系撞色。
 * 罗盘=暖金单色系
 * 玄空飞星=冷青/靛
 * 八宅游星=紫
 * 流年神煞=品红
 * 布煞=警红
 * 方位吉凶=祖母绿
 */

/** 罗盘层：暖金单色系 */
export const LUOPAN = {
  primary: '#f59e0b',
  secondary: '#d97706',
  light: '#fbbf24',
  dark: '#b45309',
  text: '#fbbf24',
  bg: 'rgba(245, 158, 11, 0.08)',
  stroke: 'rgba(245, 158, 11, 0.4)',
} as const;

/** 玄空飞星层：冷青/靛 */
export const XUANKONG = {
  primary: '#06b6d4',
  secondary: '#0ea5e9',
  light: '#22d3ee',
  dark: '#0284c7',
  text: '#22d3ee',
  bg: 'rgba(6, 182, 212, 0.08)',
  stroke: 'rgba(6, 182, 212, 0.4)',
  /** 山星（绿色调） */
  mountain: '#34d399',
  /** 向星（蓝色调） */
  facing: '#60a5fa',
} as const;

/** 八宅游星层：紫 */
export const BAZHAI = {
  primary: '#a855f7',
  secondary: '#8b5cf6',
  light: '#c084fc',
  dark: '#7c3aed',
  text: '#c084fc',
  bg: 'rgba(168, 85, 247, 0.08)',
  stroke: 'rgba(168, 85, 247, 0.4)',
} as const;

/** 流年神煞层：品红 */
export const LIUNIAN = {
  primary: '#ec4899',
  secondary: '#db2777',
  light: '#f472b6',
  dark: '#be185d',
  text: '#f472b6',
  bg: 'rgba(236, 72, 153, 0.08)',
  stroke: 'rgba(236, 72, 153, 0.4)',
} as const;

/** 布煞层：警红 */
export const SHA = {
  primary: '#ef4444',
  secondary: '#dc2626',
  light: '#f87171',
  dark: '#b91c1c',
  text: '#f87171',
  bg: 'rgba(239, 68, 68, 0.1)',
  stroke: 'rgba(239, 68, 68, 0.5)',
  icon: 16,
  fontSize: 13,
} as const;

/** 方位吉凶层：祖母绿 */
export const JIXIONG = {
  primary: '#10b981',
  secondary: '#059669',
  light: '#34d399',
  dark: '#047857',
  text: '#34d399',
  good: '#10b981',
  bad: '#ef4444',
  bg: 'rgba(16, 185, 129, 0.08)',
  stroke: 'rgba(16, 185, 129, 0.4)',
} as const;

/** 所有层配色汇总 */
export const YANG_PALETTE = {
  luopan: LUOPAN,
  xuankong: XUANKONG,
  bazhai: BAZHAI,
  liunian: LIUNIAN,
  sha: SHA,
  jixiong: JIXIONG,
} as const;