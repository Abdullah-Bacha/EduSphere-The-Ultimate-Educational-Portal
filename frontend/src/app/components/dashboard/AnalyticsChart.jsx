"use client";

import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Cell, LabelList } from "recharts";
import Panel from "@/app/components/ui/Panel";
import { chartColors, tooltipStyles } from "@/app/components/dashboard/chartPalette";

// data: [{ name, value, key }] where key selects the colour in chartColors
export default function AnalyticsChart({ data }) {
    const hasData = data.some((item) => item.value > 0);

    return (
        <Panel
            title="Platform snapshot"
            description="Totals across students, teachers, courses and content."
        >
            {hasData ? (
                <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={data} margin={{ top: 16, right: 8, left: -12, bottom: 0 }}>
                            <CartesianGrid stroke={chartColors.grid} strokeDasharray="4 4" vertical={false} />
                            <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: chartColors.axis, fontSize: 12 }} />
                            <YAxis axisLine={false} tickLine={false} tick={{ fill: chartColors.axis, fontSize: 12 }} allowDecimals={false} />
                            <Tooltip {...tooltipStyles} />
                            <Bar dataKey="value" radius={[8, 8, 0, 0]} maxBarSize={44}>
                                {data.map((entry) => (
                                    <Cell key={entry.name} fill={chartColors[entry.key] || chartColors.courses} />
                                ))}
                                <LabelList dataKey="value" position="top" fill={chartColors.axis} fontSize={12} fontWeight={600} />
                            </Bar>
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            ) : (
                <div className="flex h-72 flex-col items-center justify-center gap-1 text-center">
                    <p className="text-sm font-medium text-[var(--text-primary)]">No data yet</p>
                    <p className="text-sm text-[var(--text-secondary)]">Totals appear here once students, teachers or courses are added.</p>
                </div>
            )}
        </Panel>
    );
}
