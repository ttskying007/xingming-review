
export interface LifeEvent {
  id: string;
  age: string | number;
  score: number;
  title: string;
  description: string;
  type: 'milestone' | 'setback' | 'neutral';
}

export type TimeFrame = 'dayun' | 'year' | 'month';

export interface RelativeInfo {
  id: string;
  type: string;
  zodiac: string;
  notes: string;
}

export interface CandleData {
  age: string | number;
  open: number;
  close: number;
  high: number;
  low: number;
  volatility: number; 
  event?: LifeEvent;
}

export enum AnalysisStatus {
  IDLE = '空闲',
  LOADING = '初始化中',
  GENERATING_METADATA = '演算底层架构',
  GENERATING_YEARS = '推演百年矩阵',
  COMPLETING = '封印定数寄语',
  SUCCESS = '推演完成',
  ERROR = '系统错误',
  ITERATING = '迭代优化中'
}

export interface HistoryRecord {
  id: string;
  timestamp: number;
  name: string;
  metadata: any;
  timeFrame: TimeFrame;
  candles: CandleData[];
  events: LifeEvent[];
  analysis: string;
  feedbackHistory: string[];
}

export interface DestinyMeta {
  gender: 'male' | 'female';
  firstLuckYear: number;
  pillars: { stem: string; branch: string }[];
  marriageStatus: string;
  relatives: RelativeInfo[];
  birthLocation?: string;
  longitude?: number;
  birthTerm?: string;
}

declare global {
  interface Window {
    aistudio?: {
      hasSelectedApiKey: () => Promise<boolean>;
      openSelectKey: () => Promise<void>;
    };
  }
}

