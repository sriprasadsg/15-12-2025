
import React, { useMemo } from 'react';
import { Integration } from '../types';
import { useUser } from '../contexts/UserContext';
// FIX: Added missing icons.
import { CogIcon, ShieldSearchIcon, BarChart3Icon, SlackIcon, PagerDutyIcon, JiraIcon } from './icons';

interface IntegrationsMarketplaceProps {
    integrations: Integration[];
    onConfigure: (integration: Integration) => void;
    onToggle: (id: Integration['id']) => void;
}

const integrationIcons: Record<Integration['id'], React.ReactNode> = {
    slack: <SlackIcon size={32} />,
    pagerduty: <PagerDutyIcon size={32} />,
    jira: <JiraIcon size={32} />,
    splunk: <ShieldSearchIcon size={32} />,
    datadog: <BarChart3Icon size={32} />,
    crowdstrike: <ShieldSearchIcon size={32} />,
};

export const IntegrationsMarketplace: React.FC<IntegrationsMarketplaceProps> = ({ integrations, onConfigure, onToggle }) => {
    const { hasPermission } = useUser();
    const canManage = hasPermission('manage:settings');

    const groupedIntegrations = useMemo(() => {
        return integrations.reduce((acc, integration) => {
            if (!acc[integration.category]) {
                acc[integration.category] = [];
            }
            acc[integration.category].push(integration);
            return acc;
        }, {} as Record<Integration['category'], Integration[]>);
    }, [integrations]);

    const categoryOrder: Integration['category'][] = ['Collaboration', 'Ticketing', 'SIEM', 'Observability', 'Security', 'Community & Partners'];

    return (
        <div className="space-y-8">
            {categoryOrder.map(category => (
                groupedIntegrations[category] && (
                    <div key={category}>
                        <h3 className="text-lg font-semibold text-gray-800 dark:text-white mb-4">{category}</h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {groupedIntegrations[category]?.map(integration => (
                                <div key={integration.id} className="bg-white dark:bg-gray-800 rounded-lg shadow-md border border-gray-200 dark:border-gray-700 p-6 flex flex-col transition-all hover:shadow-lg">
                                    <div className="flex-grow">
                                        <div className="flex items-center space-x-4">
                                            <div className={`flex-shrink-0 p-2 rounded-lg bg-gray-100 dark:bg-gray-700 ${integration.isEnabled ? 'text-primary-500' : 'text-gray-400'}`}>
                                                {integrationIcons[integration.id]}
                                            </div>
                                            <h4 className="text-lg font-bold text-gray-800 dark:text-gray-100">{integration.name}</h4>
                                        </div>
                                        <p className="text-sm text-gray-600 dark:text-gray-400 mt-4">{integration.description}</p>
                                    </div>
                                    
                                    <div className="mt-6 pt-4 border-t border-gray-200 dark:border-gray-700 flex justify-between items-center">
                                        <button
                                            onClick={() => onConfigure(integration)}
                                            disabled={!canManage || !integration.isEnabled}
                                            className="flex items-center px-3 py-1.5 text-xs font-medium text-gray-700 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-500 rounded-md shadow-sm hover:bg-gray-50 dark:hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed"
                                        >
                                            <CogIcon size={14} className="mr-1.5" /> Configure
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => onToggle(integration.id)}
                                            disabled={!canManage}
                                            className={`px-3 py-1.5 text-xs font-medium rounded-md ${
                                                integration.isEnabled 
                                                ? 'bg-primary-600 text-white hover:bg-primary-700' 
                                                : 'bg-gray-200 dark:bg-gray-600 text-gray-800 dark:text-gray-200 hover:bg-gray-300 dark:hover:bg-gray-500'
                                            } disabled:opacity-50 disabled:cursor-not-allowed`}
                                        >
                                            {integration.isEnabled ? 'Enabled' : 'Install'}
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )
            ))}
        </div>
    );
};
