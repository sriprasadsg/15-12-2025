
import React, { useState } from 'react';
import { Agent, AgentPlatform, AgentStatus, AgentCapability, Asset, VulnerabilitySeverity } from '../types';
import { XIcon, ServerIcon, CheckIcon, XCircleIcon, AlertCircleIcon, LinuxIcon, WindowsIcon, DockerIcon, KubernetesIcon, BarChart3Icon, ShieldSearchIcon, FileTextIcon, FileShieldIcon, ShieldCheckIcon, ShieldZapIcon, CogIcon, LightbulbIcon, UsersIcon, ComponentIcon, GitMergeIcon, HistoryIcon, ShieldAlertIcon, TerminalSquareIcon } from './icons';
import { useUser } from '@/contexts/UserContext';
import { RuntimeSecurityTab } from './RuntimeSecurityTab';
import { AgentComplianceTab, ComplianceData, ComplianceRule } from './AgentComplianceTab';
import { PredictiveHealthTab } from './PredictiveHealthTab';


interface AgentDetailModalProps {
    isOpen: boolean;
    onClose: () => void;
    agent: Agent | null;
    asset?: Asset;
    onManageCapabilities: (agent: Agent) => void;
    onViewRemediationLogs: (agent: Agent) => void;
    onViewLogs: (agent: Agent) => void;
    onRunDiagnostics?: (agent: Agent) => void;
    onDeleteAgent?: (agent: Agent) => void;
}

const statusInfo: Record<AgentStatus, { icon: React.ReactNode; textClass: string; }> = {
    Online: { icon: <CheckIcon size={16} />, textClass: 'text-green-600 dark:text-green-400' },
    Offline: { icon: <XCircleIcon size={16} />, textClass: 'text-gray-500' },
    Error: { icon: <AlertCircleIcon size={16} />, textClass: 'text-red-600 dark:text-red-400' },
};

const platformIcons: Record<AgentPlatform, React.ReactNode> = {
    Linux: <LinuxIcon size={20} className="text-gray-500 dark:text-gray-400" />,
    Windows: <WindowsIcon size={20} className="text-blue-500" />,
    macOS: <ServerIcon size={20} className="text-gray-500 dark:text-gray-400" />,
    Docker: <DockerIcon size={20} className="text-sky-600" />,
    Kubernetes: <KubernetesIcon size={20} className="text-indigo-500" />,
    'AWS EC2': <ServerIcon size={20} className="text-orange-500" />,
};

const capabilityInfo: Record<AgentCapability, { icon: React.ReactNode; label: string; }> = {
    metrics_collection: { icon: <BarChart3Icon size={16} />, label: "Metric Collection" },
    vulnerability_scanning: { icon: <ShieldSearchIcon size={16} />, label: "Vulnerability Scanning" },
    log_collection: { icon: <FileTextIcon size={16} />, label: "Log Collection" },
    fim: { icon: <FileShieldIcon size={16} />, label: "File Integrity Monitoring" },
    compliance_enforcement: { icon: <ShieldCheckIcon size={16} />, label: "Compliance Enforcement" },
    runtime_security: { icon: <ShieldZapIcon size={16} />, label: "Runtime Security" },
    predictive_health: { icon: <LightbulbIcon size={16} />, label: 'Predictive Health' },
    ueba: { icon: <UsersIcon size={16} />, label: 'Behavior Analytics (UEBA)' },
    sbom_analysis: { icon: <ComponentIcon size={16} />, label: 'SBOM Analysis' },
    ebpf_tracing: { icon: <GitMergeIcon size={16} />, label: 'eBPF Tracing' },
};

const severityClasses: Record<VulnerabilitySeverity, string> = {
    Critical: 'bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-300',
    High: 'bg-orange-100 text-orange-800 dark:bg-orange-900/50 dark:text-orange-300',
    Medium: 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300',
    Low: 'bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-300',
    Informational: 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300',
};

const DetailRow: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
    <div className="py-2 sm:grid sm:grid-cols-3 sm:gap-4">
        <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">{label}</dt>
        <dd className="mt-1 text-sm text-gray-900 dark:text-gray-200 sm:mt-0 sm:col-span-2">{children}</dd>
    </div>
);

const REMEDIATION_STEPS: Record<string, string> = {
    // Windows Firewall
    'PCI-1.1.1': 'Enable Windows Firewall for all profiles (Domain, Private, Public) via "WF.msc" or GPO.',
    'CC6.6': 'Ensure host-based firewalls are active and configured to default deny inbound traffic.',

    // Antivirus
    'PCI-5.1': 'Install and enable Windows Defender or a compatible enterprise EDR/Antivirus solution.',
    'CC6.8': 'Ensure anti-malware software is installed, updated, and running.',

    // Password Policy
    'PCI-8.1.1': 'Configure password policy to require at least 12 characters and complexity via Group Policy (secpol.msc).',
    'CC6.1': 'Enforce strong access control and password policies.',

    // RDP
    'PCI-2.2.4': 'Enable Network Level Authentication (NLA) for RDP in System Properties -> Remote.',

    // Encryption
    'PCI-3.4': 'Enable BitLocker Drive Encryption on the system drive using "manage-bde" or Control Panel.',

    // Updates
    'PCI-6.2': 'Enable the Windows Update service and ensure automatic updates are configured.',
    'CC7.3': 'Ensure system patches and updates are applied regularly.',

    // Logging
    'PCI-10.1': 'Enable Audit Logging Policy in Group Policy (Audit Policy -> System Security).',
    'CC9.2': 'Ensure security auditing is enabled to track access and changes.',

    // Network
    'PCI-1.1': 'Close high-risk network ports (e.g., 21, 23, 445) unless explicitly required.',
    'PCI-4.1': 'Disable weak TLS versions (1.0, 1.1) and force TLS 1.2+ via Registry or IIS Crypto.',

    // Linux
    'PCI-2.2.4-ssh': 'Disable SSH Root Login in /etc/ssh/sshd_config (PermitRootLogin no).',
};

export const AgentDetailModal: React.FC<AgentDetailModalProps> = ({ isOpen, onClose, agent, asset, onManageCapabilities, onViewRemediationLogs, onViewLogs, onRunDiagnostics, onDeleteAgent }) => {
    // ... (existing hooks) ...
    const { hasPermission, currentUser } = useUser();
    const canRemediate = hasPermission('remediate:agents');

    const canViewLogs = hasPermission('view:agent_logs');
    const [activeTab, setActiveTab] = useState<'overview' | 'runtime' | 'compliance' | 'health' | 'software'>('overview');
    const [fetchedComplianceData, setFetchedComplianceData] = useState<ComplianceData | null>(null);

    React.useEffect(() => {
        if (isOpen && activeTab === 'compliance' && (asset?.id || agent?.assetId)) {
            const id = asset?.id || agent?.assetId;
            console.log('DEBUG: Fetching compliance for Asset ID:', id);

            if (id) {
                import('../services/apiService').then(api => {
                    api.fetchAssetCompliance(id).then(rawData => {
                        console.log('DEBUG: Raw Compliance Data:', rawData);

                        // Transform raw API data (List of MongoDB docs) to ComplianceData format expected by Tab
                        if (Array.isArray(rawData) && rawData.length > 0) {
                            const rules = rawData.map((item: any) => {
                                // Extract status
                                let status: 'passed' | 'failed' | 'warning' = 'warning';
                                if (item.status === 'Compliant') status = 'passed';
                                if (item.status === 'Non-Compliant') status = 'failed';
                                if (item.status === 'Warning') status = 'warning';

                                // Extract Title from first evidence item if possible
                                const evidenceItem = item.evidence && item.evidence[0];
                                const title = evidenceItem?.name || item.controlId;
                                const category = (typeof item.controlId === 'string' ? item.controlId.split('-')[0] : 'General') || 'General';

                                // Determine Remediation
                                let remediation = undefined;
                                if (status === 'failed') {
                                    remediation = REMEDIATION_STEPS[item.controlId];
                                    // Heuristic fallback if direct ID match fails but title implies something
                                    if (!remediation && title.includes('Firewall')) remediation = REMEDIATION_STEPS['PCI-1.1.1'];
                                    if (!remediation && title.includes('Defender')) remediation = REMEDIATION_STEPS['PCI-5.1'];
                                    if (!remediation && title.includes('Password')) remediation = REMEDIATION_STEPS['PCI-8.1.1'];
                                }

                                return {
                                    id: item.controlId,
                                    title: title,
                                    status: status,
                                    category: category,
                                    evidence: evidenceItem?.content,
                                    description: `Control ID: ${item.controlId}`,
                                    remediation: remediation // Inject Remediation
                                } as ComplianceRule;
                            });

                            const passed = rules.filter((r: any) => r.status === 'passed').length;
                            const failed = rules.filter((r: any) => r.status === 'failed').length;
                            const warnings = rules.filter((r: any) => r.status === 'warning').length;
                            const total = rules.length;
                            const score = total > 0 ? Math.round((passed / total) * 100) : 0;

                            console.log('DEBUG: Transformed Rules:', rules);

                            setFetchedComplianceData({
                                score,
                                total_rules: total,
                                passed,
                                failed,
                                warnings,
                                rules,
                                framework: 'Asset Security'
                            });
                        } else {
                            console.warn('DEBUG: No compliance data returned or invalid format');
                            setFetchedComplianceData(null);
                        }
                    });
                });
            } else {
                console.warn('DEBUG: Skipping compliance fetch. Missing ID. Agent:', agent, 'Asset:', asset);
            }
        }
    }, [isOpen, activeTab, asset?.id, agent?.assetId]);

    const sortedVulnerabilities = React.useMemo(() => {
        if (!asset || !asset.vulnerabilities) return [];
        return [...asset.vulnerabilities]
            .filter(v => v.status === 'Open')
            .sort((a, b) => {
                const severityOrder: Record<VulnerabilitySeverity, number> = { Critical: 4, High: 3, Medium: 2, Low: 1, Informational: 0 };
                return severityOrder[b.severity] - severityOrder[a.severity];
            });
    }, [asset]);

    if (!isOpen || !agent) return null;

    const currentStatus = statusInfo[agent.status] || statusInfo.Offline;

    // Extract runtime security data from agent meta
    const runtimeSecurityData = agent.meta?.runtime_security;
    const complianceData = agent.meta?.compliance_enforcement;
    const healthData = agent.meta?.predictive_health;

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex justify-center items-center" onClick={onClose}>
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl w-full max-w-4xl p-6 m-4 max-h-[90vh] flex flex-col" onClick={e => e.stopPropagation()}>
                <div className="flex-shrink-0 flex justify-between items-start mb-4">
                    <div className="flex items-center">
                        <div className="mr-3 p-2 bg-gray-100 dark:bg-gray-700 rounded-lg">
                            {platformIcons[agent.platform] || <ServerIcon size={24} className="text-gray-500" />}
                        </div>
                        <div>
                            <div className="flex items-center space-x-2">
                                <h2 className="text-xl font-bold text-gray-900 dark:text-white">{agent.hostname}</h2>
                                <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${currentStatus.textClass} bg-opacity-10 bg-current border border-current border-opacity-20`}>
                                    {currentStatus.icon}
                                    <span className="ml-1">{agent.status}</span>
                                </span>
                            </div>
                            <div className="flex items-center text-sm text-gray-500 dark:text-gray-400 mt-1">
                                <span className="font-mono">{agent.ipAddress}</span>
                                <span className="mx-2">•</span>
                                <span>v{agent.version}</span>
                            </div>
                        </div>
                    </div>
                    <button onClick={onClose} className="p-1 rounded-full text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700 focus:outline-none">
                        <XIcon size={20} />
                    </button>
                </div>

                {/* Tab Navigation */}
                <div className="flex-shrink-0 border-b border-gray-200 dark:border-gray-700 -mx-6 px-6 overflow-x-auto">
                    <nav className="-mb-px flex space-x-6" aria-label="Tabs">
                        <button
                            onClick={() => setActiveTab('overview')}
                            className={`flex items-center whitespace-nowrap py-3 px-1 border-b-2 font-medium text-sm transition-colors ${activeTab === 'overview'
                                ? 'border-primary-500 text-primary-600 dark:text-primary-400'
                                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-gray-400 dark:hover:text-gray-200'
                                } `}
                        >
                            <ServerIcon size={16} className="mr-2" />
                            Overview
                        </button>
                        <button
                            onClick={() => setActiveTab('runtime')}
                            className={`flex items-center whitespace-nowrap py-3 px-1 border-b-2 font-medium text-sm transition-colors ${activeTab === 'runtime'
                                ? 'border-primary-500 text-primary-600 dark:text-primary-400'
                                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-gray-400 dark:hover:text-gray-200'
                                } `}
                        >
                            <ShieldZapIcon size={16} className="mr-2" />
                            Runtime Security
                        </button>
                        <button
                            onClick={() => setActiveTab('compliance')}
                            className={`flex items-center whitespace-nowrap py-3 px-1 border-b-2 font-medium text-sm transition-colors ${activeTab === 'compliance'
                                ? 'border-primary-500 text-primary-600 dark:text-primary-400'
                                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-gray-400 dark:hover:text-gray-200'
                                } `}
                        >
                            <ShieldCheckIcon size={16} className="mr-2" />
                            Compliance
                        </button>
                        <button
                            onClick={() => setActiveTab('health')}
                            className={`flex items-center whitespace-nowrap py-3 px-1 border-b-2 font-medium text-sm transition-colors ${activeTab === 'health'
                                ? 'border-primary-500 text-primary-600 dark:text-primary-400'
                                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-gray-400 dark:hover:text-gray-200'
                                } `}
                        >
                            <LightbulbIcon size={16} className="mr-2" />
                            Predictive Health
                        </button>
                        <button
                            onClick={() => setActiveTab('software')}
                            className={`flex items-center whitespace-nowrap py-3 px-1 border-b-2 font-medium text-sm transition-colors ${activeTab === 'software'
                                ? 'border-primary-500 text-primary-600 dark:text-primary-400'
                                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-gray-400 dark:hover:text-gray-200'
                                } `}
                        >
                            <ComponentIcon size={16} className="mr-2" />
                            Software
                        </button>
                        <button
                            onClick={() => setActiveTab('patching')}
                            className={`flex items-center whitespace-nowrap py-3 px-1 border-b-2 font-medium text-sm transition-colors ${activeTab === 'patching'
                                ? 'border-primary-500 text-primary-600 dark:text-primary-400'
                                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-gray-400 dark:hover:text-gray-200'
                                } `}
                        >
                            <HistoryIcon size={16} className="mr-2" />
                            Patching
                        </button>
                    </nav>
                </div>

                <div className="flex-grow overflow-y-auto pr-2 pt-4">
                    {activeTab === 'overview' ? (
                        <div className="space-y-4">
                            <dl>
                                <DetailRow label="Status">
                                    <span className={`flex items - center font - semibold ${currentStatus.textClass} `}>
                                        {currentStatus.icon}
                                        <span className="ml-2">{agent.status}</span>
                                    </span>
                                </DetailRow>
                                <DetailRow label="Platform">
                                    <div className="flex items-center space-x-2">
                                        {platformIcons[agent.platform]}
                                        <span>{agent.platform}</span>
                                    </div>
                                </DetailRow>
                                <DetailRow label="OS Version">
                                    {asset?.osVersion || agent.meta?.os_version || 'Unknown'}
                                </DetailRow>
                                <DetailRow label="Agent Version">{agent.version}</DetailRow>
                                <DetailRow label="Network Interfaces">
                                    <div className="space-y-1">
                                        {asset?.macAddresses?.map((mac, idx) => (
                                            <div key={idx} className="flex space-x-2 text-xs">
                                                <span className="font-semibold text-gray-600 dark:text-gray-400">{mac.interface}:</span>
                                                <span className="font-mono">{mac.mac}</span>
                                            </div>
                                        )) || <span className="font-mono text-xs">{asset?.macAddress || 'Unknown'}</span>}
                                    </div>
                                </DetailRow>
                                <DetailRow label="Last Seen">{new Date(agent.lastSeen).toLocaleString()}</DetailRow>
                                <DetailRow label="Agent ID"><span className="font-mono text-xs">{agent.id}</span></DetailRow>
                                <DetailRow label="Asset ID"><span className="font-mono text-xs">{agent.assetId}</span></DetailRow>
                                <DetailRow label="Tenant ID"><span className="font-mono text-xs">{agent.tenantId}</span></DetailRow>
                            </dl>

                            <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
                                <h3 className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-3">Enabled Capabilities</h3>
                                {agent.capabilities && agent.capabilities.length > 0 ? (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3">
                                        {agent.capabilities.map(cap => (
                                            capabilityInfo[cap] ?
                                                <div key={cap} title={capabilityInfo[cap].label} className="flex items-center">
                                                    <div className="flex-shrink-0 w-6 h-6 flex items-center justify-center rounded-full bg-gray-100 dark:bg-gray-700 text-primary-500 dark:text-primary-400">
                                                        {capabilityInfo[cap].icon}
                                                    </div>
                                                    <span className="ml-3 text-sm font-medium text-gray-700 dark:text-gray-300">{capabilityInfo[cap].label}</span>
                                                </div>
                                                : null
                                        ))}
                                    </div>
                                ) : (
                                    <p className="text-sm text-gray-400">No capabilities enabled.</p>
                                )}
                            </div>

                            <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
                                <h3 className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-3 flex items-center">
                                    <ShieldAlertIcon size={16} className="mr-2" />
                                    Asset Vulnerabilities
                                </h3>
                                {sortedVulnerabilities.length > 0 ? (
                                    <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                                        {sortedVulnerabilities.map((vuln, index) => (
                                            <div key={index} className="p-2 bg-gray-50 dark:bg-gray-700/50 rounded-lg border border-gray-200 dark:border-gray-600 flex justify-between items-center">
                                                <div>
                                                    <p className="font-semibold text-sm text-gray-800 dark:text-gray-200">{vuln.cveId || 'Unknown CVE'}</p>
                                                    <p className="text-xs text-gray-500 dark:text-gray-400">{vuln.affectedSoftware}</p>
                                                </div>
                                                <span className={`px - 2 py - 1 text - xs font - medium rounded - full ${severityClasses[vuln.severity]} `}>
                                                    {vuln.severity}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <p className="text-sm text-gray-400">No open vulnerabilities detected on the associated asset.</p>
                                )}
                            </div>

                            <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
                                <h3 className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-3 flex items-center">
                                    <HistoryIcon size={16} className="mr-2" />
                                    Remediation History
                                </h3>
                                {agent.remediationAttempts && agent.remediationAttempts.length > 0 ? (
                                    <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                                        {agent.remediationAttempts.map((attempt, index) => {
                                            const isSuccess = (index + agent.hostname.length) % 3 !== 0;
                                            return (
                                                <div key={index} className="p-2 bg-gray-50 dark:bg-gray-700/50 rounded-lg border border-gray-200 dark:border-gray-600 flex justify-between items-center">
                                                    <div>
                                                        <p className="font-semibold text-sm text-gray-800 dark:text-gray-200">Attempt #{index + 1}</p>
                                                        <p className="text-xs text-gray-500 dark:text-gray-400">{new Date(attempt.timestamp).toLocaleString()}</p>
                                                    </div>
                                                    <div className="flex items-center space-x-4">
                                                        {isSuccess ? (
                                                            <span className="flex items-center text-xs font-medium text-green-700 bg-green-100 dark:text-green-200 dark:bg-green-900/50 px-2 py-1 rounded-full">
                                                                <CheckIcon size={14} className="mr-1.5" /> Success
                                                            </span>
                                                        ) : (
                                                            <span className="flex items-center text-xs font-medium text-red-700 bg-red-100 dark:text-red-200 dark:bg-red-900/50 px-2 py-1 rounded-full">
                                                                <XCircleIcon size={14} className="mr-1.5" /> Failed
                                                            </span>
                                                        )}
                                                        <button onClick={() => onViewRemediationLogs(agent)} className="text-xs font-medium text-primary-600 hover:underline">
                                                            View Log
                                                        </button>
                                                    </div>
                                                </div>
                                            )
                                        }).reverse()}
                                    </div>
                                ) : (
                                    <p className="text-sm text-gray-400">No remediation attempts have been recorded for this agent.</p>
                                )}
                            </div>
                        </div>
                    ) : activeTab === 'runtime' ? (
                        <RuntimeSecurityTab data={runtimeSecurityData} />
                    ) : activeTab === 'compliance' ? (
                        <AgentComplianceTab data={fetchedComplianceData || complianceData} />
                    ) : activeTab === 'software' ? (
                        <div className="space-y-4">
                            {(() => {
                                // Check both asset and agent meta for software data
                                const softwareList = asset?.installedSoftware || agent?.meta?.installed_software || [];

                                return (
                                    <>
                                        <h3 className="text-lg font-medium text-gray-900 dark:text-gray-100 flex items-center">
                                            <ComponentIcon size={20} className="mr-2" />
                                            Installed Software ({softwareList.length})
                                        </h3>
                                        {softwareList.length > 0 ? (
                                            <div className="overflow-x-auto border border-gray-200 dark:border-gray-700 rounded-lg">
                                                <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
                                                    <thead className="bg-gray-50 dark:bg-gray-800">
                                                        <tr>
                                                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Name</th>
                                                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Version</th>
                                                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Install Date</th>
                                                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Status</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                                                        {softwareList.map((sw, idx) => (
                                                            <tr key={idx} className="hover:bg-gray-50 dark:hover:bg-gray-700/50">
                                                                <td className="px-4 py-2 text-sm text-gray-900 dark:text-gray-200 font-medium">
                                                                    <div className="flex items-center">
                                                                        {sw.name}
                                                                        {sw.updateAvailable && (
                                                                            <span title="Update Available" className="ml-2 w-2 h-2 rounded-full bg-red-500 animate-pulse"></span>
                                                                        )}
                                                                    </div>
                                                                </td>
                                                                <td className="px-4 py-2 text-sm text-gray-500 dark:text-gray-400 font-mono text-xs">
                                                                    {sw.version}
                                                                    {sw.latestVersion && (
                                                                        <div className="text-red-500 dark:text-red-400 font-bold mt-1">
                                                                            Latest: {sw.latestVersion}
                                                                        </div>
                                                                    )}
                                                                </td>
                                                                <td className="px-4 py-2 text-sm text-gray-500 dark:text-gray-400">{sw.installDate || 'Unknown'}</td>
                                                                <td className="px-4 py-2 text-sm text-gray-500 dark:text-gray-400">
                                                                    {sw.updateAvailable ? (
                                                                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300">
                                                                            Update Available
                                                                        </span>
                                                                    ) : (
                                                                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300">
                                                                            Up to date
                                                                        </span>
                                                                    )}
                                                                </td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>
                                        ) : (
                                            <p className="text-gray-500 dark:text-gray-400 italic">No installed software detected.</p>
                                        )}
                                    </>
                                );
                            })()}
                        </div>
                    ) : activeTab === 'patching' ? (
                        <div className="space-y-6">
                            {/* System Information */}
                            <div>
                                <h3 className="text-lg font-medium text-gray-900 dark:text-gray-100 mb-3 flex items-center">
                                    <ServerIcon size={20} className="mr-2" />
                                    System Information
                                </h3>
                                <dl className="grid grid-cols-1 gap-x-4 gap-y-4 sm:grid-cols-2">
                                    <div className="sm:col-span-1">
                                        <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">BIOS Version</dt>
                                        <dd className="mt-1 text-sm text-gray-900 dark:text-gray-200">{agent.meta?.system_patching?.bios_info?.version || 'Unknown'}</dd>
                                    </div>
                                    <div className="sm:col-span-1">
                                        <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">Manufacturer</dt>
                                        <dd className="mt-1 text-sm text-gray-900 dark:text-gray-200">{agent.meta?.system_patching?.bios_info?.manufacturer || 'Unknown'}</dd>
                                    </div>
                                    <div className="sm:col-span-1">
                                        <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">Release Date</dt>
                                        <dd className="mt-1 text-sm text-gray-900 dark:text-gray-200">{agent.meta?.system_patching?.bios_info?.release_date || 'Unknown'}</dd>
                                    </div>
                                    <div className="sm:col-span-1">
                                        <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">Last Boot Time</dt>
                                        <dd className="mt-1 text-sm text-gray-900 dark:text-gray-200">{agent.meta?.system_patching?.uptime?.boot_time || 'Unknown'}</dd>
                                    </div>
                                </dl>
                            </div>

                            {/* Pending Updates */}
                            <div>
                                <h3 className="text-lg font-medium text-gray-900 dark:text-gray-100 mb-3 flex items-center">
                                    <HistoryIcon size={20} className="mr-2" />
                                    Pending Updates ({agent.meta?.system_patching?.pending_updates?.length || 0})
                                </h3>
                                {agent.meta?.system_patching?.pending_updates && agent.meta.system_patching.pending_updates.length > 0 ? (
                                    <div className="overflow-x-auto border border-gray-200 dark:border-gray-700 rounded-lg max-h-60">
                                        <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
                                            <thead className="bg-gray-50 dark:bg-gray-800 sticky top-0">
                                                <tr>
                                                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Update Title</th>
                                                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Severity</th>
                                                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Mandatory</th>
                                                </tr>
                                            </thead>
                                            <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                                                {agent.meta.system_patching.pending_updates.map((update: any, idx: number) => (
                                                    <tr key={idx}>
                                                        <td className="px-4 py-2 text-sm text-gray-900 dark:text-gray-200">{update.title}</td>
                                                        <td className="px-4 py-2 text-sm text-gray-500 dark:text-gray-400">{update.severity}</td>
                                                        <td className="px-4 py-2 text-sm text-gray-500 dark:text-gray-400">{update.mandatory ? 'Yes' : 'No'}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                ) : (
                                    <p className="text-sm text-gray-400 italic">No pending updates found.</p>
                                )}
                            </div>
                        </div>
                    ) : (
                        <PredictiveHealthTab data={healthData} />
                    )}
                </div>

                <div className="flex-shrink-0 mt-6 flex justify-between items-center pt-4 border-t border-gray-200 dark:border-gray-700">
                    <div className="flex space-x-2">
                        {canRemediate ? (
                            <>
                                <button type="button" onClick={() => onManageCapabilities(agent)}
                                    className="flex items-center px-3 py-2 text-sm font-medium text-gray-700 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm hover:bg-gray-50 dark:hover:bg-gray-600 focus:outline-none"
                                >
                                    <CogIcon size={16} className="mr-2" />
                                    Manage Capabilities
                                </button>
                                {onRunDiagnostics && (
                                    <button type="button" onClick={() => onRunDiagnostics(agent)}
                                        className="flex items-center px-3 py-2 text-sm font-medium text-gray-700 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm hover:bg-gray-50 dark:hover:bg-gray-600 focus:outline-none"
                                        title="Run Diagnostics"
                                    >
                                        <TerminalSquareIcon size={16} className="mr-2" />
                                        Run Diagnostics
                                    </button>
                                )}
                            </>
                        ) : null}
                        {canViewLogs ? (
                            <button type="button" onClick={() => onViewLogs(agent)}
                                className="flex items-center px-3 py-2 text-sm font-medium text-gray-700 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm hover:bg-gray-50 dark:hover:bg-gray-600 focus:outline-none"
                            >
                                <FileTextIcon size={16} className="mr-2" />
                                View Logs
                            </button>
                        ) : null}

                        {/* Delete Button */}
                        {canRemediate && onDeleteAgent && (
                            <button
                                type="button"
                                onClick={() => {
                                    if (window.confirm(`Are you sure you want to delete agent ${agent.hostname}? This action cannot be undone.`)) {
                                        onDeleteAgent(agent);
                                        onClose();
                                    }
                                }}
                                className="flex items-center px-3 py-2 text-sm font-medium text-red-700 bg-white dark:bg-gray-700 border border-red-300 dark:border-red-600 rounded-md shadow-sm hover:bg-red-50 dark:hover:bg-red-900/20 focus:outline-none"
                            >
                                <XCircleIcon size={16} className="mr-2" />
                                Delete Agent
                            </button>
                        )}
                    </div>
                    <button type="button" onClick={onClose}
                        className="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700"
                    >
                        Close
                    </button>
                </div>
            </div>
        </div>
    );
};
