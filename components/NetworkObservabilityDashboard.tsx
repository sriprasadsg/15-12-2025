import React, { useState, useMemo } from 'react';
import { NetworkDevice } from '../types';
import { NetworkIcon, PlusCircleIcon } from './icons';
import { AddNetworkDeviceModal } from './AddNetworkDeviceModal';
import { NetworkDeviceList } from './NetworkDeviceList';
import { ConfigurationChangeFeed } from './ConfigurationChangeFeed';
import { NetworkVulnerabilityList } from './NetworkVulnerabilityList';

interface NetworkObservabilityDashboardProps {
    networkDevices: NetworkDevice[];
    onAddDevice: (deviceData: Omit<NetworkDevice, 'id' | 'tenantId' | 'status' | 'lastSeen' | 'interfaces' | 'configBackups' | 'vulnerabilities'>) => void;
    onRefresh?: () => void;
}

const StatCard: React.FC<{ title: string; value: string | number; }> = ({ title, value }) => (
    <div className="bg-white dark:bg-gray-800 p-4 rounded-lg shadow-md">
        <p className="text-sm text-gray-500 dark:text-gray-400">{title}</p>
        <p className="text-2xl font-bold">{value}</p>
    </div>
);

import * as api from '../services/apiService';

export const NetworkObservabilityDashboard: React.FC<NetworkObservabilityDashboardProps> = ({ networkDevices, onAddDevice, onRefresh }) => {
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [isScanning, setIsScanning] = useState(false);

    const stats = useMemo(() => {
        const total = networkDevices.length;
        const up = networkDevices.filter(d => d.status === 'Up').length;
        const withChanges = networkDevices.filter(d => d.configBackups.some(c => c.diff !== null)).length;
        const withVulns = networkDevices.filter(d => d.vulnerabilities.length > 0).length;
        return { total, up, withChanges, withVulns };
    }, [networkDevices]);

    const handleSaveDevice = (deviceData: Omit<NetworkDevice, 'id' | 'tenantId' | 'status' | 'lastSeen' | 'interfaces' | 'configBackups' | 'vulnerabilities'>) => {
        onAddDevice(deviceData);
        setIsAddModalOpen(false);
    };



    const handleScan = async () => {
        setIsScanning(true);
        try {
            console.log("Initiating server-side scan...");
            await api.triggerServerNetworkScan();

            // Poll for results (simple delay for now)
            setTimeout(() => {
                if (onRefresh) onRefresh();
                setIsScanning(false);
            }, 5000);

        } catch (e) {
            console.error("Scan failed", e);
            setIsScanning(false);
        }
    };

    return (
        <div className="container mx-auto">
            <div className="flex justify-between items-center mb-2">
                <h2 className="text-2xl font-semibold text-gray-800 dark:text-white">Network Observability</h2>
                <div className="flex space-x-2">
                    {onRefresh && (
                        <button
                            onClick={onRefresh}
                            className="flex items-center px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 dark:bg-gray-800 dark:text-white dark:border-gray-600 dark:hover:bg-gray-700"
                        >
                            Refresh List
                        </button>
                    )}
                    <button
                        onClick={handleScan}
                        disabled={isScanning}
                        className={`flex items-center px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 ${isScanning ? 'opacity-50 cursor-not-allowed' : ''}`}
                    >
                        {isScanning ? 'Scanning...' : 'Scan Network'}
                    </button>
                    <button
                        onClick={() => setIsAddModalOpen(true)}
                        className="flex items-center px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700"
                    >
                        <PlusCircleIcon size={16} className="mr-2" />
                        Add Network Device
                    </button>
                </div>
            </div>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">Agentless monitoring for routers, switches, and firewalls.</p>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6 mb-6">
                <StatCard title="Total Devices" value={stats.total} />
                <StatCard title="Devices Up" value={`${stats.up} / ${stats.total}`} />
                <StatCard title="Devices with Config Changes" value={stats.withChanges} />
                <StatCard title="Devices with Vulnerabilities" value={stats.withVulns} />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2">
                    <NetworkDeviceList devices={networkDevices} />
                </div>
                <div className="space-y-6">
                    <ConfigurationChangeFeed devices={networkDevices} />
                    <NetworkVulnerabilityList devices={networkDevices} />
                </div>
            </div>

            <AddNetworkDeviceModal
                isOpen={isAddModalOpen}
                onClose={() => setIsAddModalOpen(false)}
                onSave={handleSaveDevice}
            />
        </div>
    );
};