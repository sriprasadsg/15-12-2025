import React from 'react';
import { CheckIcon, XIcon, AlertTriangleIcon, ShieldCheckIcon } from './icons';

export interface ComplianceRule {
    id: string;
    title: string;
    status: 'passed' | 'failed' | 'warning';
    category: string;
    description?: string;
    remediation?: string; // Added remediation field
    evidence?: string;
}

export interface ComplianceData {
    score: number;
    total_rules: number;
    passed: number;
    failed: number;
    warnings: number;
    rules: ComplianceRule[];
    framework: string;
}

interface AgentComplianceTabProps {
    data?: ComplianceData;
}

export const AgentComplianceTab: React.FC<AgentComplianceTabProps> = ({ data }) => {
    if (!data || !data.rules) {
        return (
            <div className="text-center py-8 text-gray-500 dark:text-gray-400">
                <ShieldCheckIcon size={48} className="mx-auto mb-3 opacity-50" />
                <p>No compliance data available</p>
                <p className="text-sm mt-1">Data will appear once the agent reports compliance status</p>
            </div>
        );
    }

    const getStatusIcon = (status: string) => {
        switch (status) {
            case 'passed':
                return <CheckIcon size={16} className="text-green-600 dark:text-green-400" />;
            case 'failed':
                return <XIcon size={16} className="text-red-600 dark:text-red-400" />;
            case 'warning':
                return <AlertTriangleIcon size={16} className="text-yellow-600 dark:text-yellow-400" />;
            default:
                return null;
        }
    };

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'passed':
                return 'bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-300';
            case 'failed':
                return 'bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-300';
            case 'warning':
                return 'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-800 dark:text-yellow-300';
            default:
                return 'bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-300';
        }
    };

    const categories = [...new Set(data.rules.map(r => r.category))];

    return (
        <div className="space-y-6">
            <div className="bg-gradient-to-br from-primary-50 to-primary-100 dark:from-primary-900/20 dark:to-primary-800/20 rounded-lg p-6 border border-primary-200 dark:border-primary-700">
                <div className="flex items-center justify-between">
                    <div>
                        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                            {data.framework} Compliance Score
                        </h3>
                        <div className="flex items-baseline space-x-3">
                            <div className="text-5xl font-bold text-primary-600 dark:text-primary-400">
                                {data.score}%
                            </div>
                            <div className="text-sm text-gray-600 dark:text-gray-400">
                                {data.passed} of {data.total_rules} checks passed
                            </div>
                        </div>
                    </div>
                    <ShieldCheckIcon size={64} className="text-primary-500 opacity-20" />
                </div>

                <div className="mt-4">
                    <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-3">
                        <div
                            className="bg-primary-600 h-3 rounded-full transition-all duration-500"
                            style={{ width: `${data.score}%` }}
                        />
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
                <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg p-4">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-green-600 dark:text-green-400 font-medium">Passed</p>
                            <p className="text-2xl font-bold text-green-700 dark:text-green-300">{data.passed}</p>
                        </div>
                        <CheckIcon size={32} className="text-green-500 opacity-50" />
                    </div>
                </div>

                <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-red-600 dark:text-red-400 font-medium">Failed</p>
                            <p className="text-2xl font-bold text-red-700 dark:text-red-300">{data.failed}</p>
                        </div>
                        <XIcon size={32} className="text-red-500 opacity-50" />
                    </div>
                </div>

                <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-4">
                    <div className="flex items-center justify-between">
                        <div>
                            <p className="text-sm text-yellow-600 dark:text-yellow-400 font-medium">Warnings</p>
                            <p className="text-2xl font-bold text-yellow-700 dark:text-yellow-300">{data.warnings}</p>
                        </div>
                        <AlertTriangleIcon size={32} className="text-yellow-500 opacity-50" />
                    </div>
                </div>
            </div>

            <div>
                <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">Compliance Rules</h4>
                <div className="space-y-4">
                    {categories.map(category => {
                        const categoryRules = data.rules.filter(r => r.category === category);
                        const failedRules = categoryRules.filter(r => r.status === 'failed');

                        return (
                            <div key={category} className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden">
                                <div className="bg-gray-50 dark:bg-gray-700/50 px-4 py-3 border-b border-gray-200 dark:border-gray-700">
                                    <div className="flex items-center justify-between">
                                        <h5 className="font-medium text-gray-900 dark:text-white">{category}</h5>
                                        <span className="text-sm text-gray-500 dark:text-gray-400">
                                            {categoryRules.length} rules
                                            {failedRules.length > 0 && (
                                                <span className="ml-2 text-red-600 dark:text-red-400">
                                                    ({failedRules.length} failed)
                                                </span>
                                            )}
                                        </span>
                                    </div>
                                </div>

                                <div className="divide-y divide-gray-200 dark:divide-gray-700">
                                    {categoryRules.map(rule => (
                                        <div key={rule.id} className="px-4 py-3 hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors">
                                            <div className="flex items-start justify-between">
                                                <div className="flex items-start space-x-3 flex-grow">
                                                    <div className="mt-0.5">
                                                        {getStatusIcon(rule.status)}
                                                    </div>

                                                    <div className="flex-grow">
                                                        <p className="text-sm font-medium text-gray-900 dark:text-gray-200">
                                                            {rule.title}
                                                        </p>
                                                        {rule.description && (
                                                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                                                                {rule.description}
                                                            </p>
                                                        )}

                                                        {/* Remediation Suggestion */}
                                                        {rule.remediation && (
                                                            <div className="mt-2 p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-800 rounded-md">
                                                                <div className="flex items-start">
                                                                    <div className="flex-shrink-0">
                                                                        <svg className="h-4 w-4 text-blue-600 dark:text-blue-400 mt-0.5" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                                                                            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                                                                        </svg>
                                                                    </div>
                                                                    <div className="ml-2">
                                                                        <h4 className="text-xs font-semibold text-blue-800 dark:text-blue-300">Remediation Suggestion:</h4>
                                                                        <p className="text-xs text-blue-700 dark:text-blue-200 mt-0.5">
                                                                            {rule.remediation}
                                                                        </p>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        )}

                                                        {/* Evidence Display */}
                                                        {rule.evidence && (
                                                            <div className="mt-2 p-2 bg-gray-100 dark:bg-gray-900/50 rounded text-xs font-mono text-gray-600 dark:text-gray-400 border border-gray-200 dark:border-gray-700">
                                                                <span className="font-semibold select-none">Evidence: </span>
                                                                {rule.evidence}
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                                <span className={`px-2 py-1 text-xs font-medium rounded-full whitespace-nowrap ml-3 ${getStatusColor(rule.status)}`}>
                                                    {rule.status.toUpperCase()}
                                                </span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>

            <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-3 text-sm text-blue-800 dark:text-blue-200">
                <p className="font-medium">📋 Note: Displaying {data.framework} compliance data</p>
                <p className="text-xs mt-1">Data collected from agent's compliance_enforcement capability.</p>
            </div>
        </div>
    );
};
