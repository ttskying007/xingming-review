import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Bar,
  Scatter,
  ReferenceLine,
  ReferenceArea,
  Area,
  Line
} from 'recharts';
import { CandleData } from '../types.ts';

interface LifeChartProps {
  data: CandleData[];
  theme?: 'dark' | 'light';
}

const CandlestickShape = (props: any) => {
  const { x, y, width, height, payload } = props;
  const { open, close, high, low, body } = payload;
  const isUp = close >= open;
  const color = isUp ? "#10b981" : "#f43f5e"; 
  const fillUrl = isUp ? "url(#upGradient)" : "url(#downGradient)";
  const bodyMax = body[1];
  const bodyMin = body[0];
  const bodyDiff = bodyMax - bodyMin;
  const ratio = bodyDiff === 0 ? 0 : height / bodyDiff;
  const center = x + width / 2;
  const yHigh = y - (high - bodyMax) * ratio;
  const yLow = (y + height) + (bodyMin - low) * ratio;

  return (
    <g>
      <line x1={center} y1={yHigh} x2={center} y2={yLow} stroke={color} strokeWidth={1} opacity={0.6} />
      <rect x={x} y={y} width={width} height={Math.max(height, 1)} fill={fillUrl} stroke={color} strokeWidth={0.5} rx={0.5} />
    </g>
  );
};

const CustomTooltip = ({ active, payload, theme }: any) => {
  if (active && payload && payload.length) {
    const candleData = payload.find((p: any) => p.dataKey === 'body')?.payload || payload[0].payload;
    const isUp = candleData.close >= candleData.open;
    const colorClass = isUp ? 'text-emerald-500' : 'text-rose-500';
    
    return (
      <div className={`backdrop-blur-md border p-3 rounded-lg shadow-2xl text-[10px] font-mono min-w-[180px] z-50 transition-colors duration-300 ${
        theme === 'dark' ? 'bg-black/80 border-[#333]' : 'bg-white/90 border-slate-200'
      }`}>
        <div className={`flex justify-between items-center mb-2 pb-1.5 border-b ${theme === 'dark' ? 'border-white/10' : 'border-black/5'}`}>
           <span className="text-gray-500 uppercase">Index. {candleData.age}</span>
           <span className={`font-bold ${colorClass}`}>{candleData.close.toFixed(1)}</span>
        </div>
        <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-gray-400">
            <div className="flex justify-between"><span>O:</span><span className="text-white/70">{candleData.open}</span></div>
            <div className="flex justify-between"><span>H:</span><span className="text-white/70">{candleData.high}</span></div>
            <div className="flex justify-between"><span>L:</span><span className="text-white/70">{candleData.low}</span></div>
            <div className="flex justify-between"><span>C:</span><span className="text-white/70">{candleData.close}</span></div>
        </div>
        {candleData.event && (
            <div className="mt-2 pt-1.5 border-t border-white/5">
                <div className={`font-bold truncate text-indigo-400`}>{candleData.event.title}</div>
            </div>
        )}
      </div>
    );
  }
  return null;
};

/** 关键事件星标：milestone=绿宝石 / setback=玫红 / neutral=靛蓝，菱形发光点 */
const EventMarker = (props: any) => {
  const { cx, cy, payload } = props;
  if (!payload?.event) return null;
  const type = payload.event.type;
  const color = type === 'milestone' ? '#10b981' : type === 'setback' ? '#f43f5e' : '#818cf8';
  const s = 5;
  return (
    <g>
      <polygon points={`${cx},${cy - s} ${cx + s},${cy} ${cx},${cy + s} ${cx - s},${cy}`} fill={color} stroke="#050505" strokeWidth={1} opacity={0.95} />
      <circle cx={cx} cy={cy} r={s + 2} fill={color} opacity={0.18} />
    </g>
  );
};

const LifeChart: React.FC<LifeChartProps> = React.memo(({ data, theme = 'dark' }) => {
  const processedData = useMemo(() => {
    return data.map(item => {
        let min = Math.min(item.open, item.close);
        let max = Math.max(item.open, item.close);
        if (min === max) { max += 0.2; }
        // age 统一归一化为字符串：分类 X 轴 band scale 对 string 与 number 的同一数值视为不同类别，混用会错位
        return { ...item, age: String(item.age), body: [min, max], vol: (item.high - item.low) + 2 };
    });
  }, [data]);

  /** 有事件的蜡烛 → 星标坐标（与 X 轴 age 对齐） */
  const eventPoints = useMemo(() => processedData.filter(d => d.event), [processedData]);

  const colors = {
    grid: theme === 'dark' ? '#1f2937' : '#e2e8f0',
    text: theme === 'dark' ? '#4b5563' : '#94a3b8',
    bg: theme === 'dark' ? '#050505' : '#ffffff',
  };

  return (
    <div className="w-full h-full relative p-2 overflow-hidden">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={processedData} margin={{ top: 20, right: 30, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="upGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#10b981" stopOpacity={0.8}/>
              <stop offset="100%" stopColor="#10b981" stopOpacity={0.2}/>
            </linearGradient>
            <linearGradient id="downGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f43f5e" stopOpacity={0.8}/>
              <stop offset="100%" stopColor="#f43f5e" stopOpacity={0.2}/>
            </linearGradient>
            <linearGradient id="areaG" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6366f1" stopOpacity={0.1}/>
              <stop offset="100%" stopColor="#6366f1" stopOpacity={0}/>
            </linearGradient>
          </defs>

          <CartesianGrid stroke={colors.grid} strokeDasharray="3 3" vertical={false} opacity={0.2} />
          
          {/* 吉凶区间底色：50 分以上为吉区（翠绿），以下为凶区（玫红） */}
          <ReferenceArea y1={50} y2={100} fill="#10b981" fillOpacity={0.05} />
          <ReferenceArea y1={0} y2={50} fill="#f43f5e" fillOpacity={0.05} />
          
          <XAxis 
            dataKey="age" 
            stroke={colors.text} 
            tick={{ fill: colors.text, fontSize: 8, fontFamily: 'monospace' }}
            axisLine={false}
            tickLine={false}
            minTickGap={30}
          />
          <YAxis 
            domain={[0, 100]} 
            stroke={colors.text} 
            tick={{ fill: colors.text, fontSize: 8, fontFamily: 'monospace' }}
            orientation="right"
            axisLine={false}
            tickLine={false}
          />
          
          <Tooltip content={<CustomTooltip theme={theme} />} cursor={{ stroke: colors.text, strokeWidth: 0.5, strokeDasharray: '4 4' }} />
          
          <ReferenceLine y={50} stroke={colors.grid} strokeDasharray="2 2" opacity={0.5} />

          <Area type="monotone" dataKey="close" stroke="none" fill="url(#areaG)" />

          <Bar 
            dataKey="body" 
            shape={<CandlestickShape />} 
            maxBarSize={processedData.length > 50 ? 10 : 25}
          />
          
          <Line 
            type="monotone" 
            dataKey="close" 
            stroke="#fbbf24" 
            strokeWidth={1.5} 
            dot={false} 
            opacity={0.6}
            isAnimationActive={true}
          />

          {/* 关键事件星标层（milestone/setback/neutral 三色） */}
          <Scatter 
            data={eventPoints} 
            dataKey="close" 
            shape={<EventMarker />} 
            isAnimationActive={true}
          />

        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
});

export default LifeChart;