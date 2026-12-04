import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

type ChartValue = string | number;

export type DashboardChartPoint = {
  label: string;
  [key: string]: ChartValue;
};

export type DashboardChartSeries = {
  key: string;
  label: string;
  color: string;
  stackId?: string;
};

export function DashboardChartLegend({ series }: { series: DashboardChartSeries[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-m3-secondary">
      {series.map((item) => (
        <li key={item.key} className="inline-flex items-center gap-1.5">
          <span
            className="h-2 w-2 rounded-sm"
            style={{ backgroundColor: item.color }}
            aria-hidden="true"
          />
          {item.label}
        </li>
      ))}
    </ul>
  );
}

const axisProps = {
  axisLine: false,
  tickLine: false,
  tick: { fill: "var(--m3-secondary)", fontSize: 11 },
};

const tooltipStyle = {
  backgroundColor: "var(--m3-card)",
  border: "1px solid var(--m3-border)",
  borderRadius: 10,
  color: "var(--m3-text)",
  fontSize: 12,
};

export function DashboardAreaChart({
  data,
  series,
  height = 180,
  valueFormatter,
}: {
  data: DashboardChartPoint[];
  series: DashboardChartSeries[];
  height?: number;
  valueFormatter?: (value: number) => string;
}) {
  return (
    <div className="min-w-0" role="img" aria-label={series.map((item) => item.label).join(", ")}>
      <ResponsiveContainer width="100%" height={height}>
        <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
          <defs>
            {series.map((item) => (
              <linearGradient
                key={item.key}
                id={`dashboard-area-${item.key}`}
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop offset="0%" stopColor={item.color} stopOpacity={0.24} />
                <stop offset="95%" stopColor={item.color} stopOpacity={0.01} />
              </linearGradient>
            ))}
          </defs>
          <CartesianGrid vertical={false} stroke="var(--m3-border)" strokeDasharray="3 5" />
          <XAxis dataKey="label" {...axisProps} />
          <YAxis allowDecimals={false} width={34} {...axisProps} />
          <Tooltip
            contentStyle={tooltipStyle}
            labelStyle={{ color: "var(--m3-text)", fontWeight: 600 }}
            formatter={(value) => (valueFormatter ? valueFormatter(Number(value)) : value)}
          />
          {series.map((item) => (
            <Area
              key={item.key}
              type="monotone"
              dataKey={item.key}
              name={item.label}
              stroke={item.color}
              strokeWidth={2.5}
              fill={`url(#dashboard-area-${item.key})`}
              activeDot={{ r: 4, strokeWidth: 0 }}
            />
          ))}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function DashboardBarChart({
  data,
  series,
  height = 180,
  layout = "horizontal",
}: {
  data: DashboardChartPoint[];
  series: DashboardChartSeries[];
  height?: number;
  layout?: "horizontal" | "vertical";
}) {
  return (
    <div className="min-w-0" role="img" aria-label={series.map((item) => item.label).join(", ")}>
      <ResponsiveContainer width="100%" height={height}>
        <BarChart
          data={data}
          layout={layout}
          margin={
            layout === "vertical"
              ? { top: 8, right: 12, bottom: 0, left: 0 }
              : { top: 8, right: 8, bottom: 0, left: -20 }
          }
        >
          <CartesianGrid
            vertical={layout === "vertical"}
            horizontal={layout !== "vertical"}
            stroke="var(--m3-border)"
            strokeDasharray="3 5"
          />
          {layout === "vertical" ? (
            <>
              <XAxis type="number" allowDecimals={false} {...axisProps} />
              <YAxis type="category" dataKey="label" width={86} {...axisProps} />
            </>
          ) : (
            <>
              <XAxis dataKey="label" {...axisProps} />
              <YAxis allowDecimals={false} width={34} {...axisProps} />
            </>
          )}
          <Tooltip
            contentStyle={tooltipStyle}
            labelStyle={{ color: "var(--m3-text)", fontWeight: 600 }}
          />
          {series.map((item) => (
            <Bar
              key={item.key}
              dataKey={item.key}
              name={item.label}
              fill={item.color}
              stackId={item.stackId}
              radius={layout === "vertical" ? [0, 4, 4, 0] : [4, 4, 0, 0]}
              maxBarSize={24}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function DashboardDonutChart({
  data,
  height = 180,
}: {
  data: Array<{ label: string; value: number; color: string }>;
  height?: number;
}) {
  return (
    <div
      className="min-w-0"
      role="img"
      aria-label={data.map((item) => `${item.label}: ${item.value}`).join(", ")}
    >
      <ResponsiveContainer width="100%" height={height}>
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="label"
            innerRadius="62%"
            outerRadius="88%"
            paddingAngle={3}
            stroke="var(--m3-card)"
            strokeWidth={2}
          >
            {data.map((entry) => (
              <Cell key={entry.label} fill={entry.color} />
            ))}
          </Pie>
          <Tooltip
            contentStyle={tooltipStyle}
            labelStyle={{ color: "var(--m3-text)", fontWeight: 600 }}
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
