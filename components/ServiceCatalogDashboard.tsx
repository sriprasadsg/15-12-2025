import React, { useState } from 'react';
import { ServiceTemplate, ProvisionedService } from '../types';
import { PuzzleIcon, CheckIcon, CogIcon } from './icons';

interface ServiceCatalogDashboardProps {
    templates: ServiceTemplate[];
    provisionedServices: ProvisionedService[];
}

export const ServiceCatalogDashboard: React.FC<ServiceCatalogDashboardProps> = ({ templates, provisionedServices }) => {
    const [isProvisioning, setIsProvisioning] = useState<string | null>(null);
    const [provisioned, setProvisioned] = useState<string[]>([]);

    const handleProvision = (templateId: string) => {
        setIsProvisioning(templateId);
        setTimeout(() => {
            setIsProvisioning(null);
            setProvisioned(prev => [...prev, templateId]);
        }, 3000);
    };

    return (
        <div className="container mx-auto">
            <h2 className="text-2xl font-semibold text-gray-800 dark:text-white mb-2">Service Catalog (IDP)</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">Provision new services using approved, secure-by-default templates.</p>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {(!templates || templates.length === 0) ? (
                    <div className="col-span-full bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-6">
                        <p className="text-blue-800 dark:text-blue-200 font-medium">No service templates available</p>
                        <p className="text-sm text-blue-600 dark:text-blue-300 mt-2">Service templates will appear here once configured by your platform administrator.</p>
                    </div>
                ) : (
                    templates.map(template => (
                        <div key={template.id} className="bg-white dark:bg-gray-800 rounded-lg shadow-md border border-gray-200 dark:border-gray-700 p-6 flex flex-col">
                            <div className="flex-grow">
                                <h3 className="text-lg font-bold text-gray-800 dark:text-gray-100 flex items-center">
                                    <PuzzleIcon className="mr-3 text-primary-500" />
                                    {template.name}
                                </h3>
                                <p className="text-sm text-gray-600 dark:text-gray-400 mt-2">{template.description}</p>
                                <div className="mt-4 flex flex-wrap gap-2">
                                    {template.tags.map(tag => (
                                        <span key={tag} className="px-2 py-1 text-xs font-medium rounded-full bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300">{tag}</span>
                                    ))}
                                </div>
                            </div>
                            <div className="mt-6 pt-4 border-t border-gray-200 dark:border-gray-700">
                                <button
                                    onClick={() => handleProvision(template.id)}
                                    disabled={isProvisioning === template.id || provisioned.includes(template.id)}
                                    className="w-full flex items-center justify-center px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 disabled:bg-gray-400 disabled:cursor-not-allowed"
                                >
                                    {isProvisioning === template.id ? (
                                        <><CogIcon size={16} className="animate-spin mr-2" /> Provisioning...</>
                                    ) : provisioned.includes(template.id) ? (
                                        <><CheckIcon size={16} className="mr-2" /> Provisioned</>
                                    ) : (
                                        'Provision Service'
                                    )}
                                </button>
                            </div>
                        </div>
                    ))
                )}
            </div>
        </div>
    );
};
