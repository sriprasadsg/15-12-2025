import React, { useState, useEffect } from 'react';
import {
    WorkflowIcon, PlusIcon, SaveIcon, TrashIcon, ArrowUpIcon, ArrowDownIcon,
    AlertTriangleIcon, CheckIcon, XIcon, ShieldIcon
} from './icons';
import { Playbook, PlaybookStepType } from '../types';

interface PlaybookStep {
    id: string;
    name: string;
    type: PlaybookStepType;
    params: Record<string, any>;
}

// Temporary internal type until we update global types fully or if types differ
interface PlaybookDraft {
    name: string;
    description: string;
    trigger: string;
    steps: PlaybookStep[];
}

export const PlaybookBuilder: React.FC = () => {
    const [playbooks, setPlaybooks] = useState<Playbook[]>([]);
    const [view, setView] = useState<'list' | 'create'>('list');
    const [isLoading, setIsLoading] = useState(false);

    // Form State
    const [draft, setDraft] = useState<PlaybookDraft>({
        name: '',
        description: '',
        trigger: 'alert.critical',
        steps: []
    });

    const fetchPlaybooks = async () => {
        setIsLoading(true);
        try {
            const res = await fetch('/api/playbooks');
            if (res.ok) {
                const data = await res.json();
                setPlaybooks(data);
            }
        } catch (e) {
            console.error(e);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchPlaybooks();
    }, []);

    const addStep = () => {
        const newStep: PlaybookStep = {
            id: Date.now().toString(),
            name: 'New Action',
            type: 'Containment',
            params: {}
        };
        setDraft(prev => ({ ...prev, steps: [...prev.steps, newStep] }));
    };

    const updateStep = (id: string, field: keyof PlaybookStep, value: any) => {
        setDraft(prev => ({
            ...prev,
            steps: prev.steps.map(s => s.id === id ? { ...s, [field]: value } : s)
        }));
    };

    const updateStepParam = (id: string, key: string, value: any) => {
        setDraft(prev => ({
            ...prev,
            steps: prev.steps.map(s => s.id === id ? { ...s, params: { ...s.params, [key]: value } } : s)
        }));
    };

    const removeStep = (id: string) => {
        setDraft(prev => ({
            ...prev,
            steps: prev.steps.filter(s => s.id !== id)
        }));
    };

    const moveStep = (index: number, direction: 'up' | 'down') => {
        const newSteps = [...draft.steps];
        if (direction === 'up' && index > 0) {
            [newSteps[index], newSteps[index - 1]] = [newSteps[index - 1], newSteps[index]];
        } else if (direction === 'down' && index < newSteps.length - 1) {
            [newSteps[index], newSteps[index + 1]] = [newSteps[index + 1], newSteps[index]];
        }
        setDraft(prev => ({ ...prev, steps: newSteps }));
    };

    const savePlaybook = async () => {
        if (!draft.name) return alert("Name is required");
        try {
            const res = await fetch('/api/playbooks', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(draft)
            });
            if (res.ok) {
                setView('list');
                setDraft({ name: '', description: '', trigger: 'alert.critical', steps: [] });
                fetchPlaybooks();
            } else {
                alert("Failed to save playbook");
            }
        } catch (e) {
            console.error(e);
            alert("Error saving playbook");
        }
    };

    const deletePlaybook = async (id: string) => {
        if (!confirm("Are you sure?")) return;
        await fetch(`/api/playbooks/${id}`, { method: 'DELETE' });
        fetchPlaybooks();
    };

    if (view === 'list') {
        return (
            <div className="container mx-auto space-y-6 p-6">
                <div className="flex justify-between items-center">
                    <div>
                        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Remediation Playbooks</h1>
                        <p className="text-gray-500 dark:text-gray-400">Automate security response workflows.</p>
                    </div>
                    <button
                        onClick={() => setView('create')}
                        className="flex items-center px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition"
                    >
                        <PlusIcon className="w-5 h-5 mr-2" />
                        Create Playbook
                    </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {playbooks.map(p => (
                        <div key={p.id} className="bg-white dark:bg-gray-800 rounded-lg shadow border border-gray-200 dark:border-gray-700 p-6">
                            <div className="flex justify-between items-start mb-4">
                                <div className="p-2 bg-primary-50 dark:bg-primary-900/20 rounded-lg">
                                    <WorkflowIcon className="w-6 h-6 text-primary-600 dark:text-primary-400" />
                                </div>
                                <button onClick={() => deletePlaybook(p.id)} className="text-gray-400 hover:text-red-500">
                                    <TrashIcon className="w-5 h-5" />
                                </button>
                            </div>
                            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">{p.name}</h3>
                            <p className="text-sm text-gray-500 dark:text-gray-400 mb-4 h-10 overflow-hidden text-ellipsis">{p.description}</p>

                            <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400 border-t border-gray-100 dark:border-gray-700 pt-4">
                                <span className="bg-gray-100 dark:bg-gray-700 px-2 py-1 rounded">Trigger: {p.trigger}</span>
                                <span>{p.steps?.length || 0} Steps</span>
                            </div>
                        </div>
                    ))}
                    {playbooks.length === 0 && !isLoading && (
                        <div className="col-span-full text-center py-12 text-gray-500">
                            No playbooks found. Create one to get started.
                        </div>
                    )}
                </div>
            </div>
        );
    }

    return (
        <div className="container mx-auto max-w-4xl p-6 space-y-6">
            <div className="flex items-center justify-between">
                <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Create Playbook</h1>
                <div className="flex gap-2">
                    <button onClick={() => setView('list')} className="px-4 py-2 text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700 rounded-lg">Cancel</button>
                    <button onClick={savePlaybook} className="flex items-center px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700">
                        <SaveIcon className="w-4 h-4 mr-2" />
                        Save Playbook
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Meta Config */}
                <div className="md:col-span-1 space-y-4">
                    <div className="bg-white dark:bg-gray-800 p-4 rounded-lg shadow space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Name</label>
                            <input
                                type="text"
                                value={draft.name}
                                onChange={e => setDraft({ ...draft, name: e.target.value })}
                                className="w-full px-3 py-2 border rounded-md dark:bg-gray-700 dark:border-gray-600"
                                placeholder="e.g. Isolation Protocol"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Description</label>
                            <textarea
                                value={draft.description}
                                onChange={e => setDraft({ ...draft, description: e.target.value })}
                                className="w-full px-3 py-2 border rounded-md dark:bg-gray-700 dark:border-gray-600"
                                rows={3}
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Trigger</label>
                            <select
                                value={draft.trigger}
                                onChange={e => setDraft({ ...draft, trigger: e.target.value })}
                                className="w-full px-3 py-2 border rounded-md dark:bg-gray-700 dark:border-gray-600"
                            >
                                <option value="alert.critical">Critical Alert</option>
                                <option value="manual">Manual Trigger</option>
                                <option value="schedule">Schedule</option>
                            </select>
                        </div>
                    </div>
                </div>

                {/* Steps Builder */}
                <div className="md:col-span-2 space-y-4">
                    <div className="bg-gray-50 dark:bg-gray-900 border-2 border-dashed border-gray-300 dark:border-gray-700 rounded-lg p-4 min-h-[400px]">
                        {draft.steps.length === 0 ? (
                            <div className="h-full flex flex-col items-center justify-center text-gray-500">
                                <ShieldIcon className="w-12 h-12 mb-2 opacity-20" />
                                <p>No steps added yet.</p>
                                <button onClick={addStep} className="mt-4 text-primary-600 hover:underline">Add your first step</button>
                            </div>
                        ) : (
                            <div className="space-y-4">
                                {draft.steps.map((step, index) => (
                                    <div key={step.id} className="bg-white dark:bg-gray-800 p-4 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 flex gap-4">
                                        <div className="flex flex-col gap-1 pt-2">
                                            <span className="w-6 h-6 flex items-center justify-center bg-gray-100 dark:bg-gray-700 rounded-full text-xs font-bold text-gray-500">
                                                {index + 1}
                                            </span>
                                            <div className="flex flex-col gap-1 mt-2">
                                                <button onClick={() => moveStep(index, 'up')} disabled={index === 0} className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded disabled:opacity-30">
                                                    <ArrowUpIcon className="w-3 h-3" />
                                                </button>
                                                <button onClick={() => moveStep(index, 'down')} disabled={index === draft.steps.length - 1} className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded disabled:opacity-30">
                                                    <ArrowDownIcon className="w-3 h-3" />
                                                </button>
                                            </div>
                                        </div>

                                        <div className="flex-1 space-y-3">
                                            <div className="flex gap-4">
                                                <div className="flex-1">
                                                    <input
                                                        type="text"
                                                        value={step.name}
                                                        onChange={e => updateStep(step.id, 'name', e.target.value)}
                                                        className="w-full px-2 py-1 text-sm font-semibold border-b bg-transparent focus:outline-none focus:border-primary-500"
                                                        placeholder="Step Name"
                                                    />
                                                </div>
                                                <select
                                                    value={step.type}
                                                    onChange={e => updateStep(step.id, 'type', e.target.value)}
                                                    className="text-sm px-2 py-1 bg-gray-50 dark:bg-gray-700 rounded border-none"
                                                >
                                                    <option value="Containment">Containment</option>
                                                    <option value="Eradication">Eradication</option>
                                                    <option value="Analysis">Analysis</option>
                                                    <option value="Communication">Communication</option>
                                                </select>
                                                <button onClick={() => removeStep(step.id)} className="text-gray-400 hover:text-red-500">
                                                    <XIcon className="w-4 h-4" />
                                                </button>
                                            </div>

                                            <div className="grid grid-cols-2 gap-4 bg-gray-50 dark:bg-gray-900/50 p-3 rounded text-sm">
                                                <div>
                                                    <label className="block text-xs text-gray-500 mb-1">Action</label>
                                                    <select
                                                        value={step.params.action || ''}
                                                        onChange={e => updateStepParam(step.id, 'action', e.target.value)}
                                                        className="w-full px-2 py-1 rounded border dark:bg-gray-700 dark:border-gray-600"
                                                    >
                                                        <option value="">Select Action...</option>
                                                        <option value="isolate_asset">Isolate Asset</option>
                                                        <option value="restart_service">Restart Service</option>
                                                        <option value="run_scan">Run Vulnerability Scan</option>
                                                        <option value="notify_slack">Notify Slack</option>
                                                    </select>
                                                </div>
                                                {step.params.action === 'restart_service' && (
                                                    <div>
                                                        <label className="block text-xs text-gray-500 mb-1">Service Name</label>
                                                        <input
                                                            type="text"
                                                            value={step.params.service_name || ''}
                                                            onChange={e => updateStepParam(step.id, 'service_name', e.target.value)}
                                                            className="w-full px-2 py-1 rounded border dark:bg-gray-700 dark:border-gray-600"
                                                            placeholder="e.g. nginx"
                                                        />
                                                    </div>
                                                )}
                                                {step.params.action === 'notify_slack' && (
                                                    <div>
                                                        <label className="block text-xs text-gray-500 mb-1">Channel</label>
                                                        <input
                                                            type="text"
                                                            value={step.params.channel || ''}
                                                            onChange={e => updateStepParam(step.id, 'channel', e.target.value)}
                                                            className="w-full px-2 py-1 rounded border dark:bg-gray-700 dark:border-gray-600"
                                                            placeholder="#alerts"
                                                        />
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                ))}
                                <button
                                    onClick={addStep}
                                    className="w-full py-2 border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg text-gray-500 hover:bg-gray-50 dark:hover:bg-gray-800 transition flex items-center justify-center font-medium"
                                >
                                    <PlusIcon className="w-4 h-4 mr-2" />
                                    Add Another Step
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};
