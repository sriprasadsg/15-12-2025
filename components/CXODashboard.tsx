

import React, { useState, useMemo, useContext } from 'react';
import { ComplianceFramework, SecurityCase, Asset, CSPMFinding, AlertSeverity, Metric, DoraMetrics, AiSystem, User, CloudAccount } from '../types';
import { CrownIcon, ShieldCheckIcon, AlertTriangleIcon, ClockIcon, ServerIcon, DatabaseIcon, DollarSignIcon, UsersIcon, DnaIcon, BarChart3Icon, SearchIcon, SparklesIcon, GitPullRequestDraftIcon } from './icons';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell, RadialBarChart, RadialBar, PolarAngleAxis, AreaChart, Area, ComposedChart, Line } from 'recharts';

interface CXODashboardProps {
    complianceFrameworks: ComplianceFramework[];
    securityCases: SecurityCase[];
    assets: Asset[];
    cspmFindings: CSPMFinding[];
    metrics: Metric[];
    doraMetrics: DoraMetrics[];
    aiSystems: AiSystem[];
    users: User[];
    cloudAccounts: CloudAccount[];
    tenants?: { id: string; name: string }[];
}

type Theme = 'Focus' | 'Matrix' | 'Executive' | 'Glass' | 'Strategic';

// --- Helper Functions for Metrics ---
const calculateSecurityScore = (assets: Asset[], securityCases: SecurityCase[], cspmFindings: CSPMFinding[]): number => {
    let totalScore = 0;
    const totalAssets = assets.length > 0 ? assets.length : 1;
    let assetScore = 0;

    assets.forEach(asset => {
        let score = 100;
        asset.vulnerabilities.forEach(vuln => {
            if (vuln.status === 'Open') {
                if (vuln.severity === 'Critical') score -= 15;
                if (vuln.severity === 'High') score -= 8;
                if (vuln.severity === 'Medium') score -= 3;
            }
        });
        assetScore += Math.max(0, score);
    });

    totalScore += assetScore / totalAssets;

    const openCases = securityCases.filter(c => c.status !== 'Resolved').length;
    totalScore -= openCases * 2; // Each open case deducts 2 points

    const criticalFindings = cspmFindings.filter(f => f.severity === 'Critical').length;
    totalScore -= criticalFindings * 5;

    return Math.max(0, Math.round(totalScore));
};

const calculateComplianceScore = (frameworks: ComplianceFramework[]): number => {
    if (frameworks.length === 0) return 100;
    const totalProgress = frameworks.reduce((acc, f) => acc + f.progress, 0);
    return Math.round(totalProgress / frameworks.length);
};

const getRiskCounts = (assets: Asset[], securityCases: SecurityCase[], cspmFindings: CSPMFinding[]): Record<AlertSeverity, number> => {
    const counts: Record<AlertSeverity, number> = { Critical: 0, High: 0, Medium: 0, Low: 0 };

    assets.forEach(asset => {
        asset.vulnerabilities.forEach(vuln => {
            if (vuln.status === 'Open' && vuln.severity !== 'Informational' && counts[vuln.severity] !== undefined) {
                counts[vuln.severity]++;
            }
        });
    });

    securityCases.forEach(c => {
        if (c.status !== 'Resolved' && counts[c.severity] !== undefined) {
            counts[c.severity]++;
        }
    });

    cspmFindings.forEach(f => {
        if (f.severity !== 'Informational' && counts[f.severity] !== undefined) {
            counts[f.severity]++;
        }
    });

    return counts;
};

const calculateMttr = (securityCases: SecurityCase[]): string => {
    const resolvedCriticalCases = securityCases.filter(c => c.status === 'Resolved' && c.severity === 'Critical');
    if (resolvedCriticalCases.length === 0) return 'N/A';

    const totalTime = resolvedCriticalCases.reduce((acc, c) => {
        const created = new Date(c.createdAt).getTime();
        const resolved = new Date(c.updatedAt).getTime();
        return acc + (resolved - created);
    }, 0);

    const avgTimeMs = totalTime / resolvedCriticalCases.length;
    const avgTimeHours = avgTimeMs / (1000 * 60 * 60);

    if (avgTimeHours < 48) {
        return `${avgTimeHours.toFixed(1)} hrs`;
    }
    return `${(avgTimeHours / 24).toFixed(1)} days`;
};

// --- Panel Components for Themes ---

const ScoreChart: React.FC<{ score: number; label: string; color: string; }> = ({ score, label, color }) => (
    <>
        <div className="h-32 w-32">
            <ResponsiveContainer width="100%" height="100%">
                <RadialBarChart
                    cx="50%"
                    cy="50%"
                    innerRadius="70%"
                    outerRadius="90%"
                    barSize={10}
                    data={[{ value: score }]}
                    startAngle={90}
                    endAngle={-270}
                >
                    <PolarAngleAxis type="number" domain={[0, 100]} angleAxisId={0} tick={false} />
                    <RadialBar
                        background
                        clockWise
                        dataKey="value"
                        cornerRadius={10}
                        fill={color}
                    />
                    <text x="50%" y="50%" textAnchor="middle" dominantBaseline="middle" className="text-2xl font-bold fill-current">
                        {score}
                    </text>
                </RadialBarChart>
            </ResponsiveContainer>
        </div>
        <p className="text-sm font-semibold mt-2">{label}</p>
    </>
);

// --- Strategic Dashboard Components ---
const calculateBusinessHealth = (secScore: number, compScore: number): number => Math.round((secScore * 0.6) + (compScore * 0.4));
const calculateRiskExposure = (riskCounts: Record<AlertSeverity, number>): number => {
    let score = (riskCounts.Critical * 5) + (riskCounts.High * 2) + (riskCounts.Medium * 1);
    return Math.min(100, Math.round(score / 2)); // Normalize to 100
};

const StrategicStat: React.FC<{ label: string; value: string | number; subValue?: string; icon: React.ReactNode; }> = ({ label, value, subValue, icon }) => (
    <div className="flex items-start">
        <div className="mr-3 text-slate-400">{icon}</div>
        <div>
            <p className="text-sm text-slate-400">{label}</p>
            <p className="text-2xl font-bold text-white">{value}</p>
            {subValue && <p className="text-xs text-slate-500">{subValue}</p>}
        </div>
    </div>
);

const Panel: React.FC<{ title: string; children: React.ReactNode; className?: string }> = ({ title, children, className = '' }) => (
    <div className={`bg-slate-800 border border-slate-700/50 rounded-lg p-4 ${className}`}>
        <h3 className="text-sm font-semibold text-slate-300 mb-4">{title}</h3>
        {children}
    </div>
);

const StrategicDashboard: React.FC<CXODashboardProps> = (props) => {
    const { assets, securityCases, cspmFindings, complianceFrameworks, metrics, doraMetrics, aiSystems, users } = props;

    const securityScore = useMemo(() => calculateSecurityScore(assets, securityCases, cspmFindings), [assets, securityCases, cspmFindings]);
    const complianceScore = useMemo(() => calculateComplianceScore(complianceFrameworks), [complianceFrameworks]);
    const riskCounts = useMemo(() => getRiskCounts(assets, securityCases, cspmFindings), [assets, securityCases, cspmFindings]);
    const businessHealth = useMemo(() => calculateBusinessHealth(securityScore, complianceScore), [securityScore, complianceScore]);
    const riskExposure = useMemo(() => calculateRiskExposure(riskCounts), [riskCounts]);

    const cpuMetric = metrics.find(m => m.type === 'cpu');

    return (
        <div className="grid grid-cols-12 gap-6 font-sans">
            <Panel title="Executive Summary" className="col-span-12">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-8">
                    {/* Column 1: Core Metrics */}
                    <div className="space-y-6">
                        <StrategicStat label="Business Health Index" value={`${businessHealth}%`} icon={<ShieldCheckIcon size={24} />} />
                        <StrategicStat label="Overall Compliance Score" value={`${complianceScore}%`} icon={<ShieldCheckIcon size={24} />} />
                        <StrategicStat label="Risk Exposure Score" value={`${riskExposure}%`} icon={<AlertTriangleIcon size={24} />} />
                    </div>

                    {/* Column 2: Predictive Insights */}
                    <div className="space-y-4">
                        <h4 className="text-sm font-semibold text-slate-400">Upcoming Risks & Predictions</h4>
                        <ul className="text-xs space-y-2 text-slate-300">
                            <li className="flex items-start"><AlertTriangleIcon size={14} className="mr-2 mt-0.5 text-red-500 flex-shrink-0" />DB performance degradation due to high query volume.</li>
                            <li className="flex items-start"><AlertTriangleIcon size={14} className="mr-2 mt-0.5 text-amber-500 flex-shrink-0" />Potential compliance breach in upcoming Q3 audit.</li>
                            <li className="flex items-start"><AlertTriangleIcon size={14} className="mr-2 mt-0.5 text-amber-500 flex-shrink-0" />Supply chain vulnerability detected in a core library.</li>
                        </ul>
                        <div className="pt-2">
                            <StrategicStat label="Predicted Downtime Probability" value="~2m" subValue="Next 7 days" icon={<ClockIcon size={24} />} />
                        </div>
                    </div>

                    {/* Column 3: AI Assistant */}
                    <div className="space-y-4">
                        <h4 className="text-sm font-semibold text-slate-400">AI Summary & Assistant</h4>
                        <p className="text-xs text-slate-400 p-3 bg-slate-700/50 rounded-md">
                            <SparklesIcon size={14} className="inline-block mr-2 text-primary-400" />
                            "Security posture decreased by 3% this week due to 2 new critical vulnerabilities."
                        </p>
                        <div className="relative">
                            <input type="text" placeholder="Ask about KPIs..." className="w-full bg-slate-700 border-slate-600 rounded-md text-sm py-1.5 pl-8" />
                            <SearchIcon size={16} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        </div>
                    </div>
                </div>
            </Panel>

            <Panel title="Infrastructure" className="col-span-12 md:col-span-6 lg:col-span-4">
                <div className="h-20 -mx-4 -mt-4">
                    <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={cpuMetric?.data.slice(-10)}>
                            <defs><linearGradient id="cpuGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#3b82f6" stopOpacity={0.4} /><stop offset="95%" stopColor="#3b82f6" stopOpacity={0} /></linearGradient></defs>
                            <Tooltip contentStyle={{ backgroundColor: '#1e293b' }} />
                            <Area type="monotone" dataKey="value" stroke="#3b82f6" fill="url(#cpuGrad)" />
                        </AreaChart>
                    </ResponsiveContainer>
                </div>
                <div className="grid grid-cols-2 gap-4 mt-2">
                    <StrategicStat label="Server Health" value="99.8%" icon={<ServerIcon size={18} />} />
                    <StrategicStat label="App Uptime" value="99.99%" icon={<ServerIcon size={18} />} />
                </div>
            </Panel>

            <Panel title="Asset Management" className="col-span-12 md:col-span-6 lg:col-span-4">
                <StrategicStat label="Total Asset Inventory" value={assets.length.toLocaleString()} icon={<DatabaseIcon size={24} />} />
                <StrategicStat label="License Compliance" value="94%" icon={<ShieldCheckIcon size={24} />} />
            </Panel>

            <Panel title="Cybersecurity" className="col-span-12 md:col-span-6 lg:col-span-4">
                <StrategicStat label="Threat Intelligence" value={riskCounts.Critical + riskCounts.High} subValue="Critical/High" icon={<AlertTriangleIcon size={24} />} />
                <StrategicStat label="Vulnerability Mgmt" value={riskCounts.Medium} subValue="Medium Open" icon={<ShieldCheckIcon size={24} />} />
            </Panel>

            <Panel title="Business & Financial" className="col-span-12 md:col-span-6 lg:col-span-3">
                <StrategicStat label="Revenue" value="$12.3M" subValue="+5% vs last month" icon={<DollarSignIcon size={24} />} />
                <StrategicStat label="Cloud Spend" value="$87.2k" icon={<DollarSignIcon size={24} />} />
            </Panel>

            <Panel title="People & HR" className="col-span-12 md:col-span-6 lg:col-span-3">
                <StrategicStat label="Workforce" value={users.length} subValue="Total Employees" icon={<UsersIcon size={24} />} />
                <StrategicStat label="Engagement" value="72/100" icon={<UsersIcon size={24} />} />
            </Panel>

            <Panel title="Governance, Risk & Compliance (GRC)" className="col-span-12 md:col-span-6 lg:col-span-3">
                <StrategicStat label="Compliance Score" value={`${complianceScore}%`} icon={<ShieldCheckIcon size={24} />} />
                <StrategicStat label="Upcoming Audits" value="2" icon={<ClockIcon size={24} />} />
            </Panel>

            <Panel title="Sustainability (ESG)" className="col-span-12 md:col-span-6 lg:col-span-3">
                <StrategicStat label="Energy Consumption" value="2.1M kWh" icon={<DnaIcon size={24} />} />
                <StrategicStat label="Carbon Footprint" value="950 tCO₂e" icon={<DnaIcon size={24} />} />
            </Panel>
        </div>
    );
};

// Main Component
export const CXODashboard: React.FC<CXODashboardProps> = (props) => {
    const { complianceFrameworks, securityCases, assets, cspmFindings, tenants = [] } = props;
    const [theme, setTheme] = useState<Theme>('Strategic');
    const [selectedTenantId, setSelectedTenantId] = useState<string>('all');

    // Filter data by selected tenant
    const filteredAssets = useMemo(() =>
        selectedTenantId === 'all' ? assets : assets.filter(a => a.tenantId === selectedTenantId),
        [assets, selectedTenantId]
    );
    const filteredSecurityCases = useMemo(() =>
        selectedTenantId === 'all' ? securityCases : securityCases.filter(c => c.tenantId === selectedTenantId),
        [securityCases, selectedTenantId]
    );
    const filteredCspmFindings = useMemo(() =>
        selectedTenantId === 'all' ? cspmFindings : cspmFindings.filter(f => f.tenantId === selectedTenantId),
        [cspmFindings, selectedTenantId]
    );
    const filteredComplianceFrameworks = useMemo(() =>
        selectedTenantId === 'all' ? complianceFrameworks : complianceFrameworks.filter(f => f.tenantId === selectedTenantId),
        [complianceFrameworks, selectedTenantId]
    );

    const securityScore = useMemo(() => calculateSecurityScore(filteredAssets, filteredSecurityCases, filteredCspmFindings), [filteredAssets, filteredSecurityCases, filteredCspmFindings]);
    const complianceScore = useMemo(() => calculateComplianceScore(filteredComplianceFrameworks), [filteredComplianceFrameworks]);
    const riskCounts = useMemo(() => getRiskCounts(filteredAssets, filteredSecurityCases, filteredCspmFindings), [filteredAssets, filteredSecurityCases, filteredCspmFindings]);
    const mttr = useMemo(() => calculateMttr(filteredSecurityCases), [filteredSecurityCases]);
    const riskChartData = [
        { name: 'Critical', count: riskCounts.Critical, fill: '#ef4444' },
        { name: 'High', count: riskCounts.High, fill: '#f97316' },
        { name: 'Medium', count: riskCounts.Medium, fill: '#f59e0b' },
    ];
    const complianceChartData = filteredComplianceFrameworks.map(f => ({ name: f.shortName, progress: f.progress, fill: f.status === 'Compliant' ? '#22c55e' : f.status === 'At Risk' ? '#ef4444' : '#f59e0b' }));

    const themeClasses: Record<Theme, { bg: string, text: string, card: string }> = {
        Focus: { bg: 'bg-gray-100 dark:bg-gray-900', text: 'text-gray-800 dark:text-gray-200', card: 'bg-white dark:bg-gray-800' },
        Matrix: { bg: 'bg-black', text: 'text-green-400 font-mono', card: 'bg-gray-900/50 border border-green-800/50' },
        Executive: { bg: 'bg-white dark:bg-gray-950', text: 'text-gray-700 dark:text-gray-300', card: 'bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-800' },
        Glass: { bg: 'bg-gradient-to-br from-indigo-600 via-purple-600 to-pink-600', text: 'text-white', card: 'bg-white/10 dark:bg-black/20 backdrop-blur-lg border border-white/20 shadow-lg' },
        Strategic: { bg: 'bg-slate-900', text: 'text-slate-300', card: 'bg-slate-800 border border-slate-700/50' },
    };
    const currentTheme = themeClasses[theme];

    return (
        <div className={`p-6 rounded-lg transition-colors ${currentTheme.bg} ${currentTheme.text}`}>
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h2 className="text-3xl font-bold flex items-center">
                        <CrownIcon size={32} className="mr-3" />
                        CXOs Dashboard
                    </h2>
                    {selectedTenantId === 'all' && tenants.length > 0 && (
                        <p className="text-sm opacity-70 mt-1">Viewing {tenants.length} tenant{tenants.length !== 1 ? 's' : ''}</p>
                    )}
                </div>
                <div className="flex items-center gap-4">
                    {/* Tenant Selector */}
                    {tenants.length > 0 && (
                        <select
                            value={selectedTenantId}
                            onChange={(e) => setSelectedTenantId(e.target.value)}
                            className="px-3 py-1.5 text-sm font-medium rounded-md bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 text-gray-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500"
                        >
                            <option value="all">All Tenants</option>
                            {tenants.map(tenant => (
                                <option key={tenant.id} value={tenant.id}>{tenant.name}</option>
                            ))}
                        </select>
                    )}
                    {/* Theme Switcher */}
                    <div id="cxo-theme-switcher" className="flex items-center space-x-2 p-1 bg-gray-200/50 dark:bg-gray-800/50 rounded-lg">
                        {(['Focus', 'Matrix', 'Executive', 'Glass', 'Strategic'] as Theme[]).map(t => (
                            <button key={t} onClick={() => setTheme(t)} className={`px-3 py-1 text-sm font-semibold rounded-md transition-colors ${theme === t ? 'bg-white dark:bg-gray-700 shadow text-gray-800 dark:text-white' : 'text-gray-500 hover:bg-white/50'}`}>
                                {t}
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            {theme !== 'Strategic' ? (
                <>
                    <div className={`grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 ${theme === 'Executive' ? 'mb-10' : 'mb-6'}`}>
                        <div className={`${currentTheme.card} rounded-lg p-4 flex flex-col items-center justify-center`}>
                            <ScoreChart score={securityScore} label="Security Posture" color={securityScore > 80 ? '#22c55e' : securityScore > 60 ? '#f59e0b' : '#ef4444'} />
                        </div>
                        <div className={`${currentTheme.card} rounded-lg p-4 flex flex-col items-center justify-center`}>
                            <ScoreChart score={complianceScore} label="Compliance Score" color={complianceScore > 90 ? '#22c55e' : complianceScore > 75 ? '#f59e0b' : '#ef4444'} />
                        </div>
                        <div className={`${currentTheme.card} rounded-lg p-6 flex flex-col justify-center`}>
                            <p className="text-sm opacity-70">High-Priority Risks</p>
                            <p className="text-4xl font-bold mt-2">{riskCounts.Critical + riskCounts.High}</p>
                            <p className="text-xs opacity-70 mt-2">({riskCounts.Critical} Critical, {riskCounts.High} High)</p>
                        </div>
                        <div className={`${currentTheme.card} rounded-lg p-6 flex flex-col justify-center`}>
                            <p className="text-sm opacity-70 flex items-center"><ClockIcon size={14} className="mr-2" />MTTR (Critical Cases)</p>
                            <p className="text-4xl font-bold mt-2">{mttr}</p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <div className={`${currentTheme.card} rounded-lg p-6`}>
                            <h3 className="text-lg font-semibold mb-4">Open Risks by Severity</h3>
                            <div className="h-64">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={riskChartData} layout="vertical" margin={{ left: 10 }}>
                                        <CartesianGrid strokeDasharray="3 3" stroke="currentColor" strokeOpacity={0.2} />
                                        <XAxis type="number" stroke="currentColor" strokeOpacity={0.5} fontSize={12} />
                                        <YAxis type="category" dataKey="name" stroke="currentColor" strokeOpacity={0.5} fontSize={12} width={60} />
                                        <Tooltip cursor={{ fill: 'rgba(128, 128, 128, 0.1)' }} contentStyle={{ backgroundColor: 'rgba(31, 41, 55, 0.8)', border: 'none', borderRadius: '0.5rem' }} />
                                        <Bar dataKey="count" barSize={20} />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </div>
                        <div className={`${currentTheme.card} rounded-lg p-6`}>
                            <h3 className="text-lg font-semibold mb-4">Compliance Framework Status</h3>
                            <div className="h-64">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={complianceChartData} margin={{ right: 20 }}>
                                        <CartesianGrid strokeDasharray="3 3" stroke="currentColor" strokeOpacity={0.2} />
                                        <XAxis dataKey="name" stroke="currentColor" strokeOpacity={0.5} fontSize={12} />
                                        <YAxis stroke="currentColor" strokeOpacity={0.5} fontSize={12} unit="%" />
                                        <Tooltip cursor={{ fill: 'rgba(128, 128, 128, 0.1)' }} contentStyle={{ backgroundColor: 'rgba(31, 41, 55, 0.8)', border: 'none', borderRadius: '0.5rem' }} />
                                        <Bar dataKey="progress" barSize={30} />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </div>
                    </div>
                </>
            ) : (
                <StrategicDashboard {...props} />
            )}
        </div>
    );
};