import React, { useMemo, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { Patch, PatchSeverity, Asset, PatchDeploymentJob, VulnerabilityScanJob } from '../types';
import { PatchList } from './PatchList';
import { ShieldAlertIcon, ShieldSearchIcon } from './icons';
import { DeployPatchesModal } from './DeployPatchesModal';
import { PatchDeploymentJobs } from './PatchDeploymentJobs';
import { AssetPatchStatusList } from './AssetPatchStatusList';
import { ScheduleScanModal } from './ScheduleScanModal';
import { VulnerabilityScanJobs } from './VulnerabilityScanJobs';
import AgentApprovalDashboard from './AgentApprovalDashboard'; // Integrated Approvals
import { ErrorBoundary } from './ErrorBoundary';



interface PatchManagementDashboardProps {
    patches: Patch[];
    assets: Asset[];
    patchDeploymentJobs: PatchDeploymentJob[];
    onSchedulePatchDeployment: (patchIds: string[], assetIds: string[], deploymentType: 'Immediate' | 'Scheduled', scheduleTime?: string) => Promise<void>;
    vulnerabilityScanJobs: VulnerabilityScanJob[];
    onScheduleVulnerabilityScan: (assetIds: string[], scanType: 'Immediate' | 'Scheduled', scheduleTime?: string) => Promise<void>;
}

export const PatchManagementDashboard: React.FC<PatchManagementDashboardProps> = ({ patches, assets, patchDeploymentJobs, onSchedulePatchDeployment, vulnerabilityScanJobs, onScheduleVulnerabilityScan }) => {
    const [selectedPatchIds, setSelectedPatchIds] = useState<Set<string>>(new Set());
    const [isDeployModalOpen, setIsDeployModalOpen] = useState(false);

    // New state for vulnerability scanning
    const [selectedAssetIds, setSelectedAssetIds] = useState<Set<string>>(new Set());
    const [isScanModalOpen, setIsScanModalOpen] = useState(false);
    const [scanScope, setScanScope] = useState<'selected' | 'all'>('selected');

    // Tab State
    const [activeTab, setActiveTab] = useState<'patches' | 'approvals'>('patches');

    const pendingPatches = patches.filter(p => p.status === 'Pending');

    const severityCounts = useMemo(() => {
        const counts: Record<string, number> = { Critical: 0, High: 0, Medium: 0, Low: 0 };
        pendingPatches.forEach(patch => {
            const sev = patch.severity as string;
            if (counts.hasOwnProperty(sev)) {
                counts[sev]++;
            } else {
                // Fallback for unknown severities
                counts['Medium']++;
            }
        });
        return counts;
    }, [pendingPatches]);

    const chartData = [
        { name: 'Critical', count: severityCounts.Critical, fill: '#ef4444' },
        { name: 'High', count: severityCounts.High, fill: '#f97316' },
        { name: 'Medium', count: severityCounts.Medium, fill: '#f59e0b' },
        { name: 'Low', count: severityCounts.Low, fill: '#3b82f6' },
    ];

    const affectedAssetsCount = new Set(pendingPatches.flatMap(p => p.affectedAssets || [])).size;

    const selectedPatches = useMemo(() => {
        return patches.filter(p => selectedPatchIds.has(p.id));
    }, [patches, selectedPatchIds]);

    const handleDeploy = (deploymentType: 'Immediate' | 'Scheduled', scheduleTime?: string) => {
        const assetIdsToPatch = new Set<string>();
        selectedPatches.forEach(patch => {
            patch.affectedAssets.forEach(assetId => assetIdsToPatch.add(assetId));
        });

        onSchedulePatchDeployment(
            Array.from(selectedPatchIds),
            Array.from(assetIdsToPatch),
            deploymentType,
            scheduleTime
        );
        setIsDeployModalOpen(false);
        setSelectedPatchIds(new Set());
    };

    // New logic for vulnerability scanning
    const handleToggleAssetSelection = (assetId: string) => {
        setSelectedAssetIds(prev => {
            const newSet = new Set(prev);
            if (newSet.has(assetId)) {
                newSet.delete(assetId);
            } else {
                newSet.add(assetId);
            }
            return newSet;
        });
    };

    const handleToggleAllAssets = (assetIds: string[]) => {
        if (assetIds.every(id => selectedAssetIds.has(id)) && assetIds.length > 0) {
            setSelectedAssetIds(new Set());
        } else {
            setSelectedAssetIds(new Set(assetIds));
        }
    };

    const openScanModal = (scope: 'selected' | 'all') => {
        setScanScope(scope);
        setIsScanModalOpen(true);
    };

    const handleScheduleScan = (scanType: 'Immediate' | 'Scheduled', scheduleTime?: string) => {
        const assetIdsToScan = scanScope === 'all' ? assets.map(a => a.id) : Array.from(selectedAssetIds);
        onScheduleVulnerabilityScan(
            assetIdsToScan,
            scanType,
            scheduleTime
        );
        setIsScanModalOpen(false);
        setSelectedAssetIds(new Set());
    };

    const scanAssetCount = scanScope === 'all' ? assets.length : selectedAssetIds.size;


    return (
        <div className="container mx-auto space-y-6">
            <div>
                <h2 className="text-2xl font-semibold text-gray-800 dark:text-white mb-2">Patch Management</h2>
                <p className="text-sm text-gray-500 dark:text-gray-400">Monitor, approve, and deploy security patches across all managed assets.</p>
            </div>

            {/* Tab Navigation */}
            <div className="flex space-x-1 border-b border-gray-200 dark:border-gray-700">
                <button
                    onClick={() => setActiveTab('patches')}
                    className={`px-4 py-2 text-sm font-medium rounded-t-lg transition-colors ${activeTab === 'patches'
                        ? 'bg-white dark:bg-gray-800 text-primary-600 dark:text-primary-400 border-t border-l border-r border-gray-200 dark:border-gray-700'
                        : 'text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700'
                        }`}
                >
                    Patches & Deployment
                </button>
                <button
                    onClick={() => setActiveTab('approvals')}
                    className={`px-4 py-2 text-sm font-medium rounded-t-lg transition-colors ${activeTab === 'approvals'
                        ? 'bg-white dark:bg-gray-800 text-primary-600 dark:text-primary-400 border-t border-l border-r border-gray-200 dark:border-gray-700'
                        : 'text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700'
                        }`}
                >
                    Agent Approvals
                    <span className="ml-2 bg-yellow-100 text-yellow-800 text-xs font-semibold px-2 py-0.5 rounded-full dark:bg-yellow-900/50 dark:text-yellow-400">
                        Agentic
                    </span>
                </button>
            </div>

            {/* TAB CONTENT: PATCHES */}
            {activeTab === 'patches' && (
                <div className="space-y-6">
                    <ErrorBoundary fallback={<div className="p-4 bg-red-50 text-red-800 rounded">Error loading charts</div>}>
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                            <div className="bg-white dark:bg-gray-800 p-4 rounded-lg shadow-md">
                                <h3 className="text-lg font-semibold flex items-center mb-4">
                                    Pending Patches by Severity
                                </h3>
                                <div className="h-64 w-full">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart
                                            data={chartData}
                                            layout="vertical"
                                            margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
                                        >
                                            <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.1} />
                                            <XAxis type="number" hide />
                                            <YAxis
                                                type="category"
                                                dataKey="name"
                                                stroke="#9ca3af"
                                                fontSize={12}
                                                width={80}
                                                tick={{ fill: '#9ca3af' }}
                                            />
                                            <Tooltip
                                                cursor={{ fill: 'rgba(128, 128, 128, 0.1)' }}
                                                contentStyle={{
                                                    backgroundColor: 'rgba(31, 41, 55, 0.9)',
                                                    border: 'none',
                                                    borderRadius: '0.5rem',
                                                    color: '#fff'
                                                }}
                                            />
                                            <Bar
                                                dataKey="count"
                                                fill="#3b82f6"
                                                radius={[0, 4, 4, 0]}
                                                barSize={20}
                                            />
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-6">
                                <div className="bg-white dark:bg-gray-800 p-4 rounded-lg shadow-md">
                                    <p className="text-sm text-gray-500 dark:text-gray-400">Total Pending Patches</p>
                                    <p className="text-3xl font-bold">{pendingPatches.length}</p>
                                </div>
                                <div className="bg-white dark:bg-gray-800 p-4 rounded-lg shadow-md">
                                    <p className="text-sm text-gray-500 dark:text-gray-400">Assets Affected</p>
                                    <p className="text-3xl font-bold">{affectedAssetsCount} / {assets.length}</p>
                                </div>
                                <div className="bg-white dark:bg-gray-800 p-4 rounded-lg shadow-md col-span-2">
                                    <p className="text-sm text-gray-500 dark:text-gray-400">Pending Critical Patches</p>
                                    <p className="text-3xl font-bold text-red-500">{severityCounts.Critical}</p>
                                </div>
                            </div>
                        </div>
                    </ErrorBoundary>

                    <ErrorBoundary fallback={<div className="p-4 bg-red-50 text-red-800 rounded">Error loading patch inventory</div>}>
                        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md">
                            <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex justify-between items-center">
                                <h3 className="text-lg font-semibold flex items-center">
                                    <ShieldAlertIcon className="mr-2 text-primary-500" />
                                    Patch Inventory
                                </h3>
                                <button
                                    onClick={() => setIsDeployModalOpen(true)}
                                    disabled={selectedPatchIds.size === 0}
                                    className="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 disabled:bg-gray-400 disabled:cursor-not-allowed"
                                >
                                    Deploy {selectedPatchIds.size > 0 ? `(${selectedPatchIds.size})` : ''} Selected
                                </button>
                            </div>
                            <PatchList
                                patches={patches}
                                selectedPatchIds={selectedPatchIds}
                                onSetSelectedPatchIds={setSelectedPatchIds}
                            />
                        </div>
                    </ErrorBoundary>

                    <ErrorBoundary fallback={<div className="p-4 bg-red-50 text-red-800 rounded">Error loading deployment jobs</div>}>
                        <PatchDeploymentJobs jobs={patchDeploymentJobs} />
                    </ErrorBoundary>

                    <ErrorBoundary fallback={<div className="p-4 bg-red-50 text-red-800 rounded">Error loading asset status</div>}>
                        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md">
                            <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex justify-between items-center">
                                <h3 className="text-lg font-semibold flex items-center">
                                    <ShieldSearchIcon className="mr-2 text-primary-500" />
                                    Asset Patch Status & Vulnerability Scanning
                                </h3>
                                <div className="flex items-center space-x-2">
                                    <button
                                        onClick={() => openScanModal('selected')}
                                        disabled={selectedAssetIds.size === 0}
                                        className="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 focus:outline-none disabled:bg-gray-400 disabled:cursor-not-allowed"
                                    >
                                        Scan Selected ({selectedAssetIds.size})
                                    </button>
                                    <button
                                        onClick={() => openScanModal('all')}
                                        className="px-4 py-2 text-sm font-medium text-primary-700 bg-primary-100 rounded-lg hover:bg-primary-200 dark:bg-primary-900/50 dark:text-primary-300"
                                    >
                                        Scan All Assets
                                    </button>
                                </div>
                            </div>
                            <AssetPatchStatusList
                                assets={assets}
                                selectedAssetIds={selectedAssetIds}
                                onToggleSelection={handleToggleAssetSelection}
                                onToggleAll={handleToggleAllAssets}
                            />
                        </div>
                    </ErrorBoundary>

                    <ErrorBoundary fallback={<div className="p-4 bg-red-50 text-red-800 rounded">Error loading scan jobs</div>}>
                        <VulnerabilityScanJobs jobs={vulnerabilityScanJobs} />
                    </ErrorBoundary>

                    <DeployPatchesModal
                        isOpen={isDeployModalOpen}
                        onClose={() => setIsDeployModalOpen(false)}
                        patchesToDeploy={selectedPatches}
                        assets={assets}
                        onDeploy={handleDeploy}
                    />

                    <ScheduleScanModal
                        isOpen={isScanModalOpen}
                        onClose={() => setIsScanModalOpen(false)}
                        onSchedule={handleScheduleScan}
                        assetCount={scanAssetCount}
                    />
                </div>
            )}

            {/* TAB CONTENT: APPROVALS */}
            {activeTab === 'approvals' && (
                <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-4 min-h-[600px]">
                    <AgentApprovalDashboard />
                </div>
            )}

        </div>
    );
};

export default PatchManagementDashboard;
