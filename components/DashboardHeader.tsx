
import React, { useState, useEffect } from 'react';
import { AppView } from '../types';
// FIX: Replaced non-existent CalendarDaysIcon with CalendarIcon.
import { CalendarIcon, RefreshCwIcon, FileTextIcon } from './icons';

interface DashboardHeaderProps {
    userName: string;
    setCurrentView: (view: AppView) => void;
}

export const DashboardHeader: React.FC<DashboardHeaderProps> = ({ userName, setCurrentView }) => {
    const [currentDate, setCurrentDate] = useState('');

    useEffect(() => {
        setCurrentDate(new Date().toLocaleDateString('en-US', {
            weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
        }));
    }, []);

    return (
        <div>
            <div className="flex flex-col md:flex-row justify-between md:items-center">
                <div>
                    <h2 className="text-2xl font-semibold text-gray-800 dark:text-white">
                        Welcome back, {(userName || 'User').split(' ')[0]}
                    </h2>
                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                        {currentDate}
                    </p>
                </div>
                <div className="mt-4 md:mt-0 flex items-center space-x-2">
                    <button className="flex items-center px-3 py-2 text-sm font-medium text-gray-700 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm hover:bg-gray-50 dark:hover:bg-gray-700">
                        <CalendarIcon size={16} className="mr-2 text-gray-500 dark:text-gray-400" />
                        Last 24 Hours
                    </button>
                    <button className="p-2 text-gray-700 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm hover:bg-gray-50 dark:hover:bg-gray-700">
                        <RefreshCwIcon size={16} />
                    </button>
                    <button
                        onClick={() => setCurrentView('reporting')}
                        className="flex items-center px-3 py-2 text-sm font-medium text-white bg-primary-600 rounded-md shadow-sm hover:bg-primary-700">
                        <FileTextIcon size={16} className="mr-2" />
                        Generate Report
                    </button>
                </div>
            </div>
        </div>
    );
};