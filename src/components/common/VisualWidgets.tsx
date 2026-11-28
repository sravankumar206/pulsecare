import React from 'react';
import { Upload, Camera } from 'lucide-react';

export const HealthRing: React.FC<{
  value: number;
  max?: number;
  size?: number;
  strokeWidth?: number;
  colorClass?: string;
  label: string;
  sublabel?: string;
}> = ({
  value,
  max = 100,
  size = 96,
  strokeWidth = 8,
  colorClass = 'stroke-teal-600 dark:stroke-teal-400',
  label,
  sublabel,
}) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const pct = Math.min(1, Math.max(0, value / max));
  const offset = circumference * (1 - pct);

  return (
    <div className="flex flex-col items-center">
      <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            strokeWidth={strokeWidth}
            className="stroke-slate-200 dark:stroke-slate-800"
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
            className={`${colorClass} transition-all duration-500`}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="font-mono-num text-lg font-bold text-slate-900 dark:text-white">
            {value}
          </span>
          {sublabel && (
            <span className="text-[10px] text-slate-500 dark:text-slate-400">{sublabel}</span>
          )}
        </div>
      </div>
      <span className="mt-2 text-xs font-medium text-slate-700 dark:text-slate-300 text-center">
        {label}
      </span>
    </div>
  );
};

export const WeeklyTrendChart: React.FC<{
  data: Array<{ day: string; score: number; steps: number; sleep: number }>;
  metric: 'score' | 'steps' | 'sleep';
}> = ({ data, metric }) => {
  const width = 560;
  const height = 160;
  const padX = 28;
  const padY = 20;

  const values = data.map((d) => d[metric]);
  const maxVal = metric === 'score' ? 100 : metric === 'sleep' ? 10 : Math.max(10000, ...values);
  const minVal = metric === 'score' ? 40 : 0;

  const points = data.map((d, i) => {
    const x = padX + (i / Math.max(data.length - 1, 1)) * (width - padX * 2);
    const norm = (d[metric] - minVal) / Math.max(maxVal - minVal, 1);
    const y = height - padY - norm * (height - padY * 2);
    return { x, y, val: d[metric], day: d.day };
  });

  const pathD = points.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  const areaD = `${pathD} L ${points[points.length - 1].x} ${height - padY} L ${points[0].x} ${height - padY} Z`;

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-44 min-w-[340px]">
        <defs>
          <linearGradient id="trendAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0D9488" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#0D9488" stopOpacity="0.0" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map((ratio) => {
          const y = padY + ratio * (height - padY * 2);
          return (
            <line
              key={ratio}
              x1={padX}
              y1={y}
              x2={width - padX}
              y2={y}
              className="stroke-slate-200 dark:stroke-slate-800"
              strokeDasharray="3 3"
            />
          );
        })}
        <path d={areaD} fill="url(#trendAreaGrad)" />
        <path
          d={pathD}
          fill="none"
          stroke="#0D9488"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {points.map((p) => (
          <g key={p.day}>
            <circle
              cx={p.x}
              cy={p.y}
              r="4"
              className="fill-white stroke-teal-600 dark:fill-slate-900 dark:stroke-teal-400"
              strokeWidth="2.5"
            />
            <text
              x={p.x}
              y={height - 4}
              textAnchor="middle"
              className="fill-slate-500 dark:fill-slate-400 text-[11px]"
            >
              {p.day}
            </text>
            <text
              x={p.x}
              y={p.y - 9}
              textAnchor="middle"
              className="fill-slate-700 dark:fill-slate-200 text-[10px] font-mono-num"
            >
              {metric === 'steps' ? `${(p.val / 1000).toFixed(1)}k` : p.val}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
};

export const AnimatedExerciseFigure: React.FC<{ animationKey: string; active: boolean }> = ({
  animationKey,
  active,
}) => {
  const key = animationKey.toLowerCase();
  return (
    <div className="flex h-36 w-full items-center justify-center rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900/60 overflow-hidden">
      <svg viewBox="0 0 180 120" className="h-32 w-44">
        <line x1="20" y1="104" x2="160" y2="104" className="stroke-slate-300 dark:stroke-slate-700" strokeWidth="2" />
        {key.includes('plank') ? (
          <g className={active ? 'animate-pulse' : ''}>
            <circle cx="44" cy="68" r="8" className="fill-teal-600 dark:fill-teal-400" />
            <line x1="52" y1="74" x2="132" y2="88" className="stroke-slate-800 dark:stroke-slate-200" strokeWidth="5" strokeLinecap="round" />
            <line x1="56" y1="75" x2="52" y2="102" className="stroke-teal-600 dark:stroke-teal-400" strokeWidth="4" strokeLinecap="round" />
            <line x1="132" y1="88" x2="136" y2="102" className="stroke-slate-700 dark:stroke-slate-300" strokeWidth="4" strokeLinecap="round" />
          </g>
        ) : key.includes('push') ? (
          <g>
            <g
              style={{
                transformOrigin: '132px 92px',
                animation: active ? 'pulse 1.8s ease-in-out infinite' : undefined,
              }}
            >
              <circle cx="48" cy="58" r="8" className="fill-teal-600 dark:fill-teal-400" />
              <line x1="55" y1="64" x2="132" y2="92" className="stroke-slate-800 dark:stroke-slate-200" strokeWidth="5" strokeLinecap="round" />
              <line x1="60" y1="68" x2="54" y2="102" className="stroke-teal-600 dark:stroke-teal-400" strokeWidth="4" strokeLinecap="round" />
            </g>
          </g>
        ) : key.includes('stretch') || key.includes('bird') ? (
          <g>
            <circle cx="90" cy="34" r="8" className="fill-teal-600 dark:fill-teal-400" />
            <line x1="90" y1="42" x2="90" y2="76" className="stroke-slate-800 dark:stroke-slate-200" strokeWidth="5" strokeLinecap="round" />
            <line
              x1="90"
              y1="50"
              x2="62"
              y2="34"
              className={`stroke-teal-600 dark:stroke-teal-400 ${active ? 'animate-bounce' : ''}`}
              strokeWidth="4"
              strokeLinecap="round"
            />
            <line
              x1="90"
              y1="50"
              x2="118"
              y2="34"
              className={`stroke-teal-600 dark:stroke-teal-400 ${active ? 'animate-bounce' : ''}`}
              strokeWidth="4"
              strokeLinecap="round"
            />
            <line x1="90" y1="76" x2="76" y2="103" className="stroke-slate-700 dark:stroke-slate-300" strokeWidth="4" strokeLinecap="round" />
            <line x1="90" y1="76" x2="104" y2="103" className="stroke-slate-700 dark:stroke-slate-300" strokeWidth="4" strokeLinecap="round" />
          </g>
        ) : (
          // Squat / default standing kinematic figure
          <g className={active ? 'animate-bounce' : ''}>
            <circle cx="90" cy="28" r="8" className="fill-teal-600 dark:fill-teal-400" />
            <line x1="90" y1="36" x2="90" y2="68" className="stroke-slate-800 dark:stroke-slate-200" strokeWidth="5" strokeLinecap="round" />
            <line x1="90" y1="46" x2="64" y2="52" className="stroke-teal-600 dark:stroke-teal-400" strokeWidth="4" strokeLinecap="round" />
            <line x1="90" y1="46" x2="116" y2="52" className="stroke-teal-600 dark:stroke-teal-400" strokeWidth="4" strokeLinecap="round" />
            <polyline points="90,68 74,84 78,103" fill="none" className="stroke-slate-700 dark:stroke-slate-300" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
            <polyline points="90,68 106,84 102,103" fill="none" className="stroke-slate-700 dark:stroke-slate-300" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        )}
      </svg>
    </div>
  );
};

export const FileUploadBox: React.FC<{
  accept: string;
  label: string;
  sublabel: string;
  previewUrl?: string | null;
  fileName?: string | null;
  onFileSelected: (dataUrl: string, mimeType: string, name: string) => void;
}> = ({ accept, label, sublabel, previewUrl, fileName, onFileSelected }) => {
  const handleFile = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onFileSelected(reader.result, file.type || 'image/jpeg', file.name);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-5 text-center hover:border-teal-500 hover:bg-teal-50/30 dark:border-slate-700 dark:bg-slate-900/50 dark:hover:border-teal-400 dark:hover:bg-teal-950/20 transition-colors">
      <input
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => handleFile(e.target.files?.[0])}
      />
      {previewUrl && previewUrl.startsWith('data:image') ? (
        <img
          src={previewUrl}
          alt={fileName || 'Uploaded preview'}
          referrerPolicy="no-referrer"
          className="mb-3 h-28 w-auto rounded-lg object-cover border border-slate-200 dark:border-slate-700"
        />
      ) : (
        <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-lg bg-teal-600/10 text-teal-700 dark:bg-teal-400/10 dark:text-teal-300">
          {accept.includes('image') ? <Camera className="h-5 w-5" /> : <Upload className="h-5 w-5" />}
        </div>
      )}
      <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">{label}</span>
      <span className="mt-1 text-xs text-slate-500 dark:text-slate-400">
        {fileName ? `Selected: ${fileName}` : sublabel}
      </span>
    </label>
  );
};
