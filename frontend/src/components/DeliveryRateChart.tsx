import { useId, useRef, useState } from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, XAxis, YAxis } from 'recharts';
import type { DeliveryRatePoint } from '../types/campaign';

const LEFT = 48;
const RIGHT = 16;
const TOP = 8;
const HEIGHT = 224;
const X_AXIS = 30;

/** The line joins recorded buckets. Values between buckets are visual estimates. */
export function DeliveryRateChart({ points }: { points: DeliveryRatePoint[] }) {
  const container = useRef<HTMLDivElement>(null);
  const gradientId = useId().replace(/:/g, '');
  const [position, setPosition] = useState<number | null>(null);
  const [width, setWidth] = useState(0);
  const last = Math.max(0, points.length - 1);
  // Older API responses have no epoch field. Preserve their order as a fallback.
  const hasTimes = points.length > 1 && points.every((point, i) =>
    Number.isFinite(point.bucketEpochSeconds) && (i === 0 || point.bucketEpochSeconds! > points[i - 1].bucketEpochSeconds!));
  const chartPoints = points.map((point, i) => ({ ...point, plotX: hasTimes ? point.bucketEpochSeconds! : i }));
  const firstX = chartPoints[0]?.plotX ?? 0;
  const span = (chartPoints[last]?.plotX ?? 0) - firstX;
  const offsets = chartPoints.map(point => span ? (point.plotX - firstX) / span : 0);
  const update = (fraction: number) => {
    setWidth(container.current?.clientWidth ?? 0);
    setPosition(Math.max(0, Math.min(last, fraction)));
  };
  const pointerPosition = (event: React.PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const plotWidth = Math.max(1, rect.width - LEFT - RIGHT);
    update(last ? ((event.clientX - rect.left - LEFT) / plotWidth) * last : 0);
  };
  const cursor = position === null || !last ? 0 : Math.max(0, Math.min(1, position / last));
  const nextIndex = offsets.findIndex(offset => offset >= cursor);
  const end = nextIndex < 0 ? last : nextIndex;
  const start = end > 0 && offsets[end] > cursor ? end - 1 : end;
  const distance = (offsets[end] ?? 0) - (offsets[start] ?? 0);
  const fraction = distance ? (cursor - offsets[start]) / distance : 0;
  const a = points[start];
  const b = points[end];
  const rate = a && b ? a.deliveryRatePct + (b.deliveryRatePct - a.deliveryRatePct) * fraction : 0;
  const interpolated = fraction > 0.001 && fraction < 0.999;
  const x = last ? LEFT + (width - LEFT - RIGHT) * cursor : (LEFT + width - RIGHT) / 2;
  const y = TOP + (HEIGHT - TOP - X_AXIS) * (1 - Math.max(0, Math.min(100, rate)) / 100);

  if (!points.length) return null;
  return <div ref={container} className="relative h-56 w-full rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-500"
    tabIndex={0} role="group" aria-label="Delivery rate chart. Use left and right arrow keys to inspect the line."
    onPointerMove={pointerPosition} onPointerDown={pointerPosition}
    onPointerLeave={() => setPosition(null)}
    onFocus={() => update(0)} onBlur={() => setPosition(null)}
    onKeyDown={(event) => {
      if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
        event.preventDefault();
        const step = last / 100;
        update(event.key === 'Home' ? 0 : event.key === 'End' ? last :
          (position ?? 0) + (event.key === 'ArrowRight' ? step : -step));
      }
    }}>
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={chartPoints} margin={{ top: TOP, right: RIGHT, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#6c4cf6" stopOpacity={0.22} />
            <stop offset="95%" stopColor="#6c4cf6" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="#e2e8f0" />
        <XAxis dataKey="plotX" type="number" domain={last ? ['dataMin', 'dataMax'] : [-1, 1]}
          ticks={chartPoints.map(point => point.plotX)}
          tickFormatter={(value: number) => chartPoints.find(point => point.plotX === value)?.timeLabel ?? ''}
          height={X_AXIS} padding={{ left: 0, right: 0 }}
          tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
        <YAxis width={LEFT} domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }}
          axisLine={false} tickLine={false} unit="%" />
        <Area type="linear" dataKey="deliveryRatePct" stroke="#6c4cf6" strokeWidth={2.25}
          dot={{ r: 3, fill: '#6c4cf6' }} fill={`url(#${gradientId})`} isAnimationActive={false} />
      </AreaChart>
    </ResponsiveContainer>
    {position !== null && width > 0 && <div className="pointer-events-none absolute inset-0">
      <span className="absolute border-l border-dashed border-violet-400" style={{ left: x, top: TOP, height: HEIGHT - TOP - X_AXIS }} />
      <span className="absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-violet-600 shadow" style={{ left: x, top: y }} />
      <div className="chart-tooltip absolute top-2 min-w-[170px]" style={{ left: Math.max(0, Math.min(x + 12, width - 200)) }}>
        <p className="text-xs font-medium text-[#667085]">
          {interpolated ? `${a.timeLabel} – ${b.timeLabel}` : (fraction >= 0.999 ? b.timeLabel : a.timeLabel)}
        </p>
        <p className="mt-1 font-semibold tabular-nums">Delivery rate {rate.toFixed(1)}%</p>
        <p className="text-xs text-[#667085]">{interpolated ? 'Interpolated value' : 'Recorded interval'}</p>
      </div>
    </div>}
  </div>;
}
