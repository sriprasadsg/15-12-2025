import React from 'react';
import { AutomationPolicy } from '../types';
import { useUser } from '../contexts/UserContext';
import { WorkflowIcon, ZapIcon, AlertTriangleIcon } from './icons';

interface AutomationPoliciesDashboardProps {
    policies: AutomationPolicy[];
    onUpdatePolicy: (policy: AutomationPolicy) => void;
}

const triggerInfo = {
    'agent.error': { icon: <AlertTriangleIcon size={14} className="mr-1.5" />, label: 'Agent Error' },
    'alert.critical': { icon: <ZapIcon size={14} className="mr-1.5" />, label: 'Critical Alert' },
};

const actionInfo = {
    'remediate.agent': { label: 'Remediate Agent' },
    'create.case': { label: 'Create Security Case' },
};

export const AutomationPoliciesDashboard: React.FC<AutomationPoliciesDashboardProps> = ({ policies, onUpdatePolicy }) => {
    const { hasPermission } = useUser();
    const canManage = hasPermission('manage:automation');

    const handleToggle = (policy: AutomationPolicy) => {
        if (!canManage) return;
        onUpdatePolicy({ ...policy, isEnabled: !policy.isEnabled });
    };

    return (
        <div className="container mx-auto">
            <h2 className="text-2xl font-semibold text-gray-800 dark:text-white mb-2">Automation Policies</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">Define rules for when the Omni-Agent AI can perform actions autonomously.</p>

            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md">
                <div className="p-4 border-b border-gray-200 dark:border-gray-700">
                    <h3 className="text-lg font-semibold flex items-center">
                        <WorkflowIcon className="mr-2 text-primary-500" />
                        Closed-Loop Remediation Policies
                    </h3>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left text-gray-500 dark:text-gray-400">
                        <thead className="text-xs text-gray-700 uppercase bg-gray-50 dark:bg-gray-700 dark:text-gray-400">
                            <tr>
                                <th scope="col" className="px-6 py-3">Policy</th>
                                <th scope="col" className="px-6 py-3">Trigger</th>
                                <th scope="col" className="px-6 py-3">Action</th>
                                <th scope="col" className="px-6 py-3">Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            {policies.map(policy => (
                                <tr key={policy.id} className="bg-white dark:bg-gray-800 border-b dark:border-gray-700">
                                    <td className="px-6 py-4">
                                        <p className="font-semibold text-gray-800 dark:text-gray-200">{policy.name}</p>
                                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">{policy.description}</p>
                                    </td>
                                    <td className="px-6 py-4">
                                        <span className="inline-flex items-center text-xs font-medium">
                                            {triggerInfo[policy.trigger].icon}
                                            {triggerInfo[policy.trigger].label}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4">
                                        <span className="font-mono text-xs px-2 py-1 bg-gray-100 dark:bg-gray-900 rounded-md">
                                            {actionInfo[policy.action].label}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4">
                                        <button
                                            type="button"
                                            className={`${policy.isEnabled ? 'bg-primary-600' : 'bg-gray-200 dark:bg-gray-600'} ${!canManage ? 'cursor-not-allowed opacity-50' : ''} relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 dark:ring-offset-gray-800`}
                                            role="switch"
                                            aria-checked={policy.isEnabled}
                                            onClick={() => handleToggle(policy)}
                                            disabled={!canManage}
                                            title={!canManage ? "Permission Denied" : "Toggle Policy Status"}
                                        >
                                            <span
                                                aria-hidden="true"
                                                className={`${policy.isEnabled ? 'translate-x-5' : 'translate-x-0'} pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out`}
                                            />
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
