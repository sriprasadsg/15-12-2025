import React, { useEffect, useRef, useState } from 'react';
import { fetchSwarmTopology } from '../services/apiService';

export const SwarmDashboard: React.FC = () => {
    const [topology, setTopology] = useState<{ nodes: any[], links: any[] }>({ nodes: [], links: [] });
    const canvasRef = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        const loadTopology = async () => {
            const data = await fetchSwarmTopology();
            setTopology(data);
        };

        loadTopology();
        const interval = setInterval(loadTopology, 5000);
        return () => clearInterval(interval);
    }, []);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        ctx.clearRect(0, 0, canvas.width, canvas.height);
        const width = canvas.width;
        const height = canvas.height;
        const centerX = width / 2;
        const centerY = height / 2;

        // Map nodes to positions
        const nodePositions: { [id: string]: { x: number, y: number } } = {};
        const count = topology.nodes.length;

        topology.nodes.forEach((node, i) => {
            const angle = (i / (count || 1)) * 2 * Math.PI;
            const radius = 180;
            nodePositions[node.id] = {
                x: centerX + Math.cos(angle) * radius,
                y: centerY + Math.sin(angle) * radius
            };
        });

        // Draw Links
        ctx.strokeStyle = '#334155'; // Slate-700
        ctx.lineWidth = 1;
        topology.links.forEach(link => {
            const start = nodePositions[link.source];
            const end = nodePositions[link.target];
            if (start && end) {
                ctx.beginPath();
                ctx.moveTo(start.x, start.y);
                ctx.lineTo(end.x, end.y);
                ctx.stroke();
            }
        });

        // Draw Gossip Pulses
        if ((topology as any).gossip) {
            (topology as any).gossip.forEach((event: any) => {
                const start = nodePositions[event.source];
                const end = nodePositions[event.target];
                if (start && end) {
                    const time = Date.now() / 1000;
                    const eventTime = new Date(event.timestamp).getTime() / 1000;
                    const age = time - eventTime;

                    if (age < 2) { // Show pulse for 2 seconds
                        const progress = age / 2;
                        const x = start.x + (end.x - start.x) * progress;
                        const y = start.y + (end.y - start.y) * progress;

                        ctx.beginPath();
                        ctx.arc(x, y, 4, 0, 2 * Math.PI);
                        ctx.fillStyle = '#6366f1'; // Indigo-500
                        ctx.fill();

                        // Glow effect
                        ctx.shadowBlur = 10;
                        ctx.shadowColor = '#6366f1';
                        ctx.stroke();
                        ctx.shadowBlur = 0;
                    }
                }
            });
        }

        // Draw Nodes
        topology.nodes.forEach((node) => {
            const pos = nodePositions[node.id];

            // Pulse effect for active nodes
            const pulse = Math.sin(Date.now() / 200) * 2;

            ctx.beginPath();
            ctx.arc(pos.x, pos.y, 18 + pulse, 0, 2 * Math.PI);
            ctx.fillStyle = node.role === 'coordinator' ? '#ef4444' : '#10b981';
            ctx.fill();
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 2;
            ctx.stroke();

            // Label
            ctx.fillStyle = '#fff';
            ctx.font = 'bold 11px Inter';
            ctx.textAlign = 'center';
            ctx.fillText(node.id.substring(0, 8), pos.x, pos.y + 35);

            if (node.ip_address) {
                ctx.fillStyle = '#94a3b8';
                ctx.font = '9px Inter';
                ctx.fillText(node.ip_address, pos.x, pos.y + 48);
            }
        });

        // Request next frame for animations
        const anim = requestAnimationFrame(() => { });
        return () => cancelAnimationFrame(anim);
    }, [topology]);

    return (
        <div className="p-6 bg-slate-900 min-h-screen text-white flex flex-col">
            <div className="flex justify-between items-start mb-6">
                <div>
                    <h1 className="text-2xl font-bold">Swarm Intelligence Network</h1>
                    <p className="text-slate-400">P2P Gossip Protocol Active (Decentralized State Sharing)</p>
                </div>
                <div className="flex space-x-4">
                    <div className="text-right">
                        <div className="text-xs text-slate-500 uppercase font-bold">Network Health</div>
                        <div className="text-emerald-400 font-bold">Optimal</div>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 flex-grow">
                <div className="lg:col-span-3 bg-slate-800 rounded-2xl border border-slate-700 shadow-2xl overflow-hidden relative">
                    <canvas
                        ref={canvasRef}
                        width={1000}
                        height={700}
                        className="w-full h-full bg-slate-950"
                    />
                    <div className="absolute bottom-4 left-4 flex space-x-4">
                        <div className="flex items-center text-xs text-slate-400">
                            <div className="w-3 h-3 bg-red-500 rounded-full mr-2"></div> Coordinator
                        </div>
                        <div className="flex items-center text-xs text-slate-400">
                            <div className="w-3 h-3 bg-emerald-500 rounded-full mr-2"></div> Worker Agent
                        </div>
                        <div className="flex items-center text-xs text-slate-400">
                            <div className="w-3 h-3 bg-indigo-500 rounded-full mr-2"></div> Gossip Pulse
                        </div>
                    </div>
                </div>

                <div className="space-y-6">
                    <div className="bg-slate-800 p-5 rounded-2xl border border-slate-700">
                        <h3 className="text-sm font-bold text-slate-400 uppercase mb-4">Gossip Feed</h3>
                        <div className="space-y-3 max-h-[400px] overflow-y-auto pr-2">
                            {(topology as any).gossip?.slice(0, 10).map((event: any, i: number) => (
                                <div key={i} className="text-xs p-2 bg-slate-900/50 rounded border border-slate-700/50">
                                    <span className="text-indigo-400 font-mono">{event.source.substring(0, 6)}</span>
                                    <span className="text-slate-500 mx-1">→</span>
                                    <span className="text-emerald-400 font-mono">{event.target.substring(0, 6)}</span>
                                    <div className="text-[10px] text-slate-600 mt-1">State Sync • {new Date(event.timestamp).toLocaleTimeString()}</div>
                                </div>
                            ))}
                            {(!(topology as any).gossip || (topology as any).gossip.length === 0) && (
                                <div className="text-center py-10 text-slate-500 text-sm italic">Waiting for gossip...</div>
                            )}
                        </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4">
                        <div className="bg-slate-800 p-5 rounded-2xl border border-slate-700">
                            <h3 className="text-xs font-bold text-slate-500 uppercase">Active Nodes</h3>
                            <p className="text-3xl font-bold text-white mt-1">{topology.nodes.length}</p>
                        </div>
                        <div className="bg-slate-800 p-5 rounded-2xl border border-slate-700">
                            <h3 className="text-xs font-bold text-slate-500 uppercase">P2P Connections</h3>
                            <p className="text-3xl font-bold text-white mt-1">{topology.links.length}</p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};
