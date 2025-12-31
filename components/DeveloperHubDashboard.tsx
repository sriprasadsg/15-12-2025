import React from 'react';
import { ApiDocEndpoint } from '../types';
import { BookKeyIcon } from './icons';

interface DeveloperHubDashboardProps {
    endpoints: ApiDocEndpoint[];
}

const MethodBadge: React.FC<{ method: ApiDocEndpoint['method'] }> = ({ method }) => {
    const colors: Record<ApiDocEndpoint['method'], string> = {
        GET: 'bg-green-100 text-green-800 dark:bg-green-900/50 dark:text-green-300',
        POST: 'bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-300',
        PUT: 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300',
        DELETE: 'bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-300',
    };
    return (
        <span className={`px-2 py-1 text-xs font-bold rounded-md ${colors[method]}`}>
            {method}
        </span>
    );
};

export const DeveloperHubDashboard: React.FC<DeveloperHubDashboardProps> = ({ endpoints }) => {
    return (
        <div className="container mx-auto">
            <h2 className="text-2xl font-semibold text-gray-800 dark:text-white mb-2 flex items-center">
                <BookKeyIcon size={24} className="mr-3 text-primary-500" />
                Developer Hub & API Documentation
            </h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
                Explore the Omni-Agent AI Platform API to build custom integrations and automations.
            </p>

            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md">
                <div className="p-4 border-b border-gray-200 dark:border-gray-700">
                    <h3 className="text-lg font-semibold">API Endpoints</h3>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left text-gray-500 dark:text-gray-400">
                        <thead className="text-xs text-gray-700 uppercase bg-gray-50 dark:bg-gray-700 dark:text-gray-400">
                            <tr>
                                <th scope="col" className="px-6 py-3 w-32">Method</th>
                                <th scope="col" className="px-6 py-3">Path</th>
                                <th scope="col" className="px-6 py-3">Description</th>
                            </tr>
                        </thead>
                        <tbody>
                            {endpoints.map(endpoint => (
                                <tr key={endpoint.id} className="bg-white dark:bg-gray-800 border-b dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600/50">
                                    <td className="px-6 py-4">
                                        <MethodBadge method={endpoint.method} />
                                    </td>
                                    <td className="px-6 py-4 font-mono text-gray-800 dark:text-gray-200">
                                        {endpoint.path}
                                    </td>
                                    <td className="px-6 py-4 text-gray-600 dark:text-gray-300">
                                        {endpoint.description}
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
