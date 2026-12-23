/**
 * cui_bazi_bridge — 催动方法八字联动桥
 *
 * 已有八字推算结果（用神/身强身弱等）→ status=available，直接调用既有结果校正方位与吉凶；
 * 未推算 → status=not_purchased，UI 提示"八字推算未开通，需另购"，但通用（非八字依赖）催动方法照常可用。
 * 本桥仅做"有结果→可用"的全局判定与用神方位文案；各方法的 baziHooks 逐条命中判定留待消费方（C4+）实现。
 */
export interface BaziStatus {
  status: 'available' | 'not_purchased';
  yongshen?: string; // 用神五行（接入时取既有八字引擎 xiElements 之首）
  bodyStrength?: '强' | '弱'; // 日主强弱二值化（接入时由既有旺衰等级归并）
  hint: string;
}

export function resolveBaziStatus(ctx: {
  hasBazi?: boolean; yongshen?: string; bodyStrength?: '强' | '弱';
}): BaziStatus {
  if (ctx.hasBazi && ctx.yongshen) {
    return {
      status: 'available',
      yongshen: ctx.yongshen,
      bodyStrength: ctx.bodyStrength,
      hint: `八字已推算：用神${ctx.yongshen}${ctx.bodyStrength ? `，日主偏${ctx.bodyStrength}` : ''}。催动方位已按用神五行校正（${buildCuiBaziHint(ctx.yongshen)}）。`,
    };
  }
  if (ctx.hasBazi) {
    return {
      status: 'not_purchased',
      hint: '八字模块已开通但暂无可用用神结果：方位校正待用神解析补全后生效（完成八字推算后自动解析），通用催动方法当前可用。',
    };
  }
  return {
    status: 'not_purchased',
    hint: '八字推算未开通（需另购）：通用催动方法可用；用神校正类方法待八字推算后自动生效。',
  };
}

/** 用神五行 → 方位偏好文案（五行名前置，保证 UI 可辨识用神） */
export function buildCuiBaziHint(yongshen: string): string {
  const map: Record<string, string> = {
    木: '喜东方（青龙）生扶',
    火: '喜南方（朱雀）生扶',
    土: '喜中宫/四维方生扶',
    金: '喜西方（白虎）生扶',
    水: '喜北方（玄武）生扶',
  };
  const hint = map[yongshen];
  return hint ? `${yongshen}为用神：${hint}` : '按命卦/坐向通用方位';
}
