import React from 'react';

export interface AdminUserDoc {
  id: string;
  fullName: string;
  email: string;
  phone?: string;
  profilePhoto?: string;
  provider: 'password' | 'google.com' | 'apple.com' | 'anonymous';
  emailVerified: boolean;
  profileSetupCompleted: boolean;
  isOnline: boolean;
  accountStatus: 'Active' | 'Blocked';
  role: 'User' | 'Moderator' | 'Admin' | 'Super Admin';
  isPremium: boolean;
  createdAtMs: number;
  lastLoginMs: number;
  lastSeenMs: number;
}

export interface SessionDoc {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  loginTimeMs: number;
  lastActivityMs: number;
  device: string;
  browser: string;
  operatingSystem: string;
  country: string;
  city: string;
  sessionStatus: string;
}

interface BarBucket {
  label: string;
  value: number;
  color: string;
}

const HorizontalBreakdownCard: React.FC<{
  title: string;
  subtitle: string;
  items: BarBucket[];
}> = ({ title, subtitle, items }) => {
  const total = Math.max(
    1,
    items.reduce((acc, i) => acc + i.value, 0)
  );
  return (
    <div className="rounded-[18px] border border-slate-200/80 bg-white/80 p-5 shadow-sm backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/80">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">{title}</h3>
        <span className="text-[11px] text-slate-500 dark:text-slate-400">{subtitle}</span>
      </div>

      <div className="mt-4 space-y-3">
        {items.length === 0 ? (
          <p className="text-xs text-slate-400">Waiting for recorded sessions...</p>
        ) : (
          items.map((item) => {
            const pct = Math.round((item.value / total) * 100);
            return (
              <div key={item.label}>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700 dark:text-slate-200">
                    {item.label}
                  </span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums dark:text-white">
                    {item.value} · {pct}%
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${Math.max(pct, item.value > 0 ? 4 : 0)}%`, backgroundColor: item.color }}
                  />
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

const TimeSeriesSvgCard: React.FC<{
  title: string;
  subtitle: string;
  series: Array<{ label: string; value: number }>;
  accentColor: string;
}> = ({ title, subtitle, series, accentColor }) => {
  const maxVal = Math.max(1, ...series.map((s) => s.value));
  const width = 460;
  const height = 140;
  const padX = 16;
  const padY = 16;
  const usableW = width - padX * 2;
  const usableH = height - padY * 2;

  const points = series.map((s, idx) => {
    const x =
      series.length <= 1 ? padX + usableW / 2 : padX + (idx / (series.length - 1)) * usableW;
    const y = padY + usableH - (s.value / maxVal) * usableH;
    return { x, y, ...s };
  });

  const linePath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(height - padY).toFixed(1)} L ${points[0].x.toFixed(1)} ${(height - padY).toFixed(1)} Z`
      : '';

  const totalCount = series.reduce((sum, s) => sum + s.value, 0);

  return (
    <div className="rounded-[18px] border border-slate-200/80 bg-white/80 p-5 shadow-sm backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/80">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">{title}</h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">{subtitle}</p>
        </div>
        <span className="font-mono text-lg font-bold text-slate-900 tabular-nums dark:text-white">
          {totalCount}
        </span>
      </div>

      <div className="mt-3">
        <svg viewBox={`0 0 ${width} ${height}`} className="h-36 w-full overflow-visible">
          {[0.25, 0.5, 0.75, 1].map((frac) => {
            const yPos = padY + usableH * (1 - frac);
            return (
              <line
                key={frac}
                x1={padX}
                y1={yPos}
                x2={width - padX}
                y2={yPos}
                stroke="currentColor"
                className="text-slate-200 dark:text-slate-800"
                strokeDasharray="3 4"
                strokeWidth="1"
              />
            );
          })}
          {areaPath && <path d={areaPath} fill={accentColor} fillOpacity="0.14" />}
          {linePath && (
            <path
              d={linePath}
              fill="none"
              stroke={accentColor}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
          {points.map((pt) => (
            <g key={pt.label}>
              <circle cx={pt.x} cy={pt.y} r="3.5" fill={accentColor} />
              <title>{`${pt.label}: ${pt.value}`}</title>
            </g>
          ))}
        </svg>
        <div className="mt-1 flex items-center justify-between text-[10px] font-mono text-slate-400 tabular-nums">
          <span>{series[0]?.label}</span>
          <span>{series[Math.floor(series.length / 2)]?.label}</span>
          <span>{series[series.length - 1]?.label}</span>
        </div>
      </div>
    </div>
  );
};

export const AdminAnalyticsCharts: React.FC<{
  users: AdminUserDoc[];
  sessions: SessionDoc[];
}> = ({ users, sessions }) => {
  const now = Date.now();
  const DAY = 86_400_000;

  // 1. Registrations over last 14 days
  const regSeries = Array.from({ length: 14 }, (_, idx) => {
    const dayStart = new Date(now - (13 - idx) * DAY);
    dayStart.setHours(0, 0, 0, 0);
    const startMs = dayStart.getTime();
    const endMs = startMs + DAY;
    const count = users.filter((u) => u.createdAtMs >= startMs && u.createdAtMs < endMs).length;
    return {
      label: dayStart.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      value: count,
    };
  });

  // 2. Daily Active Users (DAU - last 14 days)
  const dauSeries = Array.from({ length: 14 }, (_, idx) => {
    const dayStart = new Date(now - (13 - idx) * DAY);
    dayStart.setHours(0, 0, 0, 0);
    const startMs = dayStart.getTime();
    const endMs = startMs + DAY;
    const activeIds = new Set<string>();
    users.forEach((u) => {
      if (u.lastSeenMs >= startMs && u.lastSeenMs < endMs) activeIds.add(u.id);
    });
    sessions.forEach((s) => {
      if (s.lastActivityMs >= startMs && s.lastActivityMs < endMs) activeIds.add(s.userId);
    });
    return {
      label: dayStart.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      value: activeIds.size,
    };
  });

  // 3. Monthly Active Users (MAU - last 6 months)
  const mauSeries = Array.from({ length: 6 }, (_, idx) => {
    const d = new Date(now);
    d.setMonth(d.getMonth() - (5 - idx), 1);
    d.setHours(0, 0, 0, 0);
    const startMs = d.getTime();
    const nextMonth = new Date(d);
    nextMonth.setMonth(nextMonth.getMonth() + 1);
    const endMs = nextMonth.getTime();
    const count = users.filter(
      (u) =>
        (u.lastSeenMs >= startMs && u.lastSeenMs < endMs) ||
        (u.createdAtMs >= startMs && u.createdAtMs < endMs)
    ).length;
    return {
      label: d.toLocaleDateString(undefined, { month: 'short', year: '2-digit' }),
      value: count,
    };
  });

  // 4. Login Methods
  const providerCounts = {
    'Google Sign-In': users.filter((u) => u.provider === 'google.com').length,
    'Email & Password': users.filter((u) => u.provider === 'password').length,
    'Apple Sign-In': users.filter((u) => u.provider === 'apple.com').length,
    'Guest Access': users.filter((u) => u.provider === 'anonymous').length,
  };
  const providerItems: BarBucket[] = [
    { label: 'Google Sign-In', value: providerCounts['Google Sign-In'], color: '#00B8D9' },
    { label: 'Email & Password', value: providerCounts['Email & Password'], color: '#2ECC71' },
    { label: 'Apple Sign-In', value: providerCounts['Apple Sign-In'], color: '#64748B' },
    { label: 'Guest Access', value: providerCounts['Guest Access'], color: '#F59E0B' },
  ];

  // 5. Device Usage
  const deviceMap = new Map<string, number>();
  sessions.forEach((s) => deviceMap.set(s.device || 'Web', (deviceMap.get(s.device || 'Web') || 0) + 1));
  const deviceItems: BarBucket[] = Array.from(deviceMap.entries()).map(([label, value], i) => ({
    label,
    value,
    color: ['#2ECC71', '#00B8D9', '#6366F1'][i % 3],
  }));

  // 6. Browser Usage
  const browserMap = new Map<string, number>();
  sessions.forEach((s) =>
    browserMap.set(s.browser || 'Unknown', (browserMap.get(s.browser || 'Unknown') || 0) + 1)
  );
  const browserItems: BarBucket[] = Array.from(browserMap.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([label, value], i) => ({
      label,
      value,
      color: ['#00B8D9', '#2ECC71', '#3B82F6', '#F59E0B', '#EC4899'][i % 5],
    }));

  // 7. Country Distribution
  const countryMap = new Map<string, number>();
  sessions.forEach((s) =>
    countryMap.set(
      s.country || 'Direct / Local',
      (countryMap.get(s.country || 'Direct / Local') || 0) + 1
    )
  );
  const countryItems: BarBucket[] = Array.from(countryMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([label, value], i) => ({
      label,
      value,
      color: ['#10B981', '#0EA5E9', '#8B5CF6', '#F59E0B', '#EF4444', '#64748B'][i % 6],
    }));

  // 8. User Retention (Users returning >= X days after registration)
  const totalUsers = Math.max(1, users.length);
  const retained1d = users.filter((u) => u.lastSeenMs - u.createdAtMs >= DAY || u.isOnline).length;
  const retained7d = users.filter((u) => u.lastSeenMs - u.createdAtMs >= 7 * DAY).length;
  const retained30d = users.filter((u) => u.lastSeenMs - u.createdAtMs >= 30 * DAY).length;
  const verifiedRetained = users.filter((u) => u.emailVerified && u.profileSetupCompleted).length;

  const retentionItems: BarBucket[] = [
    { label: 'Onboarding Completed', value: verifiedRetained, color: '#2ECC71' },
    { label: 'Day 1+ Active / Live', value: retained1d, color: '#00B8D9' },
    { label: 'Day 7+ Retained', value: retained7d, color: '#6366F1' },
    { label: 'Day 30+ Retained', value: retained30d, color: '#14B8A6' },
  ];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <TimeSeriesSvgCard
          title="User Registrations"
          subtitle="Last 14 days"
          series={regSeries}
          accentColor="#2ECC71"
        />
        <TimeSeriesSvgCard
          title="Daily Active Users (DAU)"
          subtitle="Unique active users per day"
          series={dauSeries}
          accentColor="#00B8D9"
        />
        <TimeSeriesSvgCard
          title="Monthly Active Users (MAU)"
          subtitle="Rolling 6-month activity"
          series={mauSeries}
          accentColor="#6366F1"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        <HorizontalBreakdownCard
          title="Login Methods"
          subtitle="Auth provider split"
          items={providerItems}
        />
        <HorizontalBreakdownCard
          title="Device Usage"
          subtitle={`${sessions.length} tracked sessions`}
          items={deviceItems}
        />
        <HorizontalBreakdownCard
          title="Browser Usage"
          subtitle="Client user-agent breakdown"
          items={browserItems}
        />
        <HorizontalBreakdownCard
          title="Country Distribution"
          subtitle="Session origin regions"
          items={countryItems}
        />
        <HorizontalBreakdownCard
          title="User Retention Cohorts"
          subtitle={`Out of ${totalUsers} accounts`}
          items={retentionItems}
        />
      </div>
    </div>
  );
};
