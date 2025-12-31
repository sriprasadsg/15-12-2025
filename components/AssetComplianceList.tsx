import React, { useState } from 'react';
import { Asset, AssetCompliance, Control } from '../types';
import { CheckIcon, XIcon, AlertCircleIcon, UploadIcon, FileTextIcon } from './icons';

interface AssetComplianceListProps {
    control: Control;
    assets: Asset[];
    complianceData: AssetCompliance[];
    onUpdateStatus: (assetId: string, status: AssetCompliance['status']) => void;
    onUploadEvidence: (assetId: string, file: File) => void;
    onIngestEvidence: (assetId: string, fileName: string, content: string) => Promise<void>;
}

export const AssetComplianceList: React.FC<AssetComplianceListProps> = ({ control, assets, complianceData, onUpdateStatus, onUploadEvidence, onIngestEvidence }) => {
    const fileInputRef = React.useRef<HTMLInputElement>(null);
    const [selectedAssetId, setSelectedAssetId] = useState<string | null>(null);
    const [ingestingMap, setIngestingMap] = useState<Record<string, boolean>>({});

    const handleUploadClick = (assetId: string) => {
        setSelectedAssetId(assetId);
        fileInputRef.current?.click();
    };

    const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file || !selectedAssetId) return;

        // 1. Trigger the standard upload handler (UI update)
        onUploadEvidence(selectedAssetId, file);

        // 2. Read content and trigger ingestion
        setIngestingMap(prev => ({ ...prev, [selectedAssetId]: true }));
        try {
            const text = await file.text(); // Basic text extraction
            await onIngestEvidence(selectedAssetId, file.name, text);
        } catch (error) {
            console.error("Failed to read file for ingestion", error);
        } finally {
            setIngestingMap(prev => ({ ...prev, [selectedAssetId]: false }));
            setSelectedAssetId(null);
            if (fileInputRef.current) fileInputRef.current.value = '';
        }
    };

    const getStatus = (assetId: string) => {
        return complianceData.find(c => c.assetId === assetId && c.controlId === control.id);
    };

    return (
        <div className="mt-6 bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 overflow-hidden">
            <div className="px-4 py-3 bg-gray-50 dark:bg-gray-700/50 border-b border-gray-200 dark:border-gray-700">
                <h3 className="font-semibold text-gray-800 dark:text-gray-200">Asset Compliance: {control.name}</h3>
            </div>
            <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
                <thead className="bg-gray-50 dark:bg-gray-800">
                    <tr>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Asset</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Status</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Evidence</th>
                        <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Actions</th>
                    </tr>
                </thead>
                <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                    {assets.map(asset => {
                        const statusRecord = getStatus(asset.id);
                        const status = statusRecord?.status || 'Non-Compliant';

                        return (
                            <tr key={asset.id}>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-gray-100">{asset.hostname}</td>
                                <td className="px-6 py-4 whitespace-nowrap">
                                    <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full 
                                        ${status === 'Compliant' ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300' :
                                            status === 'Pending_Evidence' ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300' :
                                                'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300'}`}>
                                        {status.replace('_', ' ')}
                                    </span>
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                                    {statusRecord?.evidence?.length ? (
                                        <div className="flex flex-col space-y-1">
                                            {statusRecord.evidence.map((ev, idx) => (
                                                <a
                                                    key={`${ev.id}-${idx}`}
                                                    href={`http://localhost:5000/api/compliance/evidence/download/${ev.id}`}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="flex items-center text-blue-600 hover:text-blue-500 text-xs"
                                                >
                                                    <FileTextIcon size={12} className="mr-1" /> {ev.name}
                                                </a>
                                            ))}
                                        </div>
                                    ) : (
                                        <span className="text-gray-400 italic text-xs">No evidence attached</span>
                                    )}
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium space-x-2">
                                    <button onClick={() => onUpdateStatus(asset.id, 'Compliant')} className="text-green-600 hover:text-green-900" title="Mark Compliant"><CheckIcon size={18} /></button>
                                    <button onClick={() => onUpdateStatus(asset.id, 'Non-Compliant')} className="text-red-600 hover:text-red-900" title="Mark Non-Compliant"><XIcon size={18} /></button>
                                    <button
                                        onClick={() => handleUploadClick(asset.id)}
                                        className={`${ingestingMap[asset.id] ? 'text-purple-600 animate-pulse' : 'text-blue-600 hover:text-blue-900'}`}
                                        title={ingestingMap[asset.id] ? "Ingesting to LLM..." : "Upload Evidence & Ingest"}
                                        disabled={ingestingMap[asset.id]}
                                    >
                                        <UploadIcon size={18} />
                                    </button>
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
            <input
                type="file"
                ref={fileInputRef}
                className="hidden"
                onChange={handleFileChange}
                accept=".txt,.md,.json,.csv,.log,.pdf"
            />
        </div>
    );
};
