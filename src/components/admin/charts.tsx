"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useHydrated } from "@/hooks/use-hydrated";

/** Single-series bar chart: brand teal, thin rounded bars, hairline grid, hover tooltip, table view. */
export function ColumnChart({
  data,
  xKey,
  yKey,
  label,
  money = false,
  height = 220,
  horizontal = false,
}: {
  data: Record<string, string | number>[];
  xKey: string;
  yKey: string;
  /** what one value means, e.g. "appointments" */
  label: string;
  money?: boolean;
  height?: number;
  horizontal?: boolean;
}) {
  const hydrated = useHydrated();
  const fmt = (v: number) =>
    money ? `Rs ${Math.round(v).toLocaleString("en-PK")}` : Math.round(v).toLocaleString("en-PK");
  const tick = (v: number) => (money && v >= 1000 ? `${Math.round(v / 1000)}K` : String(v));
  const total = data.reduce((s, d) => s + Number(d[yKey] ?? 0), 0);

  return (
    <figure>
      <div style={{ height }} className="w-full">
        {hydrated && total > 0 ? (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data}
              layout={horizontal ? "vertical" : "horizontal"}
              margin={{ top: 4, right: 12, bottom: 0, left: horizontal ? 8 : -12 }}
            >
              <CartesianGrid stroke="#eadfd4" strokeWidth={1} vertical={horizontal} horizontal={!horizontal} />
              {horizontal ? (
                <>
                  <XAxis
                    type="number"
                    tickFormatter={tick}
                    tick={{ fontSize: 12, fill: "#4e6463" }}
                    axisLine={false}
                    tickLine={false}
                    allowDecimals={false}
                  />
                  <YAxis
                    type="category"
                    dataKey={xKey}
                    width={130}
                    tick={{ fontSize: 12, fill: "#33504e" }}
                    axisLine={false}
                    tickLine={false}
                  />
                </>
              ) : (
                <>
                  <XAxis
                    dataKey={xKey}
                    tick={{ fontSize: 11, fill: "#4e6463" }}
                    axisLine={{ stroke: "#eadfd4" }}
                    tickLine={false}
                    minTickGap={16}
                  />
                  <YAxis
                    tickFormatter={tick}
                    tick={{ fontSize: 12, fill: "#4e6463" }}
                    axisLine={false}
                    tickLine={false}
                    allowDecimals={false}
                    width={44}
                  />
                </>
              )}
              <Tooltip
                cursor={{ fill: "rgba(11,110,105,0.06)" }}
                formatter={(v) => [fmt(Number(v)), label]}
                contentStyle={{ borderRadius: 12, border: "1px solid #eadfd4", fontSize: 13 }}
              />
              <Bar
                isAnimationActive={false}
                dataKey={yKey}
                fill="#0b6e69"
                radius={horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0]}
                maxBarSize={24}
              />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <div className="grid h-full place-items-center rounded-control bg-apricot-50 text-sm text-ink-600">
            {total > 0 ? "Loading chart…" : "No data in this period yet."}
          </div>
        )}
      </div>
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer text-ink-600 hover:text-ink-900">Show as a table</summary>
        <table className="mt-2 w-full text-left">
          <thead className="text-ink-600">
            <tr>
              <th scope="col" className="py-1 font-semibold">
                {horizontal ? "Item" : "Date"}
              </th>
              <th scope="col" className="py-1 text-right font-semibold capitalize">
                {label}
              </th>
            </tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={String(d[xKey])} className="border-t border-line">
                <td className="py-1">{d[xKey]}</td>
                <td className="py-1 text-right tabular-nums">{fmt(Number(d[yKey] ?? 0))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
