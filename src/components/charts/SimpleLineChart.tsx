export function SimpleLineChart({
  data,
  valuePrefix = "₹",
  height = 200,
}: {
  data: { label: string; value: number }[];
  valuePrefix?: string;
  height?: number;
}) {
  if (data.length === 0) {
    return (
      <div className="h-44 flex items-center justify-center text-sm text-[#94A3B8] border border-dashed border-[#1E293B] rounded-xl">
        No activity recorded in this period.
      </div>
    );
  }

  const width = 680;
  const padX = 28;
  const padY = 20;
  const maxVal = Math.max(...data.map((d) => d.value), 1);

  const points = data.map((d, i) => {
    const x =
      data.length === 1
        ? width / 2
        : padX + (i / (data.length - 1)) * (width - padX * 2);
    const y =
      height - padY - (d.value / maxVal) * (height - padY * 2);
    return { x, y, ...d };
  });

  const polyline = points.map((p) => `${p.x},${p.y}`).join(" ");
  const area = `${points[0].x},${height - padY} ${polyline} ${points[points.length - 1].x},${height - padY}`;

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-48 min-w-[320px]"
        role="img"
        aria-label="Trend analytics chart"
      >
        <defs>
          <linearGradient id="vaultoraChartGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#3B82F6" stopOpacity="0.0" />
          </linearGradient>
        </defs>
        <line
          x1={padX}
          y1={height - padY}
          x2={width - padX}
          y2={height - padY}
          stroke="#1E293B"
          strokeWidth="1"
        />
        <line
          x1={padX}
          y1={padY}
          x2={width - padX}
          y2={padY}
          stroke="#1E293B"
          strokeDasharray="4 4"
          strokeWidth="1"
        />
        <polygon points={area} fill="url(#vaultoraChartGrad)" />
        <polyline
          fill="none"
          stroke="#3B82F6"
          strokeWidth="2.5"
          strokeLinejoin="round"
          strokeLinecap="round"
          points={polyline}
        />
        {points.map((p) => (
          <g key={p.label}>
            <circle cx={p.x} cy={p.y} r="3.5" fill="#60A5FA" />
            <title>{`${p.label}: ${valuePrefix}${p.value.toLocaleString("en-IN")}`}</title>
          </g>
        ))}
      </svg>
      <div className="flex justify-between text-[11px] text-[#64748B] px-2 pt-1">
        <span>{data[0]?.label}</span>
        {data.length > 2 && <span>{data[Math.floor(data.length / 2)]?.label}</span>}
        <span>{data[data.length - 1]?.label}</span>
      </div>
    </div>
  );
}
