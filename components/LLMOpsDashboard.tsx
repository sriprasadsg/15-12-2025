import React, { useState, useEffect } from 'react';
import { listPrompts, createPrompt, ingestKnowledge, queryKnowledge } from '../services/apiService';

const LLMOpsDashboard: React.FC = () => {
    const [activeTab, setActiveTab] = useState<'prompts' | 'knowledge'>('prompts');

    // Prompts State
    const [prompts, setPrompts] = useState<any[]>([]);
    const [newPrompt, setNewPrompt] = useState({ name: '', template: '', input_variables: [] as string[] });

    // Knowledge State
    const [ingestText, setIngestText] = useState('');
    const [queryText, setQueryText] = useState('');
    const [searchResults, setSearchResults] = useState<any[]>([]);
    const [ingestStatus, setIngestStatus] = useState('');

    useEffect(() => {
        if (activeTab === 'prompts') {
            loadPrompts();
        }
    }, [activeTab]);

    const loadPrompts = async () => {
        const res = await listPrompts();
        if (res.prompts) setPrompts(res.prompts);
    };

    const handleCreatePrompt = async () => {
        const res = await createPrompt({
            ...newPrompt,
            version: "1.0.0",
            input_variables: newPrompt.template.match(/\{(\w+)\}/g)?.map(s => s.slice(1, -1)) || []
        });
        if (res.success) {
            alert('Prompt Created!');
            setNewPrompt({ name: '', template: '', input_variables: [] });
            loadPrompts();
        } else {
            alert('Failed: ' + res.error);
        }
    };

    const handleIngest = async () => {
        setIngestStatus('Ingesting...');
        const res = await ingestKnowledge(ingestText, 'manual_ui');
        setIngestStatus(res.success ? 'Success! ID: ' + res.id : 'Error: ' + res.error);
    };

    const handleQuery = async () => {
        const res = await queryKnowledge(queryText);
        if (res.success && res.results) setSearchResults(res.results);
    };

    return (
        <div className="p-6 bg-slate-900 text-white min-h-screen">
            <h1 className="text-3xl font-bold mb-6 text-cyan-400">LLMOps & Knowledge Center</h1>

            <div className="flex space-x-4 mb-6 border-b border-slate-700">
                <button onClick={() => setActiveTab('prompts')} className={`pb-2 px-4 ${activeTab === 'prompts' ? 'border-b-2 border-cyan-400 text-cyan-400' : 'text-slate-400'}`}>Prompt Registry</button>
                <button onClick={() => setActiveTab('knowledge')} className={`pb-2 px-4 ${activeTab === 'knowledge' ? 'border-b-2 border-cyan-400 text-cyan-400' : 'text-slate-400'}`}>Knowledge Base (RAG)</button>
            </div>

            {activeTab === 'prompts' && (
                <div className="grid grid-cols-2 gap-8">
                    <div className="bg-slate-800 p-6 rounded-lg border border-slate-700">
                        <h2 className="text-xl font-semibold mb-4">Create Prompt</h2>
                        <input className="w-full bg-slate-700 p-2 rounded mb-4 text-white" placeholder="Prompt Name (e.g., system-audit)" value={newPrompt.name} onChange={e => setNewPrompt({ ...newPrompt, name: e.target.value })} />
                        <textarea className="w-full bg-slate-700 p-2 rounded mb-4 h-32 text-white font-mono" placeholder="Template... Use {var} for variables" value={newPrompt.template} onChange={e => setNewPrompt({ ...newPrompt, template: e.target.value })} />
                        <button onClick={handleCreatePrompt} className="bg-cyan-600 hover:bg-cyan-500 px-4 py-2 rounded">Save Prompt</button>
                    </div>

                    <div className="bg-slate-800 p-6 rounded-lg border border-slate-700">
                        <h2 className="text-xl font-semibold mb-4">Existing Prompts</h2>
                        <div className="space-y-4 max-h-[500px] overflow-y-auto">
                            {prompts.map((p, i) => (
                                <div key={i} className="p-3 bg-slate-700 rounded border-l-4 border-cyan-500">
                                    <h3 className="font-bold">{p.name} <span className="text-xs text-slate-400">v{p.version}</span></h3>
                                    <pre className="text-xs text-slate-300 mt-2 whitespace-pre-wrap">{p.template}</pre>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {activeTab === 'knowledge' && (
                <div className="grid grid-cols-2 gap-8">
                    <div className="bg-slate-800 p-6 rounded-lg border border-slate-700">
                        <h2 className="text-xl font-semibold mb-4">Ingest Knowledge</h2>
                        <textarea className="w-full bg-slate-700 p-2 rounded mb-4 h-32 text-white" placeholder="Paste documentation or text here..." value={ingestText} onChange={e => setIngestText(e.target.value)} />
                        <button onClick={handleIngest} className="bg-green-600 hover:bg-green-500 px-4 py-2 rounded">Ingest Text</button>
                        {ingestStatus && <p className="mt-2 text-sm text-cyan-300">{ingestStatus}</p>}
                    </div>

                    <div className="bg-slate-800 p-6 rounded-lg border border-slate-700">
                        <h2 className="text-xl font-semibold mb-4">Semantic Search</h2>
                        <input className="w-full bg-slate-700 p-2 rounded mb-4 text-white" placeholder="Ask a question..." value={queryText} onChange={e => setQueryText(e.target.value)} />
                        <button onClick={handleQuery} className="bg-purple-600 hover:bg-purple-500 px-4 py-2 rounded">Search</button>

                        <div className="mt-6 space-y-4">
                            {searchResults.map((r, i) => (
                                <div key={i} className="p-3 bg-slate-700 rounded">
                                    <p className="text-sm">{r.content}</p>
                                    <div className="flex justify-between items-center mt-2">
                                        <span className="text-xs text-slate-400">Source: {r.source}</span>
                                        <span className="text-xs bg-slate-600 px-2 rounded">Score: {r.relevance?.toFixed(4) || 'N/A'}</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default LLMOpsDashboard;
