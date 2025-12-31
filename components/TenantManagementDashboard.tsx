import React, { useMemo } from 'react';
import { useUser } from '../contexts/UserContext';
import { AiSystem, Asset, SecurityEvent, Tenant, SubscriptionTier } from '../types';
import { BuildingIcon, PlusCircleIcon, ServerIcon, DatabaseIcon, BotIcon, ShieldZapIcon, SettingsIcon, ZapIcon, BrainCircuitIcon, TrashIcon } from './icons';

interface TenantManagementDashboardProps {
    tenants: Tenant[];
    onAddNewTenant: () => void;
    onViewTenant: (tenantId: string) => void;
    onManageTenant: (tenant: { id: string, name: string }) => void;
    onDeleteTenant: (tenantId: string) => void;
    assets: Asset[];
    aiSystems: AiSystem[];
    securityEvents: SecurityEvent[];
}

const tierClasses: Record<SubscriptionTier, string> = {
    Free: 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300',
    Pro: 'bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-300',
    Enterprise: 'bg-purple-100 text-purple-800 dark:bg-purple-900/50 dark:text-purple-300',
    Custom: 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300',
};

export const TenantManagementDashboard: React.FC<TenantManagementDashboardProps> = ({
    tenants,
    onAddNewTenant,
    onViewTenant,
    onManageTenant,
    onDeleteTenant,
    assets,
    aiSystems,
    securityEvents,
}) => {
    const { hasPermission } = useUser();
    const canManageTenants = hasPermission('manage:tenants');

    const tenantMetrics = useMemo(() => {
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

        return tenants.map(tenant => ({
            ...tenant,
            assetCount: assets.filter(a => a.tenantId === tenant.id).length,
            aiSystemCount: aiSystems.filter(s => s.tenantId === tenant.id).length,
            securityEventCount: securityEvents.filter(e =>
                e.tenantId === tenant.id && new Date(e.timestamp) >= thirtyDaysAgo
            ).length,
        }));
    }, [tenants, assets, aiSystems, securityEvents]);

    const totals = useMemo(() => {
        return {
            assets: assets.length,
            aiSystems: aiSystems.length,
            dataIngestion: tenantMetrics.reduce((sum, t) => sum + (t.dataIngestionGB || 0), 0),
            apiCalls: tenantMetrics.reduce((sum, t) => sum + (t.apiCallsMillions || 0), 0),
            aiCompute: tenantMetrics.reduce((sum, t) => sum + (t.aiComputeVCPUHours || 0), 0),
        };
    }, [assets, aiSystems, tenantMetrics]);

    const handleDelete = (tenantId: string, tenantName: string) => {
        console.log('[DEBUG] handleDelete called with:', { tenantId, tenantName });
        const confirmed = window.confirm(`Are you sure you want to delete the tenant "${tenantName}"? This action is irreversible.`);
        console.log('[DEBUG] User confirmation:', confirmed);
        if (confirmed) {
            console.log('[DEBUG] Calling onDeleteTenant...');
            onDeleteTenant(tenantId);
        }
    }

    return (
        <div className="container mx-auto">
            <h2 className="text-2xl font-semibold text-gray-800 dark:text-white mb-2">Tenant Management & Billing</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">Oversee all registered tenants and monitor their service usage for billing.</p>

            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md">
                <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex justify-between items-center">
                    <h3 className="text-lg font-semibold flex items-center">
                        <BuildingIcon className="mr-2 text-primary-500" />
                        All Tenants ({tenants.length})
                    </h3>
                    {canManageTenants && (
                        <button
                            onClick={onAddNewTenant}
                            className="flex items-center px-3 py-1.5 text-xs font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500"
                        >
                            <PlusCircleIcon size={16} className="mr-1.5" />
                            Add New Tenant
                        </button>
                    )}
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left text-gray-500 dark:text-gray-400">
                        <thead className="text-xs text-gray-700 uppercase bg-gray-50 dark:bg-gray-700 dark:text-gray-400">
                            <tr>
                                <th scope="col" className="px-6 py-3">Tenant</th>
                                <th scope="col" className="px-4 py-3 text-center">Subscription Tier</th>
                                <th scope="col" className="px-4 py-3 text-center">Assets</th>
                                <th scope="col" className="px-4 py-3 text-center">AI Systems</th>
                                <th scope="col" className="px-4 py-3 text-center">Events (30d)</th>
                                <th scope="col" className="px-4 py-3 text-center">Ingestion (GB)</th>
                                <th scope="col" className="px-4 py-3 text-center">API Calls (M)</th>
                                <th scope="col" className="px-4 py-3 text-center">AI Compute (vCPU-hr)</th>
                                <th scope="col" className="px-6 py-3">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {tenantMetrics.map(tenant => (
                                <tr key={tenant.id} className="bg-white dark:bg-gray-800 border-b dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600/50">
                                    <td className="px-6 py-4 font-bold text-gray-900 dark:text-white">
                                        <button onClick={() => onViewTenant(tenant.id)} className="hover:underline text-primary-600 dark:text-primary-400 font-bold">
                                            {tenant.name}
                                        </button>
                                    </td>
                                    <td className="px-4 py-4 text-center">
                                        <span className={`px-2 py-1 text-xs font-medium rounded-full ${tierClasses[tenant.subscriptionTier]}`}>
                                            {tenant.subscriptionTier}
                                        </span>
                                    </td>
                                    <td className="px-4 py-4 text-center"><div className="flex items-center justify-center"><DatabaseIcon size={14} className="mr-1.5 text-gray-400" /><span className="font-semibold">{tenant.assetCount}</span></div></td>
                                    <td className="px-4 py-4 text-center"><div className="flex items-center justify-center"><BotIcon size={14} className="mr-1.5 text-gray-400" /><span className="font-semibold">{tenant.aiSystemCount}</span></div></td>
                                    <td className="px-4 py-4 text-center"><div className="flex items-center justify-center"><ShieldZapIcon size={14} className="mr-1.5 text-gray-400" /><span className="font-semibold">{(tenant.securityEventCount || 0).toLocaleString()}</span></div></td>
                                    <td className="px-4 py-4 text-center"><div className="flex items-center justify-center"><DatabaseIcon size={14} className="mr-1.5 text-gray-400" /><span className="font-semibold">{(tenant.dataIngestionGB || 0).toLocaleString()}</span></div></td>
                                    <td className="px-4 py-4 text-center"><div className="flex items-center justify-center"><ZapIcon size={14} className="mr-1.5 text-gray-400" /><span className="font-semibold">{(tenant.apiCallsMillions || 0).toLocaleString()}</span></div></td>
                                    <td className="px-4 py-4 text-center"><div className="flex items-center justify-center"><BrainCircuitIcon size={14} className="mr-1.5 text-gray-400" /><span className="font-semibold">{(tenant.aiComputeVCPUHours || 0).toLocaleString()}</span></div></td>
                                    <td className="px-6 py-4">
                                        <div className="flex items-center space-x-3">
                                            <button onClick={() => onViewTenant(tenant.id)} className="px-2.5 py-1 text-xs font-medium text-white bg-primary-600 rounded-md hover:bg-primary-700">View Tenant</button>
                                            <button onClick={() => onManageTenant(tenant)} className="flex items-center text-xs font-medium text-gray-500 hover:underline"><SettingsIcon size={12} className="mr-1" />Manage</button>
                                            <button onClick={() => handleDelete(tenant.id, tenant.name)} className="flex items-center text-xs font-medium text-red-500 hover:underline"><TrashIcon size={12} className="mr-1" />Delete</button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                        <tfoot className="bg-gray-100 dark:bg-gray-900/50 font-bold">
                            <tr className="border-t-2 border-gray-300 dark:border-gray-600">
                                <td className="px-6 py-4 text-gray-900 dark:text-white">Platform Totals</td>
                                <td className="px-4 py-4 text-center">-</td>
                                <td className="px-4 py-4 text-center">{totals.assets}</td>
                                <td className="px-4 py-4 text-center">{totals.aiSystems}</td>
                                <td className="px-4 py-4 text-center">-</td>
                                <td className="px-4 py-4 text-center">{totals.dataIngestion.toLocaleString()}</td>
                                <td className="px-4 py-4 text-center">{totals.apiCalls.toFixed(1)}</td>
                                <td className="px-4 py-4 text-center">{totals.aiCompute.toLocaleString()}</td>
                                <td className="px-6 py-4"></td>
                            </tr>
                        </tfoot>
                    </table>
                </div>
            </div>
        </div>
    );
};