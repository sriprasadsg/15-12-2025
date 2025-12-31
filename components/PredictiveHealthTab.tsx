import React from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts';
import { LightbulbIcon, TrendingUpIcon, AlertTriangleIcon } from './icons';

interface PredictiveHealthTabProps {
    data?: {
        current_score: number;
        predictions: Array<{
            timestamp: string;
            cpu_prediction: number;
            memory_prediction: number;
            health_score: number;
        }>;
        warnings: string[];
    };
}

export const PredictiveHealthTab: React.FC<PredictiveHealthTabProps> = ({ data }) => {
    if (!data || !data.predictions || data.predictions.length === 0) {
        return (
            <div className="text-center py-12">
                <LightbulbIcon size={64} className="mx-auto mb-4 text-gray-400 dark:text-gray-600" />
                <h3 className="text-lg font-semibold text-gray-700 dark:text-gray-300 mb-2">Predictive Health Analytics</h3>
                <p className="text-gray-500 dark:text-gray-400 mb-4 max-w-md mx-auto">
                    AI-powered predictions will analyze historical metrics to forecast resource usage and identify potential issues before they occur.
                </p>
                <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4 max-w-lg mx-auto text-left">
                    <p className="text-sm text-blue-900 dark:text-blue-200 font-medium mb-2">📊 Requirements for predictions:</p>
                    <ul className="text-sm text-blue-800 dark:text-blue-300 space-y-1 list-disc list-inside">
                        <li>Agent must collect metrics for at least 24 hours</li>
                        <li>Metrics collection service must be running</li>
                        <li>Sufficient historical data points required (minimum 50 samples)</li>
                    </ul>
                </div>
                <div className="mt-6 max-w-lg mx-auto">
                    <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg p-4">
                        <p className="text-sm text-green-900 dark:text-green-200 font-medium mb-2">✨ Available Predictions:</p>
                        <ul className="text-sm text-green-800 dark:text-green-300 space-y-1">
                            <li>• 24-hour CPU usage forecast</li>
                            <li>• Memory consumption trends</li>
                            <li>• Health score degradation warnings</li>
                            <li>• Resource bottleneck detection</li>
                        </ul>
                    </div>
                </div>
            </div>
        );
    }

    const getScoreColor = (score: number) => {
        if (score >= 80) return 'text-green-600 dark:text-green-400';
        if (score >= 60) return 'text-yellow-600 dark:text-yellow-400';
        return 'text-red-600 dark:text-red-400';
    };

    return (
        <div className="space-y-6">
            <div className="bg-gradient-to-br from-blue-50 to-purple-50 dark:from-blue-900/20 dark:to-purple-900/20 rounded-lg p-6 border border-blue-200 dark:border-blue-700">
                <div className="flex items-center justify-between">
                    <div>
                        <h3 className="text-sm font-medium text-gray-600 dark:text-gray-400 mb-2">Current Health Score</h3>
                        <div className={`text-6xl font-bold ${getScoreColor(data.current_score)}`}>
                            {data.current_score}
                        </div>
                        <p className="text-sm text-gray-600 dark:text-gray-400 mt-2">
                            {data.current_score >= 80 ? 'Excellent' : data.current_score >= 60 ? 'Good' : 'Needs Attention'}
                        </p>
                    </div>
                    <LightbulbIcon size={64} className="text-yellow-500 opacity-20" />
                </div>
            </div>

            {data.warnings && data.warnings.length > 0 && (
                <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-4">
                    <div className="flex items-start">
                        <AlertTriangleIcon size={20} className="text-yellow-600 dark:text-yellow-400 mt-0.5 mr-3" />
                        <div>
                            <h4 className="font-semibold text-yellow-900 dark:text-yellow-200 mb-2">Predictive Warnings</h4>
                            <ul className="space-y-1">
                                {data.warnings.map((warning, idx) => (
                                    <li key={idx} className="text-sm text-yellow-800 dark:text-yellow-300">• {warning}</li>
                                ))}
                            </ul>
                        </div>
                    </div>
                </div>
            )}

            <div className="bg-white dark:bg-gray-800 p-4 rounded-lg border border-gray-200 dark:border-gray-700">
                <div className="flex items-center mb-3">
                    <TrendingUpIcon size={20} className="text-blue-500 mr-2" />
                    <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300">24-Hour Health Prediction</h4>
                </div>
                <ResponsiveContainer width="100%" height={300}>
                    <LineChart data={data.predictions}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#374151" opacity={0.2} />
                        <XAxis dataKey="timestamp" tick={{ fontSize: 11, fill: '#9ca3af' }} />
                        <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#9ca3af' }} />
                        <Tooltip
                            contentStyle={{ backgroundColor: '#1f2937', border: '1px solid #374151', borderRadius: '0.375rem' }}
                            labelStyle={{ color: '#e5e7eb' }}
                        />
                        <ReferenceLine y={80} stroke="#10b981" strokeDasharray="3 3" label={{ value: 'Good', fill: '#10b981' }} />
                        <ReferenceLine y={60} stroke="#f59e0b" strokeDasharray="3 3" label={{ value: 'Warning', fill: '#f59e0b' }} />
                        <Line type="monotone" dataKey="health_score" stroke="#3b82f6" strokeWidth={3} dot={{ r: 4 }} />
                    </LineChart>
                </ResponsiveContainer>
            </div>

            <div className="grid grid-cols-2 gap-4">
                <div className="bg-white dark:bg-gray-800 p-4 rounded-lg border border-gray-200 dark:border-gray-700">
                    <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">CPU Forecast</h4>
                    <ResponsiveContainer width="100%" height={150}>
                        <LineChart data={data.predictions}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#374151" opacity={0.2} />
                            <XAxis dataKey="timestamp" tick={{ fontSize: 10, fill: '#9ca3af' }} />
                            <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#9ca3af' }} />
                            <Tooltip contentStyle={{ backgroundColor: '#1f2937' }} />
                            <Line type="monotone" dataKey="cpu_prediction" stroke="#f59e0b" strokeWidth={2} dot={false} />
                        </LineChart>
                    </ResponsiveContainer>
                </div>

                <div className="bg-white dark:bg-gray-800 p-4 rounded-lg border border-gray-200 dark:border-gray-700">
                    <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">Memory Forecast</h4>
                    <ResponsiveContainer width="100%" height={150}>
                        <LineChart data={data.predictions}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#374151" opacity={0.2} />
                            <XAxis dataKey="timestamp" tick={{ fontSize: 10, fill: '#9ca3af' }} />
                            <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#9ca3af' }} />
                            <Tooltip contentStyle={{ backgroundColor: '#1f2937' }} />
                            <Line type="monotone" dataKey="memory_prediction" stroke="#a855f7" strokeWidth={2} dot={false} />
                        </LineChart>
                    </ResponsiveContainer>
                </div>
            </div>
        </div>
    );
};
