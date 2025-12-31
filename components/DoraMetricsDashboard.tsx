import React, { useContext } from 'react';
import { DoraMetrics } from '../types';
import { GaugeIcon, GitPullRequestDraftIcon, ClockIcon, AlertTriangleIcon, RefreshCwIcon } from './icons';
import { BarChart, Bar, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { ThemeContext } from '../contexts/ThemeContext';

interface DoraMetricsDashboardProps {
    metrics: DoraMetrics[];
}

const StatCard: React.FC<{ title: string; value: string; icon: React.ReactNode; }> = ({ title, value, icon }) => (
    <div className="bg-white dark:bg-gray-800 p-4 rounded-lg shadow-md flex items-center">
        <div className="p-3 bg-primary-100 dark:bg-primary-900/50 rounded-full mr-4 text-primary-500 dark:text-primary-400">
            {icon}
        </div>
        <div>
            <p className="text-sm text-gray-500 dark:text-gray-400">{title}</p>
            <p className="text-2xl font-bold">{value}</p>
        </div>
    </div>
);


export const DoraMetricsDashboard: React.FC<DoraMetricsDashboardProps> = ({ metrics }) => {
    const { theme } = useContext(ThemeContext);
    const gridColor = theme === 'dark' ? '#374151' : '#e5e7eb';
    const textColor = theme === 'dark' ? '#d1d5db' : '#374151';

    // FIX: Provide a default object to avoid accessing properties on `{}` if metrics array is empty.
    const latestMetrics: DoraMetrics = metrics[metrics.length - 1] || {
        tenantId: '',
        date: '',
        deploymentFrequency: 0,
        leadTimeForChanges: 0,
        changeFailureRate: 0,
        meanTimeToRecovery: 0,
    };

    return (
        <div className="container mx-auto">
            <h2 className="text-2xl font-semibold text-gray-800 dark:text-white mb-2">DORA Metrics</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">Measure and improve your DevOps performance with industry-standard metrics.</p>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6 mb-6">
                <StatCard title="Deployment Frequency" value={`${latestMetrics.deploymentFrequency}/day`} icon={<GitPullRequestDraftIcon size={24} />} />
                <StatCard title="Lead Time for Changes" value={`${latestMetrics.leadTimeForChanges} hrs`} icon={<ClockIcon size={24} />} />
                <StatCard title="Change Failure Rate" value={`${latestMetrics.changeFailureRate}%`} icon={<AlertTriangleIcon size={24} />} />
                <StatCard title="Mean Time to Recovery" value={`${latestMetrics.meanTimeToRecovery} hrs`} icon={<RefreshCwIcon size={24} />} />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white dark:bg-gray-800 p-4 rounded-lg shadow-md">
                    <h3 className="text-md font-semibold mb-4 text-gray-800 dark:text-white">Deployment Frequency & Lead Time</h3>
                    <div className="h-64">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={metrics}>
                                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                                <XAxis dataKey="date" stroke={textColor} fontSize={12} />
                                <YAxis yAxisId="left" stroke={textColor} fontSize={12} label={{ value: 'Deployments/Day', angle: -90, position: 'insideLeft', fill: textColor, fontSize: 10, dx: -5 }} />
                                <YAxis yAxisId="right" orientation="right" stroke={textColor} fontSize={12} label={{ value: 'Hours', angle: 90, position: 'insideRight', fill: textColor, fontSize: 10, dx: 5 }} />
                                <Tooltip contentStyle={{ backgroundColor: theme === 'dark' ? '#1f2937' : '#ffffff' }} />
                                <Legend wrapperStyle={{fontSize: "12px"}}/>
                                <Bar yAxisId="left" dataKey="deploymentFrequency" name="Deploy/Day" fill="#8884d8" />
                                <Bar yAxisId="right" dataKey="leadTimeForChanges" name="Lead Time (hrs)" fill="#82ca9d" />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>
                 <div className="bg-white dark:bg-gray-800 p-4 rounded-lg shadow-md">
                    <h3 className="text-md font-semibold mb-4 text-gray-800 dark:text-white">Stability Metrics</h3>
                    <div className="h-64">
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={metrics}>
                                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                                <XAxis dataKey="date" stroke={textColor} fontSize={12} />
                                <YAxis stroke={textColor} fontSize={12} />
                                <Tooltip contentStyle={{ backgroundColor: theme === 'dark' ? '#1f2937' : '#ffffff' }} />
                                <Legend wrapperStyle={{fontSize: "12px"}}/>
                                <Area type="monotone" dataKey="changeFailureRate" name="Failure Rate (%)" stroke="#ffc658" fill="#ffc658" fillOpacity={0.3} />
                                <Area type="monotone" dataKey="meanTimeToRecovery" name="MTTR (hrs)" stroke="#ff7300" fill="#ff7300" fillOpacity={0.3} />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                </div>
            </div>
        </div>
    );
};