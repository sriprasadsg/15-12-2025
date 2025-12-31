
import React, { useState, useEffect, useRef } from 'react';
import { AiRisk, AiRiskSeverity, AiRiskStatus, AiRiskMitigationStatus, MitigationTask, MitigationTaskStatus, TaskPriority } from '../types';
import { PlusCircleIcon, TrashIcon, XIcon } from './icons';

interface RiskFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (risk: AiRisk) => void;
  risk: AiRisk | null;
}

const severityOptions: AiRiskSeverity[] = ['Low', 'Medium', 'High', 'Critical'];
const statusOptions: AiRiskStatus[] = ['Open', 'Mitigated', 'Accepted', 'Closed'];
const priorityOptions: TaskPriority[] = ['Low', 'Medium', 'High'];
const ownerOptions: string[] = ['sre-team@omni.ai', 'ml-ops@omni.ai', 'security-team@omni.ai', 'ai-ethics-lead@omni.ai'];

const priorityClasses: Record<TaskPriority, string> = {
    Low: 'bg-blue-100 dark:bg-blue-900/50 border-blue-400 dark:border-blue-700 text-blue-800 dark:text-blue-300',
    Medium: 'bg-amber-100 dark:bg-amber-900/50 border-amber-400 dark:border-amber-700 text-amber-800 dark:text-amber-300 font-semibold',
    High: 'bg-red-100 dark:bg-red-900/50 border-red-400 dark:border-red-700 text-red-800 dark:text-red-300 font-semibold',
};

// Helper to get the next calendar day in YYYY-MM-DD format
const getTomorrowISO = () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return tomorrow.toISOString().split('T')[0];
}

const getDerivedMitigationStatus = (tasks: MitigationTask[]): AiRiskMitigationStatus => {
    if (tasks.length === 0) return 'Not Started';
    const doneCount = tasks.filter(t => t.status === 'Done').length;
    if (doneCount === tasks.length) return 'Completed';
    if (doneCount > 0) return 'In Progress';
    return 'Not Started';
};

const TaskCheckbox: React.FC<{
    status: MitigationTaskStatus;
    onClick: () => void;
}> = ({ status, onClick }) => {
    const isDone = status === 'Done';
    const [animate, setAnimate] = useState(false);
    const prevStatus = useRef(status);

    useEffect(() => {
        if (prevStatus.current !== 'Done' && isDone) {
            setAnimate(true);
            const timer = setTimeout(() => setAnimate(false), 600); // Animation duration > css duration
            return () => clearTimeout(timer);
        }
        prevStatus.current = status;
    }, [isDone]);

    return (
        <button
            type="button"
            onClick={onClick}
            className={`flex-shrink-0 h-6 w-6 rounded-full flex items-center justify-center border-2 focus:outline-none focus:ring-2 focus:ring-offset-2 dark:focus:ring-offset-gray-800 focus:ring-primary-500 transition-all ${
                isDone ? 'bg-green-500 border-green-500' : 'bg-transparent border-gray-300 dark:border-gray-500 hover:border-primary-500'
            } ${animate ? 'checkmark-circle-pop-animated' : ''}`}
        >
            {isDone && (
                <svg className="h-4 w-4 text-white" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path
                        className={animate ? 'checkmark-path-animated' : ''}
                        d="M20 6L9 17l-5-5"
                        stroke="currentColor"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                </svg>
            )}
        </button>
    );
};


export const RiskFormModal: React.FC<RiskFormModalProps> = ({ isOpen, onClose, onSave, risk }) => {
  const [formData, setFormData] = useState<Omit<AiRisk, 'id' | 'mitigationTasks' | 'mitigationStatus' | 'history'>>({
    title: '',
    detail: '',
    severity: 'Medium',
    status: 'Open',
  });
  const [tasks, setTasks] = useState<MitigationTask[]>([]);

  useEffect(() => {
    if (isOpen) {
        if (risk) {
            setFormData({
                title: risk.title,
                detail: risk.detail,
                severity: risk.severity,
                status: risk.status,
            });
            // Deep copy tasks to prevent direct mutation of prop state
            setTasks(risk.mitigationTasks ? JSON.parse(JSON.stringify(risk.mitigationTasks)) : []);
        } else {
            // Reset for new risk
            setFormData({ title: '', detail: '', severity: 'Medium', status: 'Open' });
            setTasks([]);
        }
    }
  }, [risk, isOpen]);
  
  const handleMainChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleTaskChange = (index: number, field: keyof MitigationTask, value: string) => {
    const newTasks = [...tasks];
    newTasks[index] = { ...newTasks[index], [field]: value };
    setTasks(newTasks);
  };

  const handleAddTask = () => {
    setTasks([...tasks, { id: `task-${new Date().getTime()}`, description: '', owner: ownerOptions[0], dueDate: getTomorrowISO(), status: 'To Do', priority: 'Medium' }]);
  };

  const handleRemoveTask = (index: number) => {
    const newTasks = tasks.filter((_, i) => i !== index);
    setTasks(newTasks);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const derivedStatus = getDerivedMitigationStatus(tasks);
    const riskToSave: AiRisk = {
      id: risk?.id || `risk-${new Date().toISOString()}`,
      ...formData,
      mitigationTasks: tasks,
      mitigationStatus: derivedStatus,
      history: risk?.history || [], // Preserve existing history
    };
    onSave(riskToSave);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex justify-center items-center" onClick={onClose}>
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl w-full max-w-2xl p-6 m-4 max-h-[90vh] flex flex-col" onClick={e => e.stopPropagation()}>
        <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-bold text-gray-900 dark:text-white">{risk ? 'Edit AI Risk' : 'Add New AI Risk'}</h2>
            <button onClick={onClose} className="p-1 rounded-full text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700">
                <XIcon size={20} />
            </button>
        </div>
        <form onSubmit={handleSubmit} className="flex-grow overflow-y-auto pr-2">
          <div className="space-y-4">
            <div>
              <label htmlFor="title" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Risk Title</label>
              <input type="text" name="title" id="title" value={formData.title} onChange={handleMainChange} required
                className="mt-1 block w-full px-3 py-2 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-primary-500 focus:border-primary-500 sm:text-sm"
              />
            </div>
            <div>
              <label htmlFor="detail" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Details</label>
              <textarea name="detail" id="detail" value={formData.detail} onChange={handleMainChange} rows={3} required
                className="mt-1 block w-full px-3 py-2 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-primary-500 focus:border-primary-500 sm:text-sm"
              ></textarea>
            </div>
            <div className="grid grid-cols-2 gap-4">
                 <div>
                    <label htmlFor="severity" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Severity</label>
                    <select id="severity" name="severity" value={formData.severity} onChange={handleMainChange}
                        className="mt-1 block w-full px-3 py-2 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-primary-500 focus:border-primary-500 sm:text-sm"
                    >
                        {severityOptions.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                    </select>
                </div>
                <div>
                    <label htmlFor="status" className="block text-sm font-medium text-gray-700 dark:text-gray-300">Status</label>
                    <select id="status" name="status" value={formData.status} onChange={handleMainChange}
                        className="mt-1 block w-full px-3 py-2 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-primary-500 focus:border-primary-500 sm:text-sm"
                    >
                        {statusOptions.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                    </select>
                </div>
            </div>

            {/* Mitigation Tasks Section */}
            <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
                <h3 className="text-lg font-medium text-gray-800 dark:text-gray-200">Mitigation Tasks</h3>
                <div className="space-y-4 mt-2">
                    {tasks.map((task, index) => (
                        <div key={task.id} className="p-3 bg-gray-50 dark:bg-gray-700/50 rounded-lg border border-gray-200 dark:border-gray-600">
                           <div className="flex justify-between items-start gap-3">
                                <TaskCheckbox
                                    status={task.status}
                                    onClick={() => handleTaskChange(index, 'status', task.status === 'Done' ? 'To Do' : 'Done')}
                                />
                                <textarea value={task.description} onChange={(e) => handleTaskChange(index, 'description', e.target.value)}
                                    placeholder="Task description..." rows={2} required
                                    className="flex-grow text-sm p-2 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-primary-500 focus:border-primary-500"
                                />
                                <button type="button" onClick={() => handleRemoveTask(index)} className="ml-2 p-1.5 text-gray-400 hover:text-red-500"><TrashIcon size={14}/></button>
                           </div>
                           <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-2 pl-9">
                               <select value={task.owner} onChange={(e) => handleTaskChange(index, 'owner', e.target.value)}
                                 required
                                 className="text-sm p-2 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-primary-500 focus:border-primary-500"
                               >
                                {ownerOptions.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                               </select>
                               <input type="date" value={task.dueDate} onChange={(e) => handleTaskChange(index, 'dueDate', e.target.value)}
                                 required
                                 className="text-sm p-2 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-primary-500 focus:border-primary-500"
                               />
                               <select value={task.priority} onChange={(e) => handleTaskChange(index, 'priority', e.target.value)}
                                 className={`text-sm p-2 border rounded-md shadow-sm focus:outline-none focus:ring-primary-500 focus:border-primary-500 transition-colors ${priorityClasses[task.priority]}`}
                               >
                                {priorityOptions.map(opt => <option key={opt} value={opt} className="bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-200">{opt}</option>)}
                               </select>
                           </div>
                        </div>
                    ))}
                    <button type="button" onClick={handleAddTask}
                        className="flex items-center text-sm font-medium text-primary-600 hover:text-primary-800 dark:text-primary-400 dark:hover:text-primary-200"
                    >
                        <PlusCircleIcon size={18} className="mr-2" /> Add Mitigation Task
                    </button>
                </div>
            </div>
          </div>
          <div className="mt-6 flex-shrink-0 flex justify-end space-x-3 pt-4 border-t border-gray-200 dark:border-gray-700">
            <button type="button" onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-white dark:bg-gray-700 dark:text-gray-200 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm hover:bg-gray-50 dark:hover:bg-gray-600 focus:outline-none"
            >
              Cancel
            </button>
            <button type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 focus:outline-none"
            >
              {risk ? 'Save Changes' : 'Add Risk'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
