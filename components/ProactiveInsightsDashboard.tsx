import React from 'react';
import { LightbulbIcon, AlertTriangleIcon, ActivityIcon, CheckIcon, ClockIcon } from './icons';
import { ProactiveInsight } from '../types';

interface ProactiveInsightsDashboardProps {
  insights: ProactiveInsight[];
}

const severityClasses = {
    High: 'border-orange-500 bg-orange-50 dark:bg-orange-900/50 text-orange-800 dark:text-orange-300',
    Medium: 'border-amber-500 bg-amber-50 dark:bg-amber-900/50 text-amber-800 dark:text-amber-300',
    Low: 'border-blue-500 bg-blue-50 dark:bg-blue-900/50 text-blue-800 dark:text-blue-300',
};

export const ProactiveInsightsDashboard: React.FC<ProactiveInsightsDashboardProps> = ({ insights }) => {
    
    const insightGroups = {
        predictive: insights.filter(i => i.type === 'PREDICTIVE_ALERT'),
        anomalies: insights.filter(i => i.type === 'ANOMALY_DETECTION'),
        rca: insights.filter(i => i.type === 'ROOT_CAUSE_ANALYSIS'),
    };

    return (
        <div className="container mx-auto">
            <h2 className="text-2xl font-semibold text-gray-800 dark:text-white mb-2">Proactive Insights</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">AI-driven predictions, anomaly detection, and root cause analysis to prevent issues before they impact users.</p>

            <div className="space-y-8">
                {/* Predictive Alerts Section */}
                <div>
                    <h3 className="text-lg font-semibold text-gray-800 dark:text-white mb-4 flex items-center">
                        <ClockIcon className="mr-3 text-primary-500" />
                        Predictive Alerts
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {insightGroups.predictive.map(insight => (
                             <div key={insight.id} className={`p-4 rounded-lg border-l-4 ${severityClasses[insight.severity]}`}>
                                <p className={`font-semibold ${severityClasses[insight.severity].replace('bg-', 'text-').replace('dark:bg-', 'dark:text-')}`}>{insight.title}</p>
                                <p className="text-sm text-gray-600 dark:text-gray-300 mt-1">{insight.summary}</p>
                                <p className="text-xs text-gray-500 dark:text-gray-400 font-mono mt-2">{insight.details.entity}</p>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Anomaly Detection Section */}
                <div>
                    <h3 className="text-lg font-semibold text-gray-800 dark:text-white mb-4 flex items-center">
                        <ActivityIcon className="mr-3 text-primary-500" />
                        Anomaly Detections
                    </h3>
                     <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {insightGroups.anomalies.map(insight => (
                             <div key={insight.id} className={`p-4 rounded-lg border-l-4 ${severityClasses[insight.severity]}`}>
                                <p className={`font-semibold ${severityClasses[insight.severity].replace('bg-', 'text-').replace('dark:bg-', 'dark:text-')}`}>{insight.title}</p>
                                <p className="text-sm text-gray-600 dark:text-gray-300 mt-1">{insight.summary}</p>
                                <p className="text-xs text-gray-500 dark:text-gray-400 font-mono mt-2">{insight.details.entity}</p>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Root Cause Analysis Section */}
                <div>
                    <h3 className="text-lg font-semibold text-gray-800 dark:text-white mb-4 flex items-center">
                       <LightbulbIcon className="mr-3 text-primary-500" />
                        Automated Root Cause Analysis (RCA)
                    </h3>
                    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6 border border-gray-200 dark:border-gray-700">
                        {insightGroups.rca.map(rca => (
                            <div key={rca.id}>
                                <div className="flex justify-between items-start">
                                    <div>
                                        <h4 className="font-bold text-gray-800 dark:text-white">{rca.title}</h4>
                                        <p className="text-xs text-gray-500 dark:text-gray-400">Completed: {new Date(rca.timestamp).toLocaleString()}</p>
                                    </div>
                                    <span className="flex items-center text-xs font-medium text-green-700 bg-green-100 dark:bg-green-900/50 dark:text-green-300 px-2 py-1 rounded-full">
                                        <CheckIcon size={14} className="mr-1.5" />
                                        {rca.details.status}
                                    </span>
                                </div>
                                <p className="mt-4 text-sm text-gray-600 dark:text-gray-300 bg-gray-50 dark:bg-gray-700/50 p-3 rounded-md">{rca.summary}</p>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
};
