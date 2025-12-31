import React, { useMemo, useState } from 'react';
import { SensitiveDataFinding, DataClassification } from '../types';
import { DnaIcon } from './icons';

interface DataSecurityDashboardProps {
    findings: SensitiveDataFinding[];
}

const classificationClasses: Record<DataClassification, string> = {
  PII: 'bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-300',
  Financial: 'bg-orange-100 text-orange-800 dark:bg-orange-900/50 dark:text-orange-300',
  IP: 'bg-purple-100 text-purple-800 dark:bg-purple-900/50 dark:text-purple-300',
  Public: 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300',
};


export const DataSecurityDashboard: React.FC<DataSecurityDashboardProps> = ({ findings }) => {
    const [classificationFilter, setClassificationFilter] = useState<'All' | DataClassification>('All');

    const filteredFindings = useMemo(() => {
        if (classificationFilter === 'All') return findings;
        return findings.filter(f => f.classification === classificationFilter);
    }, [findings, classificationFilter]);

    const classificationCounts = useMemo(() => {
        return findings.reduce((acc, finding) => {
            acc[finding.classification] = (acc[finding.classification] || 0) + 1;
            return acc;
        }, {} as Record<DataClassification, number>);
    }, [findings]);


    return (
        <div className="container mx-auto">
            <h2 className="text-2xl font-semibold text-gray-800 dark:text-white mb-2">Data Security Posture Management (DSPM)</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">Discover, classify, and protect sensitive data across your enterprise assets.</p>

             <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6 mb-6">
                <div className="bg-white dark:bg-gray-800 p-4 rounded-lg shadow-md">
                    <p className="text-sm text-gray-500 dark:text-gray-400">Total Findings</p>
                    <p className="text-2xl font-bold">{findings.length}</p>
                </div>
                <div className="bg-white dark:bg-gray-800 p-4 rounded-lg shadow-md">
                    <p className="text-sm text-gray-500 dark:text-gray-400">PII Exposures</p>
                    <p className="text-2xl font-bold text-red-500">{classificationCounts.PII || 0}</p>
                </div>
                 <div className="bg-white dark:bg-gray-800 p-4 rounded-lg shadow-md">
                    <p className="text-sm text-gray-500 dark:text-gray-400">Financial Data</p>
                    <p className="text-2xl font-bold text-orange-500">{classificationCounts.Financial || 0}</p>
                </div>
                 <div className="bg-white dark:bg-gray-800 p-4 rounded-lg shadow-md">
                    <p className="text-sm text-gray-500 dark:text-gray-400">Intellectual Property</p>
                    <p className="text-2xl font-bold text-purple-500">{classificationCounts.IP || 0}</p>
                </div>
            </div>

            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md">
                <div className="p-4 border-b border-gray-200 dark:border-gray-700">
                    <h3 className="text-lg font-semibold flex items-center">
                        <DnaIcon className="mr-2 text-primary-500" />
                        Sensitive Data Findings
                    </h3>
                </div>
                 <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left text-gray-500 dark:text-gray-400">
                        <thead className="text-xs text-gray-700 uppercase bg-gray-50 dark:bg-gray-700 dark:text-gray-400">
                            <tr>
                                <th scope="col" className="px-6 py-3">Finding</th>
                                <th scope="col" className="px-6 py-3">Asset</th>
                                <th scope="col" className="px-6 py-3">Data Classification</th>
                                <th scope="col" className="px-6 py-3">Severity</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredFindings.map(finding => (
                                <tr key={finding.id} className="bg-white dark:bg-gray-800 border-b dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600/50">
                                    <td className="px-6 py-4">
                                        <p className="font-semibold text-gray-800 dark:text-gray-200">{finding.finding}</p>
                                        <p className="font-mono text-xs text-gray-500 dark:text-gray-400 mt-1">{finding.resource}</p>
                                    </td>
                                    <td className="px-6 py-4 font-mono text-xs">{finding.assetName}</td>
                                    <td className="px-6 py-4">
                                        <span className={`px-2 py-1 text-xs font-medium rounded-full ${classificationClasses[finding.classification]}`}>
                                            {finding.classification}
                                        </span>
                                    </td>
                                     <td className="px-6 py-4">
                                        <span className={`px-2 py-1 text-xs font-medium rounded-full ${classificationClasses[finding.classification]}`}>
                                            {finding.severity}
                                        </span>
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
