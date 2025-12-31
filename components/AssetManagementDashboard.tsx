import React, { useState, useEffect, useMemo } from 'react';
import { Asset, Patch, Filter, VulnerabilityScanJob } from '../types';
import { AssetList } from './AssetList';
import { AssetDetail } from './AssetDetail';
import { DatabaseIcon, ShieldSearchIcon, XCircleIcon, FilterIcon, ClockIcon } from './icons';
import { ScheduleScanModal } from './ScheduleScanModal';
import { VulnerabilityScanJobs } from './VulnerabilityScanJobs';

interface AssetManagementDashboardProps {
    assets: Asset[];
    patches: Patch[];
    onRunVulnerabilityScan: (assetId: string) => Promise<void>;
    filters: Filter[];
    onClearFilters: () => void;
    vulnerabilityScanJobs: VulnerabilityScanJob[];
    onScheduleVulnerabilityScan: (assetIds: string[], scanType: 'Immediate' | 'Scheduled', scheduleTime?: string) => Promise<void>;
}

export const AssetManagementDashboard: React.FC<AssetManagementDashboardProps> = ({
    assets,
    patches,
    onRunVulnerabilityScan,
    filters,
    onClearFilters,
    vulnerabilityScanJobs,
    onScheduleVulnerabilityScan
}) => {
    const [selectedAsset, setSelectedAsset] = useState<Asset | null>(null);
    const [osFilter, setOsFilter] = useState<'All' | 'Linux' | 'Windows'>('All');

    // Scheduling state
    const [isScanModalOpen, setIsScanModalOpen] = useState(false);
    const [assetsToScan, setAssetsToScan] = useState<string[]>([]);

    const osTypes = useMemo(() => {
        const types = new Set(assets.map(a => (a.osName || '').includes('Windows') ? 'Windows' : 'Linux'));
        return Array.from(types);
    }, [assets]);

    // Deduplicate assets by ID (keep most recent based on lastScanned)
    const deduplicatedAssets = useMemo(() => {
        const assetMap = new Map<string, Asset>();
        assets.forEach(asset => {
            const existing = assetMap.get(asset.id);
            if (!existing) {
                assetMap.set(asset.id, asset);
            } else {
                // Keep the one with the most recent lastScanned timestamp
                const existingDate = new Date(existing.lastScanned || 0).getTime();
                const currentDate = new Date(asset.lastScanned || 0).getTime();
                if (currentDate > existingDate) {
                    assetMap.set(asset.id, asset);
                }
            }
        });
        return Array.from(assetMap.values());
    }, [assets]);

    const filteredAssets = useMemo(() => {
        let tempAssets = [...deduplicatedAssets];

        // Apply local OS filter
        if (osFilter !== 'All') {
            tempAssets = tempAssets.filter(asset => {
                const os = (asset.osName || '').includes('Windows') ? 'Windows' : 'Linux';
                return os === osFilter;
            });
        }

        // Apply AI-driven filters from props
        if (filters.length === 0) {
            return tempAssets;
        }

        return tempAssets.filter(asset => {
            return filters.every(filter => {
                if (filter.type === 'vulnerability_severity') {
                    return asset.vulnerabilities?.some(v => v.severity === filter.value && v.status === 'Open') ?? false;
                }
                return true;
            });
        });
    }, [deduplicatedAssets, filters, osFilter]);

    useEffect(() => {
        if (selectedAsset) {
            // Check if the currently selected asset has been updated in the new list
            const updatedAsset = filteredAssets.find(a => a.id === selectedAsset.id);
            if (updatedAsset && updatedAsset !== selectedAsset) {
                setSelectedAsset(updatedAsset);
            } else if (!updatedAsset) {
                // Selected asset no longer exists in filter
                setSelectedAsset(filteredAssets[0] || null);
            }
        } else if (filteredAssets.length > 0) {
            // Initial selection
            setSelectedAsset(filteredAssets[0] || null);
        }
    }, [filteredAssets, selectedAsset]);

    const osDistribution = filteredAssets.reduce((acc, asset) => {
        const os = (asset.osName || '').includes('Windows') ? 'Windows' : 'Linux';
        acc[os] = (acc[os] || 0) + 1;
        return acc;
    }, {} as Record<string, number>);

    const outdatedAssets = filteredAssets.filter(a => {
        if (!a.lastScanned) return true; // Never scanned is outdated
        const lastScanned = new Date(a.lastScanned);
        if (isNaN(lastScanned.getTime())) return true; // Invalid date is outdated

        const hoursSinceScan = (new Date().getTime() - lastScanned.getTime()) / (1000 * 60 * 60);
        return hoursSinceScan > 24;
    });
    const assetsNeedingScanCount = outdatedAssets.length;

    const totalVulnerabilities = filteredAssets.reduce((sum, asset) => sum + (asset.vulnerabilities?.filter(v => v.status === 'Open').length || 0), 0);

    const handleOpenScanModal = (target: 'all' | 'outdated') => {
        if (target === 'outdated') {
            setAssetsToScan(outdatedAssets.map(a => a.id));
        } else {
            setAssetsToScan(filteredAssets.map(a => a.id));
        }
        setIsScanModalOpen(true);
    };

    const handleScheduleScan = async (scanType: 'Immediate' | 'Scheduled', scheduleTime?: string) => {
        try {
            await onScheduleVulnerabilityScan(assetsToScan, scanType, scheduleTime);
        } catch (error) {
            console.error('Failed to schedule scan:', error);
            alert(`Failed to schedule vulnerability scan: ${error instanceof Error ? error.message : 'Unknown error'}`);
        } finally {
            setIsScanModalOpen(false);
            setAssetsToScan([]);
        }
    };

    const handleSelectAsset = (asset: Asset) => {
        setSelectedAsset(asset);
    };


    return (
        <div className="container mx-auto space-y-6">
            <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
                <div>
                    <h2 className="text-2xl font-semibold text-gray-800 dark:text-white">Asset Management</h2>
                    <p className="text-sm text-gray-500 dark:text-gray-400">A complete inventory of all hardware and software across the enterprise.</p>
                </div>
                <div className="flex space-x-3">
                    {assetsNeedingScanCount > 0 && (
                        <button
                            onClick={() => handleOpenScanModal('outdated')}
                            className="flex items-center justify-center px-4 py-2 text-sm font-medium text-white bg-amber-600 rounded-lg hover:bg-amber-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-amber-500"
                        >
                            <ClockIcon size={16} className="mr-2" />
                            Schedule Scan ({assetsNeedingScanCount} Outdated)
                        </button>
                    )}
                    <button
                        onClick={() => handleOpenScanModal('all')}
                        className="flex items-center justify-center px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500"
                    >
                        <ShieldSearchIcon size={16} className="mr-2" />
                        Scan All Assets
                    </button>
                </div>
            </div>

            {filters.length > 0 && (
                <div className="p-3 bg-primary-50 dark:bg-primary-900/50 rounded-lg flex items-center justify-between border border-primary-200 dark:border-primary-800">
                    <div className="flex items-center space-x-2">
                        <span className="font-semibold text-sm text-primary-800 dark:text-primary-200">Active AI Filter:</span>
                        {filters.map((filter, index) => (
                            <span key={index} className="px-2 py-1 text-xs font-medium rounded-full bg-primary-100 text-primary-700 dark:bg-primary-900 dark:text-primary-200">
                                {filter.type}: <strong>{filter.value}</strong>
                            </span>
                        ))}
                    </div>
                    <button onClick={onClearFilters} className="flex items-center text-xs font-medium text-primary-600 hover:text-primary-800">
                        <XCircleIcon size={14} className="mr-1" />
                        Clear Filter
                    </button>
                </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
                <div className="bg-white dark:bg-gray-800 p-4 rounded-lg shadow-md">
                    <p className="text-sm text-gray-500 dark:text-gray-400">Total Assets</p>
                    <p className="text-2xl font-bold">{filteredAssets.length}</p>
                </div>
                <div className="bg-white dark:bg-gray-800 p-4 rounded-lg shadow-md">
                    <p className="text-sm text-gray-500 dark:text-gray-400">OS Distribution</p>
                    <p className="text-xl font-bold">
                        {osDistribution['Linux'] || 0} Linux / {osDistribution['Windows'] || 0} Windows
                    </p>
                </div>
                <div className="bg-white dark:bg-gray-800 p-4 rounded-lg shadow-md">
                    <p className="text-sm text-gray-500 dark:text-gray-400">Open Vulnerabilities</p>
                    <p className="text-2xl font-bold text-red-500">{totalVulnerabilities}</p>
                </div>
                <div className="bg-white dark:bg-gray-800 p-4 rounded-lg shadow-md">
                    <p className="text-sm text-gray-500 dark:text-gray-400">Assets Needing Scan</p>
                    <p className="text-2xl font-bold text-amber-500">{assetsNeedingScanCount}</p>
                </div>
            </div>

            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-4 flex items-center space-x-4">
                <div className="flex items-center">
                    <FilterIcon size={16} className="text-gray-400 mr-2" />
                    <label htmlFor="os-filter" className="text-sm font-medium text-gray-700 dark:text-gray-300">
                        Filter by Operating System:
                    </label>
                </div>
                <select
                    id="os-filter"
                    value={osFilter}
                    onChange={(e) => setOsFilter(e.target.value as 'All' | 'Linux' | 'Windows')}
                    className="w-full md:w-auto px-3 py-2 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm sm:text-sm"
                >
                    <option value="All">All Operating Systems</option>
                    {osTypes.map(os => (
                        <option key={os} value={os}>{os}</option>
                    ))}
                </select>
            </div>


            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-1">
                    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md">
                        <div className="p-4 border-b border-gray-200 dark:border-gray-700">
                            <h3 className="text-lg font-semibold flex items-center">
                                <DatabaseIcon className="mr-2 text-primary-500" />
                                Asset Registry
                            </h3>
                        </div>
                        <AssetList
                            assets={filteredAssets}
                            selectedAsset={selectedAsset}
                            onSelectAsset={handleSelectAsset}
                            onRunVulnerabilityScan={onRunVulnerabilityScan}
                        />
                    </div>
                </div>
                <div className="lg:col-span-2">
                    {selectedAsset ? (
                        <AssetDetail asset={selectedAsset} patches={patches} onRunScan={onRunVulnerabilityScan} />
                    ) : (
                        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md h-full flex items-center justify-center">
                            <div className="text-center text-gray-500 dark:text-gray-400 p-8">
                                <DatabaseIcon size={48} className="mx-auto text-gray-400 dark:text-gray-500" />
                                <p className="mt-4">
                                    {filteredAssets.length > 0 ? 'Select an asset to view its details.' : 'No assets match the current filters.'}
                                </p>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            <VulnerabilityScanJobs jobs={vulnerabilityScanJobs} />

            <ScheduleScanModal
                isOpen={isScanModalOpen}
                onClose={() => setIsScanModalOpen(false)}
                onSchedule={handleScheduleScan}
                assetCount={assetsToScan.length}
            />
        </div>
    );
};