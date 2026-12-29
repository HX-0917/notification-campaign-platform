interface TooltipEntry {
  name?: string | number;
  value?: string | number;
  color?: string;
  dataKey?: string | number;
  payload?: { dateLabel?: string };
}

export function ChartTooltip({ active, payload, label }: {
  active?: boolean;
  payload?: readonly TooltipEntry[];
  label?: string | number;
}) {
  if (!active || !payload?.length) return null;
  return <div className="chart-tooltip" role="status">
    <p className="mb-2 font-semibold">{payload[0].payload?.dateLabel ?? label}</p>
    {payload.map((entry) => <div key={String(entry.dataKey ?? entry.name)} className="flex items-center justify-between gap-5">
      <span className="flex items-center gap-2 text-[#667085]">
        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: entry.color }} />{entry.name}
      </span>
      <span className="font-semibold tabular-nums">
        {typeof entry.value === 'number' ? entry.value.toLocaleString() : entry.value}
        {entry.dataKey === 'deliveryRatePct' ? '%' : ''}
      </span>
    </div>)}
  </div>;
}
