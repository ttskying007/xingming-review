/**
 * 家族墓真值库 Store — Zustand（B1222）
 *
 * 用户手头真值（家族墓/民间记载墓）结构化录入通道，供名墓真值对比管线
 * （mingmu_compare.ts，B1220/B1221）与历史名墓快速选择器（YinToolbar）消费。
 *
 * 诚实化：
 * - 坐向由用户按 24 山单字记载（坐山/向山）或度数输入；两者可共存，对比时
 *   以 24 山记载优先（与古籍口径一致），度数仅作 UI 展示/兜底。
 * - verifyEvents 为用户自述应验事件（自由文本），引擎对比管线不评分，
 *   仅作人工审计对照。
 * - localStorage 持久化键 `xmsy_family_tombs`（全局库，不分 bbox——家族墓
 *   是跨地块资产，与 yinOverrideStore 的地块仓语义不同）。
 */

import { create } from 'zustand';
import { TWENTY_FOUR_MOUNTAINS } from '../engine/fengshui/constants.ts';

export const FAMILY_TOMBS_STORAGE_KEY = 'xmsy_family_tombs';

/** 家族墓记录 */
export interface FamilyTombRecord {
  id: string;
  /** 墓名/称谓（如「李氏祖茔」） */
  name: string;
  /** 坐标 [lat, lng] */
  coord: [number, number];
  /** 坐山（24 山单字，可选） */
  zuoShan?: string;
  /** 向山（24 山单字，可选） */
  xiangShan?: string;
  /** 坐向度数（正北 0° 顺时针，可选；无 24 山记载时兜底） */
  facingDeg?: number;
  /** 地形描述（来龙/砂水/明堂等，自由文本） */
  terrainDesc?: string;
  /** 应验事件自述（自由文本，人工审计对照用） */
  verifyEvents?: string;
  /** 录入时间 ISO */
  createdAt: string;
}

export interface FamilyTombState {
  records: FamilyTombRecord[];
  /** 录入（校验失败返回错误文案，成功返回 null 并入库） */
  add: (input: Omit<FamilyTombRecord, 'id' | 'createdAt'>) => string | null;
  remove: (id: string) => void;
  /** 从 localStorage 恢复（App 挂载时调用一次） */
  hydrate: () => void;
}

/** 校验并规范化 24 山单字（合法返回山名，非法/空返回 null） */
export function normalizeShan(v: string | undefined | null): string | null {
  if (!v) return null;
  const t = v.trim();
  return (TWENTY_FOUR_MOUNTAINS as readonly string[]).includes(t) ? t : null;
}

let seq = 0;

export const useFamilyTombStore = create<FamilyTombState>((set, get) => ({
  records: [],

  add: (input) => {
    const { name, coord } = input;
    if (!name || !name.trim()) return '墓名不能为空';
    const lat = Number(coord[0]);
    const lng = Number(coord[1]);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) return '纬度非法（需 -90~90）';
    if (!Number.isFinite(lng) || lng < -180 || lng > 180) return '经度非法（需 -180~180）';
    // 24 山记载：成对校验（只填其一直接判非法，防半截记载进对比管线）
    const zuo = normalizeShan(input.zuoShan);
    const xiang = normalizeShan(input.xiangShan);
    if ((input.zuoShan?.trim() || input.xiangShan?.trim()) && !(zuo && xiang)) {
      return '坐山/向山须为合法 24 山单字且成对填写';
    }
    const facingDeg = input.facingDeg != null && Number.isFinite(Number(input.facingDeg))
      ? ((Number(input.facingDeg) % 360) + 360) % 360
      : undefined;
    if (input.facingDeg != null && facingDeg == null) return '坐向度数非法';
    if (!zuo && facingDeg == null) return '坐向记载缺失：请填 24 山坐向或度数（至少其一）';
    seq += 1;
    const rec: FamilyTombRecord = {
      id: `ft-${Date.now()}-${seq}`,
      name: name.trim(),
      coord: [lat, lng],
      zuoShan: zuo ?? undefined,
      xiangShan: xiang ?? undefined,
      facingDeg,
      terrainDesc: input.terrainDesc?.trim() || undefined,
      verifyEvents: input.verifyEvents?.trim() || undefined,
      createdAt: new Date().toISOString(),
    };
    set({ records: [...get().records, rec] });
    try {
      localStorage.setItem(FAMILY_TOMBS_STORAGE_KEY, JSON.stringify(get().records));
    } catch { /* 存储满时静默（内存态仍可用） */ }
    return null;
  },

  remove: (id) => {
    set({ records: get().records.filter(r => r.id !== id) });
    try {
      localStorage.setItem(FAMILY_TOMBS_STORAGE_KEY, JSON.stringify(get().records));
    } catch { /* 同上 */ }
  },

  hydrate: () => {
    try {
      const raw = localStorage.getItem(FAMILY_TOMBS_STORAGE_KEY);
      if (!raw) return;
      const arr = JSON.parse(raw) as FamilyTombRecord[];
      if (Array.isArray(arr)) set({ records: arr.filter(r => r && r.id && Array.isArray(r.coord)) });
    } catch { /* 损坏数据忽略（诚实：不入库不报错） */ }
  },
}));
