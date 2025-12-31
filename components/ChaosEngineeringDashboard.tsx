import React, { useState } from 'react';
import { ChaosExperiment } from '../types';
import { BombIcon, TestTubeIcon, ZapIcon, CheckIcon, XCircleIcon, CogIcon, ClockIcon } from './icons';

interface ChaosEngineeringDashboardProps {
    experiments: ChaosExperiment[];
}

const statusInfo: Record<ChaosExperiment['status'], { icon: React.ReactNode; classes: string; }> = {
    Scheduled: { icon: <ClockIcon size={14} />, classes: 'bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-300' },
    Running: { icon: <CogIcon size={14} className="animate-spin" />, classes: 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300' },
    Completed: { icon: <CheckIcon size={14} />, classes: 'bg-green-100 text-green-800 dark:bg-green-900/50 dark:text-green-300' },
    Failed: { icon: <XCircleIcon size={14} />, classes: 'bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-300' },
};


export const ChaosEngineeringDashboard: React.FC<ChaosEngineeringDashboardProps> = ({ experiments }) => {
    
    return (
        <div className="container mx-auto">
            <h2 className="text-2xl font-semibold text-gray-800 dark:text-white mb-2">Chaos Engineering</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">Proactively test system resilience by injecting controlled failures.</p>

            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md">
                 <div className="p-4 border-b border-gray-200 dark:border-gray-700">
                    <h3 className="text-lg font-semibold flex items-center">
                        <BombIcon className="mr-2 text-primary-500" />
                        Experiment History
                    </h3>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left text-gray-500 dark:text-gray-400">
                        <thead className="text-xs text-gray-700 uppercase bg-gray-50 dark:bg-gray-700 dark:text-gray-400">
                            <tr>
                                <th scope="col" className="px-6 py-3">Experiment</th>
                                <th scope="col" className="px-6 py-3">Type</th>
                                <th scope="col" className="px-6 py-3">Target</th>
                                <th scope="col" className="px-6 py-3">Last Run</th>
                                <th scope="col" className="px-6 py-3">Status</th>
                                <th scope="col" className="px-6 py-3">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {experiments.map(exp => (
                                <tr key={exp.id} className="bg-white dark:bg-gray-800 border-b dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600/50">
                                    <td className="px-6 py-4 font-semibold text-gray-800 dark:text-gray-200">{exp.name}</td>
                                    <td className="px-6 py-4"><span className="font-mono text-xs px-2 py-1 bg-gray-100 dark:bg-gray-900 rounded-md">{exp.type}</span></td>
                                    <td className="px-6 py-4 font-mono text-xs">{exp.target}</td>
                                    <td className="px-6 py-4">{new Date(exp.lastRun).toLocaleString()}</td>
                                    <td className="px-6 py-4">
                                        <span className={`inline-flex items-center px-2 py-1 text-xs font-medium rounded-full ${statusInfo[exp.status].classes}`}>
                                            {statusInfo[exp.status].icon} <span className="ml-1.5">{exp.status}</span>
                                        </span>
                                    </td>
                                    <td className="px-6 py-4">
                                        <button className="flex items-center text-xs font-medium text-white bg-primary-600 rounded-md hover:bg-primary-700 px-2.5 py-1">
                                            <ZapIcon size={14} className="mr-1.5" />
                                            Run Again
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};
