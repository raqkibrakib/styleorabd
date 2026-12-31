'use client';

import React from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export interface SeoTrafficPoint {
  date: string;
  label: string;
  pageViews: number;
  productViews: number;
  uniqueVisitors: number;
  orders: number;
}

export function AdminSeoTrafficChart({
  data,
  viewsLabel,
  productViewsLabel,
}: {
  data: SeoTrafficPoint[];
  viewsLabel: string;
  productViewsLabel: string;
}) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
        <defs>
          <linearGradient id="seoPageViewsFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#D70F64" stopOpacity={0.28} />
            <stop offset="95%" stopColor="#D70F64" stopOpacity={0.02} />
          </linearGradient>
          <linearGradient id="seoProductViewsFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#0284C7" stopOpacity={0.22} />
            <stop offset="95%" stopColor="#0284C7" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#F1DCE6" />
        <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} tickLine={false} axisLine={false} />
        <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} tickLine={false} axisLine={false} />
        <Tooltip
          contentStyle={{
            borderRadius: '14px',
            borderColor: '#F1DCE6',
            fontSize: '12px',
            boxShadow: '0 8px 24px rgba(17, 24, 39, 0.08)',
          }}
        />
        <Area
          type="monotone"
          dataKey="pageViews"
          name={viewsLabel}
          stroke="#D70F64"
          strokeWidth={2.5}
          fillOpacity={1}
          fill="url(#seoPageViewsFill)"
        />
        <Area
          type="monotone"
          dataKey="productViews"
          name={productViewsLabel}
          stroke="#0284C7"
          strokeWidth={2}
          fillOpacity={1}
          fill="url(#seoProductViewsFill)"
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
