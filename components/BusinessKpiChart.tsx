import React, { useContext, useEffect, useState } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Bar, ComposedChart } from 'recharts';
import { ThemeContext } from '../contexts/ThemeContext';
import { DollarSignIcon } from './icons';
import * as api from '../services/apiService';

export const BusinessKpiChart: React.FC = () => {
  const { theme } = useContext(ThemeContext);
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadData = async () => {
      try {
        const result = await api.fetchBusinessKpis();
        if (result && result.trends) {
          setData(result.trends);
        }
      } catch (e) {
        console.error("Failed to load KPI data", e);
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, []);

  const gridColor = theme === 'dark' ? '#374151' : '#e5e7eb';
  const textColor = theme === 'dark' ? '#d1d5db' : '#374151';

  if (loading) {
    return <div className="h-80 flex items-center justify-center text-gray-500">Loading metrics...</div>;
  }

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700">
      <div className="p-4 border-b border-gray-200 dark:border-gray-700">
        <h3 className="text-lg font-semibold flex items-center justify-between w-full">
          <div className="flex items-center">
            <DollarSignIcon className="mr-2 text-primary-500" />
            Business KPI Correlation
          </div>
          {/* Real Data Badge */}
          <span className="text-xs font-medium px-2 py-1 bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-500 rounded-full">
            Live Metrics
          </span>
        </h3>
      </div>
      <div className="p-4 h-80">
        <ResponsiveContainer width="100%" height="100%" minHeight={300}>
          <ComposedChart data={data} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
            <XAxis dataKey="month" stroke={textColor} fontSize={12} tickLine={false} axisLine={false} />
            <YAxis yAxisId="left" stroke={textColor} fontSize={12} tickLine={false} axisLine={false} tickFormatter={(value) => `$${(value / 1000).toFixed(0)}k`} />
            <YAxis yAxisId="right" orientation="right" stroke={textColor} fontSize={12} tickLine={false} axisLine={false} unit="%" domain={[0, 100]} />
            <Tooltip
              contentStyle={{
                backgroundColor: theme === 'dark' ? '#1f2937' : '#ffffff',
                border: '1px solid',
                borderColor: theme === 'dark' ? '#374151' : '#e5e7eb',
                borderRadius: '0.5rem',
                fontSize: '0.875rem'
              }}
              labelStyle={{ color: textColor }}
              formatter={(value: number, name: string) => name === 'Revenue' ? `$${value.toLocaleString()}` : value}
            />
            <Legend wrapperStyle={{ fontSize: "12px" }} />
            <Bar yAxisId="left" dataKey="revenue" name="Revenue Protected" barSize={20} fill="#10b981" />
            <Line yAxisId="right" type="monotone" dataKey="securityScore" name="Security Score" stroke="#3b82f6" strokeWidth={2} dot={{ r: 2 }} />
            <Line yAxisId="right" type="monotone" dataKey="uptime" name="Uptime %" stroke="#8b5cf6" strokeWidth={2} dot={{ r: 2 }} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
