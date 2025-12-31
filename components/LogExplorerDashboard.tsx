
import React, { useState, useMemo } from 'react';
import { LogEntry, LogSeverity } from '../types';
// FIX: Added missing SearchIcon.
import { FileTextIcon, FilterIcon, SearchIcon, InfoIcon, AlertCircleIcon, XCircleIcon } from './icons';

interface LogExplorerDashboardProps {
    logs: LogEntry[];
}

const severityStyles: Record<LogSeverity, { icon: React.ReactNode; color: string; bg: string }> = {
  INFO: { icon: <InfoIcon size={14} />, color: 'text-blue-600 dark:text-blue-400', bg: 'bg-blue-50 dark:bg-blue-900/50' },
  WARN: { icon: <AlertCircleIcon size={14} />, color: 'text-amber-600 dark:text-amber-400', bg: 'bg-amber-50 dark:bg-amber-900/50' },
  ERROR: { icon: <XCircleIcon size={14} />, color: 'text-red-600 dark:text-red-400', bg: 'bg-red-50 dark:bg-red-900/50' },
  DEBUG: { icon: <InfoIcon size={14} />, color: 'text-gray-500 dark:text-gray-400', bg: 'bg-gray-50 dark:bg-gray-700/50' },
};

const severityOptions: (LogSeverity | 'All')[] = ['All', 'INFO', 'WARN', 'ERROR', 'DEBUG'];

export const LogExplorerDashboard: React.FC<LogExplorerDashboardProps> = ({ logs }) => {
    const [searchTerm, setSearchTerm] = useState('');
    const [severityFilter, setSeverityFilter] = useState<LogSeverity | 'All'>('All');
    const [serviceFilter, setServiceFilter] = useState('');
    
    const uniqueServices = useMemo(() => ['', ...Array.from(new Set(logs.map(log => log.service)))].sort(), [logs]);

    const filteredLogs = useMemo(() => {
        return logs.filter(log => {
            const severityMatch = severityFilter === 'All' || log.severity === severityFilter;
            const serviceMatch = !serviceFilter || log.service === serviceFilter;
            const searchMatch = !searchTerm || log.message.toLowerCase().includes(searchTerm.toLowerCase());
            return severityMatch && serviceMatch && searchMatch;
        }).sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    }, [logs, searchTerm, severityFilter, serviceFilter]);
    
    return (
        <div className="container mx-auto">
            <h2 className="text-2xl font-semibold text-gray-800 dark:text-white mb-2">Log Explorer</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">Search, filter, and analyze logs from all services and agents.</p>

            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md">
                <div className="p-4 border-b border-gray-200 dark:border-gray-700">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="relative">
                            <SearchIcon size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                            <input
                                type="text"
                                placeholder="Search log messages..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="w-full pl-10 pr-4 py-2 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm sm:text-sm"
                            />
                        </div>
                        <select value={severityFilter} onChange={e => setSeverityFilter(e.target.value as any)} className="w-full px-3 py-2 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md sm:text-sm">
                           {severityOptions.map(opt => <option key={opt} value={opt}>{opt === 'All' ? 'All Severities' : opt}</option>)}
                        </select>
                        <select value={serviceFilter} onChange={e => setServiceFilter(e.target.value)} className="w-full px-3 py-2 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md sm:text-sm">
                           {uniqueServices.map(opt => <option key={opt} value={opt}>{opt === '' ? 'All Services' : opt}</option>)}
                        </select>
                    </div>
                </div>
                <div className="overflow-auto max-h-[70vh]">
                    <div className="p-4 font-mono text-xs text-gray-700 dark:text-gray-300 space-y-2">
                         {filteredLogs.map(log => {
                            const style = severityStyles[log.severity];
                            return (
                                <div key={log.id} className={`flex items-start p-2 rounded-md ${style.bg}`}>
                                    <span className="text-gray-400 dark:text-gray-500 mr-4 whitespace-nowrap">{new Date(log.timestamp).toLocaleString()}</span>
                                    <span className={`flex-shrink-0 w-16 flex items-center font-bold ${style.color}`}>
                                        {style.icon}
                                        <span className="ml-1.5">{log.severity}</span>
                                    </span>
                                     <span className="text-gray-500 dark:text-gray-400 mr-4 whitespace-nowrap w-28 font-semibold">[{log.service}]</span>
                                    <p className="flex-1 break-words whitespace-pre-wrap">{log.message}</p>
                                </div>
                            )
                        })}
                        {filteredLogs.length === 0 && (
                            <div className="text-center py-16 text-gray-500 dark:text-gray-400 font-sans">
                                <p className="font-semibold">No logs match your query.</p>
                                <p className="text-sm">Try adjusting your filters.</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};
