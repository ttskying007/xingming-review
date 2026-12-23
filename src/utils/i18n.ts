/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 轻量级国际化(i18n)框架
 * 支持中英文切换，供前端 UI 组件使用
 */

export type Locale = 'zh-CN' | 'en-US';

const translations: Record<Locale, Record<string, string>> = {
  'zh-CN': {
    // 应用级
    'app.title': '星命易学平台',
    'app.subtitle': '多引擎命理综合分析平台',
    'app.analyze': '开始分析',
    'app.analyzing': '分析中...',
    'app.reset': '重置',
    'app.settings': '设置',
    'app.loading': '加载中...',
    'app.save': '保存',
    'app.cancel': '取消',
    'app.confirm': '确认',
    'app.close': '关闭',
    'app.export': '导出',

    // 引擎名称
    'bazi.title': '八字命理',
    'bazi.subtitle': '子平八字五维评分',
    'ziwei.title': '紫微斗数',
    'ziwei.subtitle': '紫微星曜十二宫详批',
    'tieban.title': '铁板神数',
    'tieban.subtitle': '考刻定分条文匹配',
    'shaozi.title': '邵子神数',
    'shaozi.subtitle': '先天卦象三命数理',
    'huangji.title': '皇极经世',
    'huangji.subtitle': '元会运世历史周期',
    'qizheng.title': '七政四余',
    'qizheng.subtitle': '天文星历精密推算',
    'fengshui.title': '风水分析',
    'fengshui.subtitle': '阳宅阴宅综合分析',
    'qimen.title': '奇门遁甲',
    'qimen.subtitle': '时空格局排盘分析',

    // 功能模块
    'cross.title': '交叉验证',
    'cross.subtitle': '多系统交叉验证分析',
    'overview.title': '综合概览',
    'numerology.title': '数理引擎',
    'verification.title': '验证面板',
    'lifecycle.title': '生命周期',
    'summary.title': '总结报告',
    'calibration.title': '校准面板',
    'couple.title': '合盘分析',
    'ai.chat': 'AI 对话',
    'ai.interpretation': 'AI 阐释',

    // TopBar
    'topbar.subject': '命主',
    'topbar.score': '综合评分',
    'topbar.confidence': '置信度',
    'topbar.theme.dark': '暗色',
    'topbar.theme.light': '亮色',
    'topbar.theme.system': '跟随系统',
    'topbar.theme.high-contrast': '高对比',
    'topbar.confidence.high': '高',
    'topbar.confidence.mid': '中',
    'topbar.confidence.low': '低',

    // 状态
    'status.ready': '就绪',
    'status.error': '错误',
    'status.noData': '未输入',
    'status.cacheHit': '缓存命中',
  },

  'en-US': {
    // Application
    'app.title': 'Astrological Destiny Analysis System',
    'app.subtitle': 'Multi-Engine Comprehensive Analysis Platform',
    'app.analyze': 'Analyze',
    'app.analyzing': 'Analyzing...',
    'app.reset': 'Reset',
    'app.settings': 'Settings',
    'app.loading': 'Loading...',
    'app.save': 'Save',
    'app.cancel': 'Cancel',
    'app.confirm': 'Confirm',
    'app.close': 'Close',
    'app.export': 'Export',

    // Engine Names
    'bazi.title': 'BaZi (Four Pillars)',
    'bazi.subtitle': 'Five-Element Scoring System',
    'ziwei.title': 'Zi Wei Dou Shu',
    'ziwei.subtitle': 'Purple Star Twelve Palaces',
    'tieban.title': 'Iron Plate Numerology',
    'tieban.subtitle': 'Precision Clause Matching',
    'shaozi.title': 'Shao Zi Numerology',
    'shaozi.subtitle': 'Prenatal Trigram & Three Destinies',
    'huangji.title': 'Huangji Jingshi',
    'huangji.subtitle': 'Yuan-Hui-Yun-Shi Historical Cycles',
    'qizheng.title': 'Seven Governments & Four Remainders',
    'qizheng.subtitle': 'Precision Astronomical Calculation',
    'fengshui.title': 'Feng Shui Analysis',
    'fengshui.subtitle': 'Yang & Yin House Analysis',
    'qimen.title': 'Qi Men Dun Jia',
    'qimen.subtitle': 'Space-Time Pattern Charting',

    // Feature Modules
    'cross.title': 'Cross Validation',
    'cross.subtitle': 'Multi-System Cross Validation',
    'overview.title': 'Overview',
    'numerology.title': 'Numerology Engine',
    'verification.title': 'Verification',
    'lifecycle.title': 'Lifecycle',
    'summary.title': 'Summary Report',
    'calibration.title': 'Calibration',
    'couple.title': 'Couple Analysis',
    'ai.chat': 'AI Chat',
    'ai.interpretation': 'AI Interpretation',

    // TopBar
    'topbar.subject': 'Subject',
    'topbar.score': 'Overall Score',
    'topbar.confidence': 'Confidence',
    'topbar.theme.dark': 'Dark',
    'topbar.theme.light': 'Light',
    'topbar.theme.system': 'System',
    'topbar.theme.high-contrast': 'High Contrast',
    'topbar.confidence.high': 'High',
    'topbar.confidence.mid': 'Mid',
    'topbar.confidence.low': 'Low',

    // Status
    'status.ready': 'Ready',
    'status.error': 'Error',
    'status.noData': 'No Input',
    'status.cacheHit': 'Cache Hit',
  },
};

let currentLocale: Locale = 'zh-CN';

/**
 * 获取翻译文本
 * @param key 翻译键（如 'app.title'）
 * @param fallback 可选的后备文本
 * @returns 翻译后的文本，若找不到则返回 key 本身
 */
export function t(key: string, fallback?: string): string {
  return translations[currentLocale]?.[key] ?? fallback ?? key;
}

/**
 * 切换语言
 */
export function setLocale(locale: Locale): void {
  if (translations[locale]) {
    currentLocale = locale;
  }
}

/**
 * 获取当前语言
 */
export function getLocale(): Locale {
  return currentLocale;
}

/**
 * 获取所有支持的 locale 列表
 */
export function getSupportedLocales(): Locale[] {
  return Object.keys(translations) as Locale[];
}

/**
 * 检查指定 key 是否存在翻译
 */
export function hasTranslation(key: string, locale?: Locale): boolean {
  const loc = locale ?? currentLocale;
  return key in (translations[loc] ?? {});
}
