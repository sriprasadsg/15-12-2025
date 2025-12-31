
import React, { useState, useMemo } from 'react';
import { Agent, AgentPlatform, AgentStatus, Asset, Filter } from '../types';
import {
    WindowsIcon, LinuxIcon, DockerIcon, KubernetesIcon, ServerIcon, HistoryIcon,
    RefreshCwIcon, FileTextIcon, TerminalSquareIcon, ArrowUpIcon, ArrowDownIcon,
    FilterIcon, CheckIcon, XCircleIcon, AlertCircleIcon, ZapIcon, CogIcon, DownloadIcon, PlusCircleIcon, TrashIcon
} from './icons';
import { useUser } from '../contexts/UserContext';

interface AgentListProps {
    agents: Agent[];
    assets: Asset[];
    selectedAgentIds: Set<string>;
    upgradingAgentIds: Set<string>;
    onToggleSelection: (agentId: string) => void;
    onSelectAll: (filteredAgentIds: string[]) => void;
    onRestartAgent: (agent: Agent) => void;
    onViewLogs: (agent: Agent) => void;
    onRunDiagnostics: (agent: Agent) => void;
    onViewDetails: (agent: Agent) => void;
    onAuthorizeRemediation: (agent: Agent) => void;
    onViewRemediationLogs: (agent: Agent) => void;
    onBulkRestart: () => void;
    onBulkDiagnostics: () => void;
    onBulkRemediate: () => void;
    onUpdateAgent: (agent: Agent) => void;
    onRegisterAgent: () => void;
    onRemoteControl: (agent: Agent) => void;
    filters: Filter[];
    onDeleteAgent?: (agent: Agent) => void;
}

const statusInfo: Record<AgentStatus, {
    icon: React.ReactNode;
    cardBorder: string;
    badgeClasses: string;
}> = {
    Online: {
        icon: <CheckIcon size={14} className="mr-1.5" />,
        cardBorder: 'border-l-4 border-green-500',
        badgeClasses: 'bg-green-100 text-green-800 dark:bg-green-900/50 dark:text-green-300',
    },
    Offline: {
        icon: <XCircleIcon size={14} className="mr-1.5" />,
        cardBorder: 'border-l-4 border-gray-500',
        badgeClasses: 'bg-gray-200 text-gray-800 dark:bg-gray-700 dark:text-gray-300',
    },
    Error: {
        icon: <AlertCircleIcon size={14} className="mr-1.5" />,
        cardBorder: 'border-l-4 border-red-500',
        badgeClasses: 'bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-300 font-bold',
    },
};

const platformIcons: Record<AgentPlatform, React.ReactNode> = {
    Linux: <LinuxIcon size={20} className="text-gray-500 dark:text-gray-400" />,
    Windows: <WindowsIcon size={20} className="text-blue-500" />,
    macOS: <ServerIcon size={20} className="text-gray-500 dark:text-gray-400" />,
    Docker: <DockerIcon size={20} className="text-sky-600" />,
    Kubernetes: <KubernetesIcon size={20} className="text-indigo-500" />,
    'AWS EC2': <ServerIcon size={20} className="text-orange-500" />,
};

const statusOptions: ('All' | AgentStatus)[] = ['All', 'Online', 'Offline', 'Error'];

const parseLastSeen = (lastSeen: string): number => {
    // A more robust parser
    const now = new Date().getTime();
    try {
        const date = new Date(lastSeen);
        if (!isNaN(date.getTime())) {
            return (now - date.getTime()) / 1000; // seconds ago
        }
    } catch (e) { /* ignore */ }

    // Fallback for simple strings like "3m ago"
    if (!lastSeen || !lastSeen.includes(' ')) return Infinity;
    const parts = lastSeen.split(' ');
    if (parts.length < 2) return Infinity;
    const value = parseInt(parts[0], 10);
    if (isNaN(value)) return Infinity;

    const unit = parts[1].toLowerCase();
    if (unit.startsWith('m')) return value * 60;
    if (unit.startsWith('h')) return value * 60 * 60;
    if (unit.startsWith('d')) return value * 60 * 60 * 24;
    return value; // Assume seconds
};

const AgentCard: React.FC<{
    agent: Agent;
    asset: Asset | undefined;
    isSelected: boolean;
    isUpgrading: boolean;
    onToggleSelection: (agentId: string) => void;
    onRestartAgent: (agent: Agent) => void;
    onViewLogs: (agent: Agent) => void;
    onRunDiagnostics: (agent: Agent) => void;
    onViewDetails: (agent: Agent) => void;
    onAuthorizeRemediation: (agent: Agent) => void;
    onViewRemediationLogs: (agent: Agent) => void;
    onRemoteControl: (agent: Agent) => void;
    canRemediate: boolean;
    canViewLogs: boolean;
    onDeleteAgent?: (agent: Agent) => void;
}> = ({ agent, asset, isSelected, isUpgrading, onToggleSelection, onRestartAgent, onViewLogs, onRunDiagnostics, onViewDetails, onAuthorizeRemediation, onViewRemediationLogs, onRemoteControl, canRemediate, canViewLogs, onDeleteAgent }) => {
    const info = statusInfo[agent.status] || statusInfo.Offline;

    const handleDelete = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (window.confirm(`Are you sure you want to delete the agent ${agent.hostname}? This action cannot be undone.`)) {
            onDeleteAgent?.(agent);
        }
    };

    // Rate limiting check
    const now = new Date().getTime();
    const oneHourAgo = now - 60 * 60 * 1000;
    const recentAttempts = (agent.remediationAttempts || []).filter(
        attempt => new Date(attempt.timestamp).getTime() > oneHourAgo
    );
    const remediationDisabled = recentAttempts.length >= 3;
    const hasRemediationAttempts = agent.remediationAttempts && agent.remediationAttempts.length > 0;

    return (
        <div className={`bg-white dark:bg-gray-800 rounded-lg shadow-md flex flex-col justify-between transition-all w-full relative ${info.cardBorder} ${isSelected ? 'ring-2 ring-primary-500' : 'hover:shadow-lg hover:ring-2 hover:ring-primary-500'} ${isUpgrading ? 'opacity-70' : ''}`}>
            <div className="absolute top-4 right-4 z-10">
                <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={(e) => {
                        e.stopPropagation();
                        onToggleSelection(agent.id);
                    }}
                    onClick={(e) => e.stopPropagation()}
                    className="h-5 w-5 rounded text-primary-600 focus:ring-primary-500 border-gray-300 dark:border-gray-600 dark:bg-gray-900 dark:checked:bg-primary-500"
                    aria-label={`Select agent ${agent.hostname}`}
                />
            </div>
            <div role="button" tabIndex={0} onClick={() => onViewDetails(agent)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onViewDetails(agent); }} className="p-4 h-full cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors rounded-t-lg">
                <div>
                    <div className="flex justify-between items-start">
                        <div>
                            <h4 className="font-bold text-gray-800 dark:text-white truncate pr-10">{agent.hostname}</h4>
                            <p className="text-xs text-gray-400 dark:text-gray-500 font-mono">{agent.ipAddress}</p>
                        </div>
                        <div className="flex items-center">
                            {/* FIX: Wrapped CogIcon in a span to apply the title attribute, resolving a TypeScript error. */}
                            {isUpgrading && <span title="Upgrade in progress"><CogIcon size={16} className="text-amber-500 animate-spin mr-2" /></span>}
                            <span className={`flex items-center text-xs font-bold px-2 py-0.5 rounded-full ${info.badgeClasses}`}>
                                {info.icon}
                                <span>{agent.status}</span>
                            </span>
                        </div>
                    </div>
                    <div className="mt-3 text-sm text-gray-600 dark:text-gray-300 space-y-1.5">
                        <div className="flex items-center">
                            <span className="w-24 font-medium text-gray-500 dark:text-gray-400">OS:</span>
                            <div className="flex items-center space-x-2 text-gray-800 dark:text-gray-200">
                                {platformIcons[agent.platform]}
                                <span>{asset?.osName || agent.platform}</span>
                            </div>
                        </div>
                        <div className="flex items-center">
                            <span className="w-24 font-medium text-gray-500 dark:text-gray-400">Version:</span>
                            <span className="text-gray-800 dark:text-gray-200">{agent.version}</span>
                        </div>
                        <div className="flex items-center">
                            <span className="w-24 font-medium text-gray-500 dark:text-gray-400">Last Seen:</span>
                            <span className="text-gray-800 dark:text-gray-200">{new Date(agent.lastSeen).toLocaleString()}</span>
                        </div>
                    </div>
                </div>
            </div>
            <div className="px-4 pb-4">
                <div className="mt-4 pt-3 border-t border-gray-200 dark:border-gray-700 flex items-center justify-end space-x-2">
                    {canRemediate && agent.status === 'Error' ? (
                        <button
                            onClick={(e) => { e.stopPropagation(); onAuthorizeRemediation(agent); }}
                            disabled={remediationDisabled || isUpgrading}
                            title={isUpgrading ? "Agent is currently being upgraded." : remediationDisabled ? `Remediation limit reached (${recentAttempts.length}/3 in last hour). Try again later.` : "Autonomous Remediation"}
                            className={`flex items-center px-3 py-1.5 text-sm font-semibold text-white bg-primary-600 rounded-md focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 shadow-lg shadow-primary-500/50 ${remediationDisabled || isUpgrading ? 'bg-gray-400 cursor-not-allowed' : 'hover:bg-primary-700 animate-pulse'}`}
                        >
                            <ZapIcon size={14} className="mr-1.5" />
                            Remediate
                        </button>
                    ) : (
                        <>
                            {hasRemediationAttempts && (
                                <button disabled={isUpgrading} onClick={(e) => { e.stopPropagation(); onViewRemediationLogs(agent); }} className="p-1.5 text-gray-500 hover:text-indigo-600 dark:text-gray-400 dark:hover:text-indigo-400 disabled:opacity-50 disabled:cursor-not-allowed" title="View Remediation History"><HistoryIcon size={14} /></button>
                            )}
                            {canViewLogs && (
                                <button disabled={isUpgrading} onClick={(e) => { e.stopPropagation(); onViewLogs(agent); }} className="p-1.5 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 disabled:opacity-50 disabled:cursor-not-allowed" title="View Logs"><FileTextIcon size={14} /></button>
                            )}
                            {canRemediate && (
                                <>
                                    <button disabled={isUpgrading || agent.status === 'Offline'} onClick={(e) => { e.stopPropagation(); onRemoteControl(agent); }} className="p-1.5 text-gray-500 hover:text-purple-600 dark:text-gray-400 dark:hover:text-purple-400 disabled:opacity-50 disabled:cursor-not-allowed" title="Remote Control Terminal"><TerminalSquareIcon size={14} /></button>
                                    <button disabled={isUpgrading} onClick={(e) => { e.stopPropagation(); onRestartAgent(agent); }} className="p-1.5 text-gray-500 hover:text-blue-600 dark:text-gray-400 dark:hover:text-blue-400 disabled:opacity-50 disabled:cursor-not-allowed" title="Restart Agent"><RefreshCwIcon size={14} /></button>
                                    <button disabled={isUpgrading} onClick={(e) => { e.stopPropagation(); onRunDiagnostics(agent); }} className="p-1.5 text-gray-500 hover:text-green-600 dark:text-gray-400 dark:hover:text-green-400 disabled:opacity-50 disabled:cursor-not-allowed" title="Run Diagnostics"><TerminalSquareIcon size={14} /></button>
                                    {onDeleteAgent && (
                                        <button disabled={isUpgrading} onClick={handleDelete} className="p-1.5 text-gray-500 hover:text-red-600 dark:text-gray-400 dark:hover:text-red-400 disabled:opacity-50 disabled:cursor-not-allowed" title="Delete Agent"><TrashIcon size={14} /></button>
                                    )}
                                </>
                            )}
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};


export const AgentList: React.FC<AgentListProps> = (props) => {
    const {
        agents, assets, selectedAgentIds, upgradingAgentIds, onToggleSelection, onSelectAll,
        onRestartAgent, onViewLogs, onRunDiagnostics, onViewDetails, onAuthorizeRemediation, onViewRemediationLogs,
        onBulkRestart, onBulkDiagnostics, onBulkRemediate, onRegisterAgent, onRemoteControl, filters
    } = props;

    const { hasPermission } = useUser();
    const canRemediate = hasPermission('remediate:agents');
    const canViewLogs = hasPermission('view:agent_logs');

    const [statusFilter, setStatusFilter] = useState<'All' | AgentStatus>('All');
    const [platformFilter, setPlatformFilter] = useState<'All' | AgentPlatform>('All');
    type SortableKeys = 'hostname' | 'version' | 'lastSeen';
    const [sortConfig, setSortConfig] = useState<{ key: SortableKeys; direction: 'ascending' | 'descending' } | null>({ key: 'lastSeen', direction: 'descending' });

    const uniquePlatforms = useMemo(() => ['All', ...Array.from(new Set(agents.map(a => a.platform)))], [agents]);

    const requestSort = (key: SortableKeys) => {
        let direction: 'ascending' | 'descending' = 'ascending';
        if (sortConfig && sortConfig.key === key && sortConfig.direction === 'ascending') {
            direction = 'descending';
        }
        setSortConfig({ key, direction });
    };

    const getSortIndicator = (key: SortableKeys) => {
        if (!sortConfig || sortConfig.key !== key) return null;
        if (sortConfig.direction === 'ascending') return <ArrowUpIcon size={12} className="ml-1 inline-block" />;
        return <ArrowDownIcon size={12} className="ml-1 inline-block" />;
    };

    const sortedAndFilteredAgents = useMemo(() => {
        let filteredAgents = [...agents];

        if (statusFilter !== 'All') {
            filteredAgents = filteredAgents.filter(agent => agent.status === statusFilter);
        }
        if (platformFilter !== 'All') {
            filteredAgents = filteredAgents.filter(agent => agent.platform === platformFilter);
        }

        if (sortConfig !== null) {
            filteredAgents.sort((a, b) => {
                let valA, valB;
                if (sortConfig.key === 'lastSeen') {
                    valA = parseLastSeen(a.lastSeen);
                    valB = parseLastSeen(b.lastSeen);
                } else {
                    valA = a[sortConfig.key];
                    valB = b[sortConfig.key];
                }

                if (valA < valB) {
                    return sortConfig.direction === 'ascending' ? -1 : 1;
                }
                if (valA > valB) {
                    return sortConfig.direction === 'ascending' ? 1 : -1;
                }
                return 0;
            });
        }

        return filteredAgents;
    }, [agents, statusFilter, platformFilter, sortConfig]);

    // FIX: Added JSX return statement to fix compile error.
    const filteredAgentIds = useMemo(() => sortedAndFilteredAgents.map(a => a.id), [sortedAndFilteredAgents]);
    const allOnPageSelected = filteredAgentIds.length > 0 && filteredAgentIds.every(id => selectedAgentIds.has(id));

    return (
        <div>
            <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex flex-col md:flex-row gap-4 items-center">
                <div className="relative flex-grow w-full md:w-auto">
                    <FilterIcon size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value as 'All' | AgentStatus)}
                        className="w-full pl-10 pr-4 py-2 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm sm:text-sm"
                    >
                        {statusOptions.map(opt => <option key={opt} value={opt}>{opt === 'All' ? 'All Statuses' : opt}</option>)}
                    </select>
                </div>
                <div className="relative flex-grow w-full md:w-auto">
                    <FilterIcon size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <select
                        value={platformFilter}
                        onChange={(e) => setPlatformFilter(e.target.value as 'All' | AgentPlatform)}
                        className="w-full pl-10 pr-4 py-2 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm sm:text-sm"
                    >
                        {uniquePlatforms.map(opt => <option key={opt} value={opt}>{opt === 'All' ? 'All Platforms' : opt}</option>)}
                    </select>
                </div>
                <div className="flex-shrink-0 flex items-center space-x-2">
                    <span className="text-xs font-semibold text-gray-500">Sort by:</span>
                    <button onClick={() => requestSort('hostname')} className="text-xs font-medium text-gray-600 dark:text-gray-300 hover:text-primary-500">Hostname {getSortIndicator('hostname')}</button>
                    <button onClick={() => requestSort('version')} className="text-xs font-medium text-gray-600 dark:text-gray-300 hover:text-primary-500">Version {getSortIndicator('version')}</button>
                    <button onClick={() => requestSort('lastSeen')} className="text-xs font-medium text-gray-600 dark:text-gray-300 hover:text-primary-500">Last Seen {getSortIndicator('lastSeen')}</button>
                </div>
            </div>

            {canRemediate && selectedAgentIds.size > 0 && (
                <div className="p-4 border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/50 flex flex-col sm:flex-row justify-between items-center gap-4">
                    <p className="text-sm font-semibold">{selectedAgentIds.size} agent(s) selected.</p>
                    <div className="flex items-center space-x-2">
                        <button onClick={onBulkRemediate} className="px-3 py-1.5 text-xs font-medium text-white bg-primary-600 rounded-md hover:bg-primary-700">Remediate</button>
                        <button onClick={onBulkRestart} className="px-3 py-1.5 text-xs font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 dark:bg-gray-700 dark:text-gray-200 dark:border-gray-600 dark:hover:bg-gray-600">Restart</button>
                        <button onClick={onBulkDiagnostics} className="px-3 py-1.5 text-xs font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 dark:bg-gray-700 dark:text-gray-200 dark:border-gray-600 dark:hover:bg-gray-600">Diagnostics</button>
                    </div>
                </div>
            )}

            <div className="p-4">
                {sortedAndFilteredAgents.length > 0 ? (
                    <>
                        <div className="flex items-center mb-4">
                            <input
                                id="select-all-agents"
                                type="checkbox"
                                checked={allOnPageSelected}
                                onChange={() => onSelectAll(filteredAgentIds)}
                                className="h-4 w-4 rounded text-primary-600 focus:ring-primary-500 border-gray-300 dark:border-gray-600"
                            />
                            <label htmlFor="select-all-agents" className="ml-2 text-sm font-medium text-gray-700 dark:text-gray-300">
                                Select all ({filteredAgentIds.length})
                            </label>
                        </div>
                        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
                            {sortedAndFilteredAgents.map(agent => (
                                <AgentCard
                                    key={agent.id}
                                    agent={agent}
                                    asset={assets.find(a => a.id === agent.assetId)}
                                    isSelected={selectedAgentIds.has(agent.id)}
                                    isUpgrading={upgradingAgentIds.has(agent.id)}
                                    onToggleSelection={onToggleSelection}
                                    onRestartAgent={onRestartAgent}
                                    onViewLogs={onViewLogs}
                                    onRunDiagnostics={onRunDiagnostics}
                                    onViewDetails={onViewDetails}
                                    onAuthorizeRemediation={onAuthorizeRemediation}
                                    onViewRemediationLogs={onViewRemediationLogs}
                                    onRemoteControl={onRemoteControl}
                                    canRemediate={canRemediate}
                                    canViewLogs={canViewLogs}
                                    onDeleteAgent={props.onDeleteAgent}
                                />
                            ))}
                        </div>
                    </>
                ) : (
                    <div className="text-center py-16 px-6 text-gray-500 dark:text-gray-400 border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg">
                        <ServerIcon size={48} className="mx-auto text-gray-400" />
                        <h3 className="mt-4 text-lg font-semibold text-gray-800 dark:text-gray-200">
                            {filters.length > 0 ? 'No agents match your filter' : (statusFilter !== 'All' || platformFilter !== 'All') ? 'No agents match your filters' : 'No agents have been registered yet'}
                        </h3>
                        <p className="mt-2 text-sm">
                            {filters.length > 0 ? 'Try adjusting your filters to find what you\'re looking for.' : (statusFilter !== 'All' || platformFilter !== 'All') ? 'Try adjusting your filters or clearing them to see all agents.' : 'Get started by installing an agent on your hosts or manually registering one.'}
                        </p>
                        {filters.length === 0 && canRemediate && (
                            <div className="mt-6 flex justify-center items-center space-x-4">
                                <button
                                    onClick={() => document.getElementById('agent-installation-section')?.scrollIntoView({ behavior: 'smooth' })}
                                    className="flex items-center px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500"
                                >
                                    <DownloadIcon size={16} className="mr-2" />
                                    Install an Agent
                                </button>
                                <button
                                    onClick={onRegisterAgent}
                                    className="flex items-center px-4 py-2 text-sm font-medium text-gray-700 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-500 rounded-md shadow-sm hover:bg-gray-50 dark:hover:bg-gray-600 dark:text-gray-200"
                                >
                                    <PlusCircleIcon size={16} className="mr-2" />
                                    Manually Register
                                </button>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};
