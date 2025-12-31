import React, { useState, useMemo, useContext, useEffect } from 'react';
import { Tenant } from '../types';
import { DollarSignIcon, BotIcon, TrendingUpIcon, CheckIcon, SparklesIcon, SettingsIcon } from './icons';
import { BarChart, Bar, PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer, XAxis, YAxis, CartesianGrid, Area, AreaChart } from 'recharts';
import { useUser } from '../contexts/UserContext';
import { getFinOpsAnalysis, recalculateFinOpsCosts, fetchServicePricing, updateServicePricing } from '../services/apiService';
import { ThemeContext } from '../contexts/ThemeContext';

interface FinOpsDashboardProps {
    tenants: Tenant[];
    isSuperAdminView: boolean;
}

const COLORS = ['#3b82f6', '#10b981', '#f97316', '#8b5cf6', '#ef4444', '#f59e0b'];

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

const LoadingSkeleton: React.FC = () => (
    <div className="space-y-4 animate-pulse">
        <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-1/3"></div>
        <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded w-full"></div>
        <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded w-5/6"></div>
    </div>
);


export const FinOpsDashboard: React.FC<FinOpsDashboardProps> = ({ tenants, isSuperAdminView }) => {
    const { currentUser } = useUser();
    const { theme } = useContext(ThemeContext);
    const gridColor = theme === 'dark' ? '#374151' : '#e5e7eb';
    const textColor = theme === 'dark' ? '#d1d5db' : '#374151';

    const [selectedTenantId, setSelectedTenantId] = useState<string>(tenants[0]?.id || '');
    const [analysis, setAnalysis] = useState<string>('');
    const [recommendations, setRecommendations] = useState<string[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [isRecalculating, setIsRecalculating] = useState(false);
    const [error, setError] = useState<string>('');

    // Pricing State
    const [pricing, setPricing] = useState<any[]>([]);
    const [isEditingPricing, setIsEditingPricing] = useState(false);
    const [editedPricing, setEditedPricing] = useState<any[]>([]);

    const activeTenant = useMemo(() => {
        if (!isSuperAdminView) {
            return tenants.find(t => t.id === currentUser?.tenantId);
        }
        return tenants.find(t => t.id === selectedTenantId);
    }, [tenants, isSuperAdminView, currentUser, selectedTenantId]);

    const finOpsData = activeTenant?.finOpsData;

    useEffect(() => {
        loadPricing();
    }, []);

    const loadPricing = async () => {
        const data = await fetchServicePricing();
        setPricing(data);
        setEditedPricing(JSON.parse(JSON.stringify(data)));
    };

    const handleGenerateAnalysis = async () => {
        if (!finOpsData) return;
        setIsLoading(true);
        setError('');
        setAnalysis('');
        setRecommendations([]);

        try {
            const result = await getFinOpsAnalysis(finOpsData);
            setAnalysis(result.analysis);
            setRecommendations(result.recommendations);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to generate analysis.');
        } finally {
            setIsLoading(false);
        }
    };

    const handleRecalculate = async () => {
        if (!activeTenant) return;
        setIsRecalculating(true);
        setError('');
        try {
            await recalculateFinOpsCosts(activeTenant.id);
            // Ideally trigger refresh of tenants here
            window.location.reload(); // Simple refresh to get new data
        } catch (err) {
            setError('Failed to recalculate costs.');
        } finally {
            setIsRecalculating(false);
        }
    };

    const handleSavePricing = async () => {
        try {
            await updateServicePricing(editedPricing);
            setPricing(editedPricing);
            setIsEditingPricing(false);
            // Optionally recalculate for current tenant to show immediate effect
            if (activeTenant) {
                handleRecalculate();
            }
        } catch (e) {
            setError('Failed to update pricing.');
        }
    };

    const handlePriceChange = (id: string, value: number) => {
        setEditedPricing(prev => prev.map(p => p.id === id ? { ...p, price: value } : p));
    };

    // If no data and not super admin, show empty state
    if (!finOpsData && !isSuperAdminView) {
        return (
            <div className="container mx-auto">
                <h2 className="text-2xl font-semibold text-gray-800 dark:text-white mb-2">FinOps & Billing Dashboard</h2>
                <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md h-96 flex items-center justify-center">
                    <div className="text-center text-gray-500 dark:text-gray-400">
                        <DollarSignIcon size={48} className="mx-auto text-gray-400 dark:text-gray-500" />
                        <p className="mt-4 font-semibold">No FinOps Data Available</p>
                        <p className="text-sm">Cost and billing data has not been configured for this tenant.</p>
                    </div>
                </div>
            </div>
        );
    }

    const formatCurrency = (value: number) => `$${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    return (
        <div className="container mx-auto space-y-6">
            <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
                <div>
                    <h2 className="text-2xl font-semibold text-gray-800 dark:text-white">FinOps & Billing Dashboard</h2>
                    <p className="text-sm text-gray-500 dark:text-gray-400">Monitor and manage your cloud resource consumption and costs.</p>
                </div>
                {isSuperAdminView && (
                    <select
                        value={selectedTenantId}
                        onChange={(e) => setSelectedTenantId(e.target.value)}
                        className="w-full sm:w-auto px-3 py-2 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm text-sm"
                    >
                        {tenants.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                    </select>
                )}
            </div>

            {/* Service Pricing Configuration (Super Admin Only) - Always Visible */}
            {isSuperAdminView && (
                <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md overflow-hidden">
                    <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex justify-between items-center">
                        <h3 className="text-lg font-semibold flex items-center gap-2">
                            <SettingsIcon className="text-gray-500" />
                            Service Pricing Configuration
                        </h3>
                        {!isEditingPricing ? (
                            <button
                                onClick={() => setIsEditingPricing(true)}
                                className="px-4 py-2 text-sm font-medium text-white bg-gray-600 rounded-lg hover:bg-gray-700"
                            >
                                Edit Pricing
                            </button>
                        ) : (
                            <div className="flex gap-2">
                                <button
                                    onClick={() => {
                                        setIsEditingPricing(false);
                                        setEditedPricing(JSON.parse(JSON.stringify(pricing))); // Reset
                                    }}
                                    className="px-4 py-2 text-sm font-medium text-gray-600 bg-gray-100 dark:bg-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleSavePricing}
                                    className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700"
                                >
                                    Save Changes
                                </button>
                            </div>
                        )}
                    </div>
                    <div className="p-4">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="bg-gray-50 dark:bg-gray-900/50 text-gray-500 dark:text-gray-400 uppercase font-medium">
                                    <tr>
                                        <th className="px-4 py-3">Service Name</th>
                                        <th className="px-4 py-3">Category</th>
                                        <th className="px-4 py-3">Billing Unit</th>
                                        <th className="px-4 py-3 text-right">Unit Price ($)</th>
                                        <th className="px-4 py-3">Description</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                                    {editedPricing.map((item) => (
                                        <tr key={item.id} className="hover:bg-gray-50 dark:hover:bg-gray-750">
                                            <td className="px-4 py-3 font-medium">{item.name}</td>
                                            <td className="px-4 py-3 text-gray-500">{item.category}</td>
                                            <td className="px-4 py-3 text-gray-500">{item.unit}</td>
                                            <td className="px-4 py-3 text-right">
                                                {isEditingPricing ? (
                                                    <input
                                                        type="number"
                                                        step="0.01"
                                                        min="0"
                                                        value={item.price}
                                                        onChange={(e) => handlePriceChange(item.id, parseFloat(e.target.value))}
                                                        className="w-24 px-2 py-1 text-right border rounded dark:bg-gray-700 dark:border-gray-600 focus:ring-2 focus:ring-blue-500 outline-none"
                                                    />
                                                ) : (
                                                    <span className="font-mono">{item.price.toFixed(2)}</span>
                                                )}
                                            </td>
                                            <td className="px-4 py-3 text-gray-500 truncate max-w-xs">{item.description}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}

            {finOpsData ? (
                <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">

                        <StatCard title="Current Month Cost" value={formatCurrency(finOpsData.currentMonthCost)} icon={<DollarSignIcon size={24} />} />
                        <StatCard title="Forecasted Month-End Cost" value={formatCurrency(finOpsData.forecastedCost)} icon={<TrendingUpIcon size={24} />} />
                        <StatCard title="Potential Monthly Savings" value={formatCurrency(finOpsData.potentialSavings)} icon={<SparklesIcon size={24} />} />
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
                        <div className="lg:col-span-2 bg-white dark:bg-gray-800 p-4 rounded-lg shadow-md">
                            <h3 className="text-md font-semibold mb-4 text-gray-800 dark:text-white">Cost Breakdown by Service</h3>
                            <div className="h-64">
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie data={finOpsData.costBreakdown} dataKey="cost" nameKey="service" cx="50%" cy="50%" outerRadius={80} label>
                                            {finOpsData.costBreakdown.map((entry, index) => <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />)}
                                        </Pie>
                                        <Tooltip formatter={(value: number) => formatCurrency(value)} />
                                        <Legend wrapperStyle={{ fontSize: "12px" }} />
                                    </PieChart>
                                </ResponsiveContainer>
                            </div>
                        </div>
                        <div className="lg:col-span-3 bg-white dark:bg-gray-800 p-4 rounded-lg shadow-md">
                            <h3 className="text-md font-semibold mb-4 text-gray-800 dark:text-white">Cost Trend (Last 6 Months)</h3>
                            <div className="h-64">
                                <ResponsiveContainer width="100%" height="100%">
                                    <AreaChart data={finOpsData.costTrend} margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
                                        <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                                        <XAxis dataKey="month" stroke={textColor} fontSize={12} />
                                        <YAxis stroke={textColor} fontSize={12} tickFormatter={(value) => `$${(value / 1000).toFixed(0)}k`} />
                                        <Tooltip formatter={(value: number) => formatCurrency(value)} />
                                        <Legend wrapperStyle={{ fontSize: "12px" }} />
                                        <Area type="monotone" dataKey="actual" name="Actual Cost" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.3} />
                                        <Area type="monotone" dataKey="forecast" name="Forecasted" stroke="#f97316" fill="#f97316" fillOpacity={0.2} strokeDasharray="5 5" />
                                    </AreaChart>
                                </ResponsiveContainer>
                            </div>
                        </div>
                    </div>

                    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md">
                        <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex justify-between items-center">
                            <h3 className="text-lg font-semibold flex items-center">
                                <BotIcon className="mr-2 text-primary-500" />
                                AI-Powered Cost Analysis & Recommendations
                            </h3>
                            <div className="flex gap-2">
                                <button onClick={handleRecalculate} disabled={isRecalculating} className="px-4 py-2 text-sm font-medium text-primary-600 bg-primary-100 dark:bg-primary-900/30 rounded-lg hover:bg-primary-200 dark:hover:bg-primary-900/50 disabled:opacity-50">
                                    {isRecalculating ? 'Recalculating...' : 'Recalculate Costs'}
                                </button>
                                <button onClick={handleGenerateAnalysis} disabled={isLoading} className="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 disabled:bg-primary-400">
                                    {isLoading ? 'Analyzing...' : 'Generate Analysis'}
                                </button>
                            </div>
                        </div>
                        <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                                <h4 className="font-semibold mb-2">Analysis Summary</h4>
                                {isLoading && <LoadingSkeleton />}
                                {error && <p className="text-red-500 text-sm">{error}</p>}
                                {analysis && <p className="text-sm text-gray-600 dark:text-gray-300 prose prose-sm dark:prose-invert max-w-none">{analysis}</p>}
                            </div>
                            <div>
                                <h4 className="font-semibold mb-2">Cost Saving Recommendations</h4>
                                {isLoading && <LoadingSkeleton />}
                                {recommendations.length > 0 && (
                                    <ul className="space-y-3">
                                        {recommendations.map((rec, index) => (
                                            <li key={index} className="flex items-start p-3 bg-green-50 dark:bg-green-900/50 rounded-lg text-sm border border-green-200 dark:border-green-800">
                                                <CheckIcon className="flex-shrink-0 h-5 w-5 text-green-500 mr-3 mt-0.5" />
                                                <span className="text-green-800 dark:text-green-200">{rec}</span>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>
                        </div>
                    </div>

                </>
            ) : null}
        </div>
    );
};
