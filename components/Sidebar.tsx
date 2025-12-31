
import React, { useState, useEffect, useMemo } from 'react';
import {
    BotIcon, DashboardIcon, ShieldCheckIcon, ServerIcon, DatabaseIcon, ShieldAlertIcon, ShieldZapIcon,
    ClipboardListIcon, FileTextIcon, UsersIcon, WorkflowIcon, GitPullRequestDraftIcon, BookKeyIcon,
    LightbulbIcon, GitMergeIcon, DnaIcon, NetworkIcon, PuzzleIcon, GaugeIcon, BombIcon, CrownIcon,
    ChevronDownIcon, ClipboardCheckIcon, SunIcon, ShieldLockIcon, RocketIcon, RadarIcon, AlertTriangleIcon, ScaleIcon, BrainCircuitIcon, ZapIcon,
    BarChart3Icon, SettingsIcon, BuildingIcon, ArrowLeftIcon, CloudShieldIcon, DollarSignIcon, BoxIcon, ShieldSearchIcon, HistoryIcon, ActivityIcon
} from './icons';
import { AppView, Permission } from '../types';
import { useUser } from '@/contexts/UserContext';

interface SidebarProps {
    isOpen: boolean;
    currentView: AppView;
    setCurrentView: (view: AppView) => void;
    isViewingTenant: boolean;
    onBackToTenants: () => void;
}

const NavLink: React.FC<{
    icon: React.ReactNode;
    label: string;
    active?: boolean;
    onClick: () => void;
    disabled?: boolean;
    isSidebarOpen: boolean;
    id?: string;
}> = ({ icon, label, active, onClick, disabled, isSidebarOpen, id }) => (
    <button
        id={id}
        onClick={onClick}
        disabled={disabled}
        className={`w-full flex items-center px-4 py-2 text-sm font-medium rounded-lg transition-colors duration-200 ${active
            ? 'bg-primary-500 text-white'
            : 'text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700'
            } ${disabled ? 'opacity-50 cursor-not-allowed' : ''} ${!isSidebarOpen ? 'justify-center' : ''} `}
        title={label}
    >
        {icon}
        {isSidebarOpen && <span className="ml-3">{label}</span>}
    </button>
);

interface NavItem {
    view: AppView;
    label: string;
    icon: React.ReactNode;
    permission: Permission;
    id?: string;
}

interface NavGroup {
    id: string;
    title: string;
    items: NavItem[];
}

const navGroups: NavGroup[] = [
    {
        id: 'main',
        title: 'Main',
        items: [
            { id: 'cxo-dashboard-link', view: 'cxoDashboard', label: 'CXOs Dashboard', icon: <CrownIcon size={20} />, permission: 'view:cxo_dashboard' },
            { view: 'dashboard', label: 'Dashboard', icon: <DashboardIcon size={20} />, permission: 'view:dashboard' },
            { view: 'tasks', label: 'My Tasks', icon: <ClipboardCheckIcon size={20} />, permission: 'view:profile' },
        ]
    },
    {
        id: 'observability',
        title: 'Observability',
        items: [
            { view: 'proactiveInsights', label: 'Proactive Insights', icon: <LightbulbIcon size={20} />, permission: 'view:insights' },
            { view: 'distributedTracing', label: 'Distributed Tracing', icon: <GitMergeIcon size={20} />, permission: 'view:tracing' },
            { view: 'logExplorer', label: 'Log Explorer', icon: <FileTextIcon size={20} />, permission: 'view:logs' },
            { view: 'networkObservability', label: 'Network Observability', icon: <NetworkIcon size={20} />, permission: 'view:network' },
        ]
    },
    {
        id: 'infrastructure',
        title: 'Infrastructure',
        items: [
            { view: 'agents', label: 'Agents', icon: <ServerIcon size={20} />, permission: 'view:agents' },
            { view: 'assetManagement', label: 'Assets', icon: <DatabaseIcon size={20} />, permission: 'view:assets' },
            { view: 'patchManagement', label: 'Patch Management', icon: <ShieldAlertIcon size={20} />, permission: 'view:patching' },
        ]
    },
    {
        id: 'security',
        title: 'Security',
        items: [
            { view: 'security', label: 'Security Dashboard', icon: <ShieldZapIcon size={20} />, permission: 'view:security' },
            { view: 'cloudSecurity', label: 'Cloud Security (CSPM)', icon: <CloudShieldIcon size={20} />, permission: 'view:cloud_security' },
            { view: 'threatHunting', label: 'Threat Hunting', icon: <RadarIcon size={20} />, permission: 'view:threat_hunting' },
            { view: 'dataSecurity', label: 'Data Security (DSPM)', icon: <DnaIcon size={20} />, permission: 'view:dspm' },
            { view: 'attackPath', label: 'Attack Path Analysis', icon: <AlertTriangleIcon size={20} />, permission: 'view:attack_path' },
            { view: 'sbom', label: 'SBOM', icon: <BoxIcon size={20} />, permission: 'view:sbom' },
            { view: 'persistence', label: 'Persistence Hunting', icon: <HistoryIcon size={20} />, permission: 'view:persistence' },
            { view: 'vulnerabilityManagement', label: 'Vulnerabilities', icon: <ShieldSearchIcon size={20} />, permission: 'view:vulnerabilities' },
        ]
    },
    {
        id: 'devops',
        title: 'DevOps',
        items: [
            { view: 'devsecops', label: 'DevSecOps', icon: <GitPullRequestDraftIcon size={20} />, permission: 'view:devsecops' },
            { view: 'doraMetrics', label: 'DORA Metrics', icon: <GaugeIcon size={20} />, permission: 'view:dora_metrics' },
            { view: 'serviceCatalog', label: 'Service Catalog (IDP)', icon: <PuzzleIcon size={20} />, permission: 'view:service_catalog' },
            { view: 'chaosEngineering', label: 'Chaos Engineering', icon: <BombIcon size={20} />, permission: 'view:chaos' },
            { view: 'jobs', label: 'Jobs & Workflows', icon: <RocketIcon size={20} />, permission: 'view:jobs' },
        ]
    },
    {
        id: 'governance',
        title: 'Governance & Compliance',
        items: [
            { view: 'compliance', label: 'Compliance', icon: <ShieldCheckIcon size={20} />, permission: 'view:compliance' },
            { view: 'aiGovernance', label: 'AI Governance', icon: <BotIcon size={20} />, permission: 'view:ai_governance' },
            { view: 'securityAudit', label: 'Security Audit', icon: <ShieldLockIcon size={20} />, permission: 'view:security_audit' },
            { view: 'auditLog', label: 'Audit Log', icon: <ClipboardListIcon size={20} />, permission: 'view:audit_log' },
        ]
    },
    {
        id: 'operations',
        title: 'Operations',
        items: [
            { view: 'reporting', label: 'Reporting', icon: <BarChart3Icon size={20} />, permission: 'view:reporting' },
            { view: 'automation', label: 'Automation', icon: <WorkflowIcon size={20} />, permission: 'view:automation' },
            { view: 'finops', label: 'FinOps & Billing', icon: <DollarSignIcon size={20} />, permission: 'view:finops' },
            { view: 'developer_hub', label: 'Developer Hub', icon: <BookKeyIcon size={20} />, permission: 'view:developer_hub' },
        ]
    },
    {
        id: 'advanced',
        title: 'Advanced',
        items: [
            { view: 'advancedBi', label: 'Advanced BI', icon: <BarChart3Icon size={20} />, permission: 'view:advanced_bi' },
            { view: 'llmops', label: 'LLMOps', icon: <BrainCircuitIcon size={20} />, permission: 'view:llmops' },
            { view: 'unifiedOps', label: 'Unified Ops', icon: <ZapIcon size={20} />, permission: 'view:unified_ops' },
            { view: 'swarm', label: 'Swarm Intelligence', icon: <UsersIcon size={20} />, permission: 'view:swarm' },
        ]
    },
    {
        id: 'admin',
        title: 'Administration',
        items: [
            { view: 'settings', label: 'Settings', icon: <SettingsIcon size={20} />, permission: 'manage:settings' },
            { view: 'tenantManagement', label: 'Tenant Management', icon: <BuildingIcon size={20} />, permission: 'manage:tenants' },
            { view: 'servicePricing', label: 'Service Pricing', icon: <DollarSignIcon size={20} />, permission: 'manage:tenants' },
            { view: 'systemHealth', label: 'System Health', icon: <ActivityIcon size={20} />, permission: 'manage:settings' },
        ]
    }
];

export const Sidebar: React.FC<SidebarProps> = ({ isOpen, currentView, setCurrentView, isViewingTenant, onBackToTenants }) => {
    const userContext = useUser();
    const hasPermission = userContext?.hasPermission || (() => true);
    const currentUser = userContext?.currentUser;

    const [openSections, setOpenSections] = useState<Set<string>>(new Set(['main', 'observability', 'infrastructure', 'security', 'devops', 'governance', 'operations', 'advanced', 'admin']));

    console.log('[Sidebar] Rendering with user:', currentUser?.email, 'isOpen:', isOpen);

    const toggleSection = (sectionId: string) => {
        setOpenSections(prev => {
            const newSet = new Set(prev);
            if (newSet.has(sectionId)) {
                newSet.delete(sectionId);
            } else {
                newSet.add(sectionId);
            }
            return newSet;
        });
    };

    // Open all sections by default
    useEffect(() => {
        setOpenSections(new Set(['main', 'observability', 'infrastructure', 'security', 'devops', 'governance', 'operations', 'advanced', 'admin']));
    }, []);

    const visibleNavGroups = useMemo(() =>
        navGroups
            .map(group => ({
                ...group,
                items: group.items.filter(item => {
                    // Super Admin sees everything
                    if (currentUser?.role === 'Super Admin') {
                        return true;
                    }
                    return hasPermission(item.permission) || item.permission === 'view:profile';
                }),
            }))
            .filter(group => group.items.length > 0), [currentUser, hasPermission]);

    console.log('[Sidebar] Visible nav groups:', visibleNavGroups.length, 'User role:', currentUser?.role);

    return (
        <aside className="flex-shrink-0 bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700 flex flex-col w-64 transition-all duration-300">
            <div className="flex items-center justify-center h-16 border-b border-gray-200 dark:border-gray-700">
                <BotIcon className="text-primary-500" size={32} />
                {isOpen && <span className="ml-2 text-xl font-bold text-gray-800 dark:text-white">Omni-Agent AI</span>}
            </div>
            <nav id="sidebar-nav" className="flex-1 px-2 py-4 space-y-1 overflow-y-auto">
                {currentUser?.role === 'Super Admin' && isViewingTenant && (
                    <div className="px-2">
                        <button onClick={onBackToTenants} className="w-full flex items-center px-4 py-2 text-sm font-medium rounded-lg bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-200 mb-2 hover:bg-amber-200 dark:hover:bg-amber-900">
                            <ArrowLeftIcon size={20} />
                            {isOpen && <span className="ml-3">Back to Tenants</span>}
                        </button>
                    </div>
                )}

                {isOpen ? (
                    visibleNavGroups.map(group => {
                        const isSectionOpen = openSections.has(group.id);
                        return (
                            <div key={group.id} className="py-1">
                                <button
                                    onClick={() => toggleSection(group.id)}
                                    className="w-full flex items-center justify-between p-2 text-xs font-semibold tracking-wider text-gray-500 dark:text-gray-400 rounded-md hover:bg-gray-200 dark:hover:bg-gray-700 uppercase"
                                >
                                    <span>{group.title}</span>
                                    <ChevronDownIcon size={16} className={`transition-transform duration-200 ${isSectionOpen ? 'rotate-180' : ''} `} />
                                </button>
                                {isSectionOpen && (
                                    <div className="mt-1 space-y-1">
                                        {group.items.map(item => (
                                            <NavLink
                                                key={item.view}
                                                id={item.id}
                                                icon={item.icon}
                                                label={item.label}
                                                isSidebarOpen={isOpen}
                                                active={currentView === item.view}
                                                onClick={() => setCurrentView(item.view)}
                                            />
                                        ))}
                                    </div>
                                )}
                            </div>
                        );
                    })
                ) : (
                    visibleNavGroups.flatMap(group => group.items).map(item => (
                        <NavLink
                            key={item.view}
                            id={item.id}
                            icon={item.icon}
                            label={item.label}
                            isSidebarOpen={isOpen}
                            active={currentView === item.view}
                            onClick={() => setCurrentView(item.view)}
                        />
                    ))
                )}
            </nav>
            <div className="px-4 py-4 border-t border-gray-200 dark:border-gray-700">
            </div>
        </aside>
    );
};