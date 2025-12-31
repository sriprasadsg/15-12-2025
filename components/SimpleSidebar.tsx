import React from 'react';

export const SimpleSidebar = () => {
    console.log('[SimpleSidebar] Rendering');

    return (
        <aside
            className="flex-shrink-0 bg-blue-600 border-r border-gray-200 w-64 flex flex-col"
            style={{ minWidth: '256px', maxWidth: '256px', backgroundColor: '#3B82F6' }}
        >
            <div className="p-4 text-white font-bold">SIDEBAR TEST</div>
            <nav className="flex-1 p-4">
                <button className="w-full bg-white text-blue-600 p-2 rounded mb-2">Dashboard</button>
                <button className="w-full bg-white text-blue-600 p-2 rounded mb-2">Agents</button>
                <button className="w-full bg-white text-blue-600 p-2 rounded mb-2">Settings</button>
            </nav>
        </aside>
    );
};
