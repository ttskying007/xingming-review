/**
 * 化解方法引擎
 *
 * 提供各类形煞的化解建议数据库，包括化煞物品、摆放方位、颜色、五行属性及古籍出处。
 */

// ===== 化解方法接口 =====

export interface HuajieMethod {
  shaName: string;
  method: string;         // 化解方法描述
  items: string[];        // 化煞物品
  element: string;        // 五行化解属性
  direction?: string;     // 摆放方位
  color?: string;         // 化解颜色
  source: string;         // 古籍出处
}

// ===== 化解方法数据库 =====

const HUAJIE_DATABASE: HuajieMethod[] = [
  // ---- 路冲 ----
  {
    shaName: '路冲',
    method: '石敢当+屏风遮挡',
    items: ['泰山石敢当', '屏风', '玄关柜'],
    element: '土',
    direction: '冲煞方',
    color: '黄色',
    source: '《阳宅十书·论宅外形》："路冲门前，立石敢当以镇之。"',
  },
  {
    shaName: '路冲',
    method: '八卦镜+植物缓冲',
    items: ['八卦凸镜', '大型绿植'],
    element: '木',
    direction: '正对路口',
    color: '绿色',
    source: '《地理五诀·论煞》："直路冲门，以镜化之，以木挡之。"',
  },
  // ---- 尖角煞 ----
  {
    shaName: '尖角煞',
    method: '凸镜反射+植物化煞',
    items: ['八卦凸镜', '阔叶植物', '仙人掌'],
    element: '水',
    direction: '尖角对冲方',
    color: '黑色',
    source: '《阳宅三要·论形煞》："尖角冲射，挂凸镜以反射，植阔叶以化解。"',
  },
  {
    shaName: '尖角煞',
    method: '水晶球化煞',
    items: ['水晶球', '圆叶盆栽'],
    element: '水',
    direction: '受冲方',
    color: '透明/白色',
    source: '《地理人子须知·化煞篇》："角煞可以水晶化之。"',
  },
  // ---- 反弓煞 ----
  {
    shaName: '反弓煞',
    method: '泰山石敢当+高树',
    items: ['泰山石敢当', '高大乔木'],
    element: '土',
    direction: '弓背对冲方',
    color: '黄色',
    source: '《地理五诀·论水形》："反弓之水，立石以镇，植树以护。"',
  },
  {
    shaName: '反弓煞',
    method: '八卦镜+铜麒麟',
    items: ['八卦凸镜', '铜麒麟'],
    element: '金',
    direction: '反弓方向',
    color: '铜色',
    source: '《沈氏玄空学·论煞》："反弓路冲，铜器化之。"',
  },
  // ---- 桥煞 ----
  {
    shaName: '桥煞',
    method: '铜葫芦收煞+珠帘',
    items: ['铜葫芦', '珠帘', '屏风'],
    element: '金',
    direction: '桥之方向',
    color: '铜色',
    source: '《阳宅集成·论桥煞》："桥冲之煞，铜葫芦收之。"',
  },
  // ---- 塔煞 ----
  {
    shaName: '塔煞',
    method: '水晶球+鱼缸',
    items: ['水晶球', '鱼缸'],
    element: '水',
    direction: '塔之方向',
    color: '蓝色',
    source: '《地理人子须知·论火煞》："塔庙之火煞，以水制之。"',
  },
  {
    shaName: '塔煞',
    method: '铜龟化煞',
    items: ['铜龙龟', '铜乌龟'],
    element: '水',
    direction: '面对塔方',
    color: '铜色',
    source: '《阳宅十书·论火形》："火形煞物，以水兽化之。"',
  },
  // ---- 井煞 ----
  {
    shaName: '井煞',
    method: '铜板覆盖+石狮',
    items: ['铜板', '石狮子'],
    element: '金',
    direction: '井之方位',
    color: '铜色',
    source: '《地理五诀·论穴》："井在门前，铜板覆之，石狮镇之。"',
  },
  // ---- 电杆煞 ----
  {
    shaName: '电杆煞',
    method: '五帝钱+圆叶盆栽',
    items: ['五帝钱', '圆叶盆栽'],
    element: '金',
    direction: '电杆方向',
    color: '白色',
    source: '《阳宅三要·论冲煞》："门前立柱，以金化之。"',
  },
  // ---- 田角煞 ----
  {
    shaName: '田角煞',
    method: '圆形石器+圆形灌木',
    items: ['石球', '圆形灌木'],
    element: '土',
    direction: '角冲方',
    color: '黄色',
    source: '《地理人子须知·化煞篇》："田角之煞，以圆化角。"',
  },
  // ---- 镰刀煞 ----
  {
    shaName: '镰刀煞',
    method: '泰山石敢当+绿篱',
    items: ['泰山石敢当', '绿篱', '铜貔貅'],
    element: '土',
    direction: '弯道外侧',
    color: '黄色',
    source: '《沈氏玄空学·论路煞》："镰刀割脚，石镇绿护。"',
  },
  // ---- 穿心煞 ----
  {
    shaName: '穿心煞',
    method: '屏风玄关+珠帘隔断',
    items: ['屏风', '玄关柜', '珠帘'],
    element: '木',
    direction: '中宫',
    color: '木色',
    source: '《阳宅十书·论内形》："前后直通，设屏风以隔断气流。"',
  },
  {
    shaName: '穿心煞',
    method: '八卦镜+镇宅石',
    items: ['八卦凹镜', '镇宅石'],
    element: '土',
    direction: '气流贯穿处',
    color: '黄色',
    source: '《阳宅三要·论内气》："气穿宅心，以镇宅之物安之。"',
  },
  // ---- 割脚煞 ----
  {
    shaName: '割脚煞',
    method: '筑高台+镇宅石',
    items: ['镇宅石', '高台基'],
    element: '土',
    direction: '临水方',
    color: '黄色',
    source: '《地理五诀·论水》："水割脚边，筑台以高之。"',
  },
  // ---- 探头煞 ----
  {
    shaName: '探头煞',
    method: '八卦镜+貔貅',
    items: ['八卦凸镜', '貔貅'],
    element: '金',
    direction: '探头方',
    color: '铜色',
    source: '《阳宅集成·论探头》："探头之物，以镜照之，以兽镇之。"',
  },
  // ---- 孤峰煞 ----
  {
    shaName: '孤峰煞',
    method: '四方镇宅物+聚气物',
    items: ['石狮子', '铜麒麟', '聚宝盆'],
    element: '土',
    direction: '四方',
    color: '黄色',
    source: '《沈氏玄空学·论高》："孤高之宅，四方安镇以聚气。"',
  },
  // ---- 衙前庙后煞 ----
  {
    shaName: '衙前庙后煞',
    method: '屏风+文昌塔',
    items: ['屏风', '文昌塔', '八卦镜'],
    element: '木',
    direction: '衙庙方向',
    color: '绿色',
    source: '《阳宅十书·论邻》："衙前庙后，以文昌化煞为吉。"',
  },
  // ---- 天斩煞 ----
  {
    shaName: '天斩煞',
    method: '铜貔貅+珠帘',
    items: ['铜貔貅', '珠帘', '八卦凸镜'],
    element: '金',
    direction: '缝隙对冲方',
    color: '铜色',
    source: '《地理人子须知·论天斩》："两楼夹缝如刀斩，铜兽镇之。"',
  },
  {
    shaName: '天斩煞',
    method: '石敢当+屏风',
    items: ['泰山石敢当', '屏风'],
    element: '土',
    direction: '缝隙方',
    color: '黄色',
    source: '《沈氏玄空学·论煞》："天斩风煞，立石屏风双重化解。"',
  },
];

// ===== 主函数 =====

/**
 * 按煞名获取化解方法（返回所有匹配的化解方案）
 *
 * @param shaName 煞名
 * @returns 化解方法数组，无匹配时返回 null
 */
export function getHuajieMethod(shaName: string): HuajieMethod[] | null {
  const matches = HUAJIE_DATABASE.filter(h => h.shaName === shaName);
  return matches.length > 0 ? matches : null;
}

/**
 * 批量获取煞列表的化解方法
 *
 * @param shaList 煞名列表
 * @returns 所有煞的化解方法数组
 */
export function getAllHuajieForShaList(shaList: string[]): HuajieMethod[] {
  const results: HuajieMethod[] = [];
  for (const shaName of shaList) {
    const methods = getHuajieMethod(shaName);
    if (methods) {
      results.push(...methods);
    }
  }
  return results;
}

/**
 * 按五行属性筛选化解方法
 *
 * @param element 五行属性（金/木/水/火/土）
 * @returns 对应五行的化解方法列表
 */
export function getHuajieByElement(element: string): HuajieMethod[] {
  return HUAJIE_DATABASE.filter(h => h.element === element);
}

/**
 * 获取化解数据库中所有已记录的煞名
 */
export function getAllShaNames(): string[] {
  return [...new Set(HUAJIE_DATABASE.map(h => h.shaName))];
}

/**
 * 获取完整化解数据库（只读）
 */
export function getHuajieDatabase(): ReadonlyArray<HuajieMethod> {
  return HUAJIE_DATABASE;
}
