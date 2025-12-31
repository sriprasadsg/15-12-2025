
import React from 'react';
import { NetworkDevice, NetworkDeviceStatus } from '../types';
import { CheckIcon, XCircleIcon } from './icons';

interface NetworkDeviceListProps {
    devices: NetworkDevice[];
}

const statusInfo: Record<NetworkDeviceStatus, { icon: React.ReactNode; classes: string; }> = {
    Up: { icon: <CheckIcon size={14} />, classes: 'bg-green-100 text-green-800 dark:bg-green-900/50 dark:text-green-300' },
    Down: { icon: <XCircleIcon size={14} />, classes: 'bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-300' },
    Warning: { icon: <XCircleIcon size={14} />, classes: 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300' },
};


export const NetworkDeviceList: React.FC<NetworkDeviceListProps> = ({ devices }) => {
    return (
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md">
            <div className="p-4 border-b border-gray-200 dark:border-gray-700">
                <h3 className="text-lg font-semibold">Device Inventory</h3>
            </div>
            <div className="overflow-x-auto">
                <table className="w-full text-sm text-left text-gray-500 dark:text-gray-400">
                    <thead className="text-xs text-gray-700 uppercase bg-gray-50 dark:bg-gray-700 dark:text-gray-400">
                        <tr>
                            <th scope="col" className="px-6 py-3">Status</th>
                            <th scope="col" className="px-6 py-3">Hostname</th>
                            <th scope="col" className="px-6 py-3">Type</th>
                            <th scope="col" className="px-6 py-3">Model</th>
                            <th scope="col" className="px-6 py-3">IP Address</th>
                        </tr>
                    </thead>
                    <tbody>
                        {devices.map(device => (
                            <tr key={device.id} className="bg-white dark:bg-gray-800 border-b dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600/50">
                                <td className="px-6 py-4">
                                    <span className={`inline-flex items-center px-2 py-1 text-xs font-medium rounded-full ${statusInfo[device.status].classes}`}>
                                        {statusInfo[device.status].icon} <span className="ml-1.5">{device.status}</span>
                                    </span>
                                </td>
                                <td className="px-6 py-4 font-semibold text-gray-800 dark:text-gray-200">{device.hostname}</td>
                                <td className="px-6 py-4">{device.deviceType}</td>
                                <td className="px-6 py-4">{device.model}</td>
                                <td className="px-6 py-4 font-mono text-xs">{device.ipAddress}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
};
