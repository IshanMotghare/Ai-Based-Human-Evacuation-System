"use client"

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
} from "recharts"

interface SensorChartProps {
  data: { time: string; value: number }[]
  title: string
  unit: string
  threshold: number
  color: string
}

export function SensorChart({ data, title, unit, threshold, color }: SensorChartProps) {
  const currentValue = data.length > 0 ? data[data.length - 1].value : 0

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-border bg-card p-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs text-muted-foreground">{title}</p>
          <p className="font-mono text-xl font-bold text-foreground">
            {currentValue}
            <span className="ml-1 text-xs text-muted-foreground">{unit}</span>
          </p>
        </div>
        <div className={`rounded-md px-2 py-1 text-[10px] font-semibold uppercase ${
          currentValue >= threshold ? "bg-danger/20 text-danger" : "bg-warning/20 text-warning"
        }`}>
          {currentValue >= threshold ? "Critical" : "Elevated"}
        </div>
      </div>
      <div className="h-32">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(220, 15%, 18%)" />
            <XAxis
              dataKey="time"
              tick={{ fill: "hsl(215, 15%, 55%)", fontSize: 10 }}
              stroke="hsl(220, 15%, 18%)"
            />
            <YAxis
              tick={{ fill: "hsl(215, 15%, 55%)", fontSize: 10 }}
              stroke="hsl(220, 15%, 18%)"
            />
            <Tooltip
              contentStyle={{
                backgroundColor: "hsl(220, 18%, 10%)",
                border: "1px solid hsl(220, 15%, 18%)",
                borderRadius: "6px",
                color: "hsl(210, 20%, 95%)",
                fontSize: "12px",
              }}
            />
            <Line
              type="monotone"
              dataKey="value"
              stroke={color}
              strokeWidth={2}
              dot={{ fill: color, r: 3 }}
              activeDot={{ r: 5 }}
              isAnimationActive={true}
              animationDuration={500}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
        <div className="h-px flex-1 bg-danger/30" style={{ borderTop: `1px dashed ${color}` }} />
        <span>Threshold: {threshold} {unit}</span>
      </div>
    </div>
  )
}
