import React from 'react';
import { AttackPath } from '../types';
import { NetworkIcon, ShieldAlertIcon, BoxIcon } from './icons';

interface AttackPathDashboardProps {
    attackPaths: AttackPath[];
}

const NodeCard: React.FC<{ node: AttackPath['nodes'][0] }> = ({ node }) => {
    const icons = {
        'Public Asset': <ShieldAlertIcon className="text-red-500" size={20} />,
        'Internal Service': <BoxIcon className="text-blue-500" size={20} />,
        'Database': <BoxIcon className="text-purple-500" size={20} />,
        'Crown Jewel': <ShieldAlertIcon className="text-yellow-400" size={20} />,
    };

    return (
        <div className="bg-white dark:bg-gray-800 p-3 rounded-lg shadow-md border border-gray-200 dark:border-gray-700 flex items-center">
            <div className="mr-3">{icons[node.type] || <BoxIcon size={20} />}</div>
            <div>
                <p className="font-semibold text-sm text-gray-800 dark:text-gray-200">{node.label}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400">{node.type}</p>
            </div>
        </div>
    );
};


export const AttackPathDashboard: React.FC<AttackPathDashboardProps> = ({ attackPaths }) => {
    
    // For simplicity, we'll just show the first attack path
    const displayPath = attackPaths[0];
    if(!displayPath) return <div>No attack paths found.</div>

    return (
        <div className="container mx-auto">
            <h2 className="text-2xl font-semibold text-gray-800 dark:text-white mb-2 flex items-center">
                <NetworkIcon size={24} className="mr-3 text-primary-500" />
                Attack Path Analysis
            </h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
                Visualize potential adversary paths to your crown jewel assets.
            </p>

            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6">
                <h3 className="text-lg font-semibold mb-4">Scenario: {displayPath.name}</h3>
                <div className="relative h-auto border border-gray-200 dark:border-gray-700 rounded-lg p-4 bg-gray-50 dark:bg-gray-900/50 overflow-auto">
                    <p className="text-center text-sm text-gray-500 dark:text-gray-400">
                        (This is a simplified representation of the attack path)
                    </p>
                    <div className="mt-4 flex flex-col items-center space-y-2">
                        {displayPath.nodes.map((node, index) => (
                            <React.Fragment key={node.id}>
                                <div className="w-72">
                                    <NodeCard node={node} />
                                </div>
                                {index < displayPath.nodes.length - 1 && (
                                    <div className="h-10 w-px bg-gray-300 dark:bg-gray-600 relative">
                                        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-gray-50 dark:bg-gray-900/50 px-2">
                                            <p className="text-xs text-center text-gray-500 dark:text-gray-400">{displayPath.edges.find(e => e.from === node.id)?.label}</p>
                                        </div>
                                    </div>
                                )}
                            </React.Fragment>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
};
