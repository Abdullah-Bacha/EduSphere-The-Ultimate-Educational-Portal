"use client";

import { useEffect, useState } from "react";
import {
    LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend,
} from "recharts";
import Panel from "@/app/components/ui/Panel";
import { chartColors, tooltipStyles } from "@/app/components/dashboard/chartPalette";

const series = [
    { key: "students", label: "New students", color: chartColors.students },
    { key: "teachers", label: "New teachers", color: chartColors.teachers },
    { key: "courses", label: "New courses", color: chartColors.courses },
    { key: "certificates", label: "Certificates", color: chartColors.certificates },
];

export default function AdminTrendsChart() {
    const [data, setData] = useState([]);
    const [status, setStatus] = useState("loading"); // loading | ready | error

    useEffect(() => {
        fetch("/api/admin/trends", { cache: "no-store" })
            .then((r) => r.json())
            .then((d) => {
                if (!d.success) throw new Error(d.message);
                setData(d.result.trend);
                setStatus("ready");
            })
            .catch(() => setStatus("error"));
    }, []);

    return (
        <Panel title="Growth over time" description="New students, teachers, courses and certificates, last 6 months.">
            <div className="h-72">
                {status === "loading" && (
                    <div className="h-full animate-pulse rounded-[var(--radius-md)] bg-[var(--bg-main)]" aria-label="Loading trend data" />
                )}

                {status === "error" && (
                    <div className="flex h-full flex-col items-center justify-center gap-1 text-center">
                        <p className="text-sm font-medium text-[var(--text-primary)]">Couldn&apos;t load the trend</p>
                        <p className="text-sm text-[var(--text-secondary)]">Refresh the page to try again.</p>
                    </div>
                )}

                {status === "ready" && (
                    <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                            <CartesianGrid stroke={chartColors.grid} strokeDasharray="4 4" vertical={false} />
                            <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: chartColors.axis, fontSize: 12 }} />
                            <YAxis axisLine={false} tickLine={false} tick={{ fill: chartColors.axis, fontSize: 12 }} allowDecimals={false} />
                            <Tooltip {...tooltipStyles} />
                            <Legend wrapperStyle={{ fontSize: 12, color: chartColors.axis }} />
                            {series.map((s) => (
                                <Line
                                    key={s.key}
                                    type="monotone"
                                    dataKey={s.key}
                                    name={s.label}
                                    stroke={s.color}
                                    strokeWidth={2}
                                    dot={{ r: 3, fill: s.color, strokeWidth: 0 }}
                                    activeDot={{ r: 5 }}
                                />
                            ))}
                        </LineChart>
                    </ResponsiveContainer>
                )}
            </div>
        </Panel>
    );
}
