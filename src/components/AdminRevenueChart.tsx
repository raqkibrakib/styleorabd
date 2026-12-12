'use client';

import React from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';

export function AdminRevenueChart({
  data,
  seriesName,
}: {
  data: Array<{ month: string; revenue: number; orders: number }>;
  seriesName: string;
}) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data}>
        <CartesianGrid strokeDasharray="3 3" stroke="#F1DCE6" />
        <XAxis dataKey="month" tick={{ fontSize: 12 }} />
        <YAxis tick={{ fontSize: 12 }} />
        <Tooltip />
        <Bar dataKey="revenue" fill="#D70F64" radius={[8, 8, 0, 0]} name={seriesName} />
      </BarChart>
    </ResponsiveContainer>
  );
}
