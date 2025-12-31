import React from 'react';
import { GitMergeIcon, ClockIcon, AlertTriangleIcon } from './icons';
import { Trace, ServiceMap } from '../types';

interface DistributedTracingDashboardProps {
    traces: Trace[];
    serviceMap: ServiceMap | null;
}

export const DistributedTracingDashboard: React.FC<DistributedTracingDashboardProps> = ({ traces, serviceMap }) => {
    
    if (!serviceMap) {
        return (
             <div className="container mx-auto text-center p-8">
                <p className="text-gray-500 dark:text-gray-400">Loading tracing data...</p>
            </div>
        )
    }

    return (
        <div className="container mx-auto">
            <h2 className="text-2xl font-semibold text-gray-800 dark:text-white mb-2">Distributed Tracing</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">Visualize request flows and identify performance bottlenecks in your microservices architecture.</p>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Service Map */}
                <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md">
                    <div className="p-4 border-b border-gray-200 dark:border-gray-700">
                        <h3 className="text-lg font-semibold flex items-center">
                           <GitMergeIcon className="mr-3 text-primary-500" />
                            Live Service Map
                        </h3>
                    </div>
                    <div className="p-6 h-96 relative">
                        {/* Simplified visualization */}
                        <div className="absolute top-1/2 left-12 w-32 h-20 bg-blue-100 dark:bg-blue-900/50 rounded-lg p-2 text-center text-xs border border-blue-300 dark:border-blue-700">
                            <strong>{serviceMap.nodes[0].id}</strong><br/>{serviceMap.nodes[0].requestCount} reqs<br/>{serviceMap.nodes[0].avgLatency}ms avg
                        </div>
                        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-32 h-20 bg-orange-100 dark:bg-orange-900/50 rounded-lg p-2 text-center text-xs border border-orange-300 dark:border-orange-700">
                             <strong>{serviceMap.nodes[1].id}</strong><br/>{serviceMap.nodes[1].requestCount} reqs<br/>{serviceMap.nodes[1].avgLatency}ms avg
                        </div>
                        <div className="absolute top-1/2 right-12 -translate-y-full w-32 h-20 bg-green-100 dark:bg-green-900/50 rounded-lg p-2 text-center text-xs border border-green-300 dark:border-green-700">
                             <strong>{serviceMap.nodes[2].id}</strong><br/>{serviceMap.nodes[2].requestCount} reqs<br/>{serviceMap.nodes[2].avgLatency}ms avg
                        </div>
                         {/* Connectors */}
                        <svg className="absolute inset-0 w-full h-full">
                            <line x1="180" y1="192" x2="270" y2="192" stroke="currentColor" className="text-gray-300 dark:text-gray-600" strokeWidth="2" />
                             <line x1="395" y1="192" x2="480" y2="100" stroke="currentColor" className="text-gray-300 dark:text-gray-600" strokeWidth="2" />
                        </svg>
                    </div>
                </div>

                {/* Trace Explorer */}
                <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md">
                    <div className="p-4 border-b border-gray-200 dark:border-gray-700">
                        <h3 className="text-lg font-semibold">Trace Explorer</h3>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left text-gray-500 dark:text-gray-400">
                            <thead className="text-xs text-gray-700 uppercase bg-gray-50 dark:bg-gray-700 dark:text-gray-400">
                                <tr>
                                    <th className="px-6 py-3">Root Span</th>
                                    <th className="px-6 py-3">Duration</th>
                                    <th className="px-6 py-3">Services</th>
                                    <th className="px-6 py-3">Errors</th>
                                </tr>
                            </thead>
                            <tbody>
                                {traces.map(trace => (
                                    <tr key={trace.id} className="border-b dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600/50 cursor-pointer">
                                        <td className="px-6 py-4 font-mono text-xs text-gray-800 dark:text-gray-200">{trace.rootSpan.name}</td>
                                        <td className="px-6 py-4 flex items-center"><ClockIcon size={14} className="mr-2" /> {trace.totalDuration}ms</td>
                                        <td className="px-6 py-4">{trace.serviceCount}</td>
                                        <td className="px-6 py-4">
                                            {trace.errorCount > 0 ? 
                                                <span className="flex items-center text-red-500"><AlertTriangleIcon size={14} className="mr-1.5"/> {trace.errorCount}</span>
                                                : <span>0</span>
                                            }
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    );
};
