"""
Runtime Security Capability
Detects and monitors for malicious runtime behavior
"""
from .base import BaseCapability
import psutil
from typing import Dict, Any, List
from datetime import datetime

class RuntimeSecurityCapability(BaseCapability):
    
    def __init__(self, config=None):
        super().__init__(config)
        self.baseline_processes = set()
        self.suspicious_processes = []
    
    @property
    def capability_id(self) -> str:
        return "runtime_security"
    
    @property
    def capability_name(self) -> str:
        return "Runtime Security"
    
    def collect(self) -> Dict[str, Any]:
        """Monitor processes for suspicious behavior"""
        current_processes = set()
        high_resource_processes = []
        new_processes = []
        
        for proc in psutil.process_iter(['pid', 'name', 'cpu_percent', 'memory_percent', 'num_threads']):
            try:
                pinfo = proc.info
                proc_name = pinfo['name']
                current_processes.add(proc_name)
                
                # Check for high resource usage
                if pinfo['cpu_percent'] > 80 or pinfo['memory_percent'] > 50:
                    high_resource_processes.append({
                        "name": proc_name,
                        "pid": pinfo['pid'],
                        "cpu_percent": pinfo['cpu_percent'],
                        "memory_percent": round(pinfo['memory_percent'], 2),
                        "anomaly": "High resource usage"
                    })
                
                # Check for new processes  
                if self.baseline_processes and proc_name not in self.baseline_processes:
                    new_processes.append({
                        "name": proc_name,
                        "pid": pinfo['pid'],
                        "threads": pinfo['num_threads']
                    })
            except (psutil.NoSuchProcess, psutil.AccessDenied):
                pass
        
        # Update baseline
        if not self.baseline_processes:
            self.baseline_processes = current_processes
        
        # Detect suspicious patterns
        suspicious = self._detect_suspicious_patterns(high_resource_processes, new_processes)
        
        return {
            "active_processes": len(current_processes),
            "new_processes": len(new_processes),
            "high_resource_processes": high_resource_processes[:5],
            "suspicious_activities": suspicious,
            "scan_time": datetime.now().isoformat()
        }
    
    def _detect_suspicious_patterns(self, high_resource: List, new_procs: List) -> List[Dict[str, Any]]:
        """Detect suspicious patterns in process behavior"""
        suspicious = []
        
        # Flag processes with suspicious names
        suspicious_keywords = ['mimikatz', 'nc.exe', 'netcat', 'psexec', 'powershell -enc']
        
        for proc in new_procs:
            name = proc.get('name', '').lower()
            if any(keyword in name for keyword in suspicious_keywords):
                suspicious.append({
                    "type": "Suspicious Process Name",
                    "process": proc.get('name'),
                    "pid": proc.get('pid'),
                    "severity": "High"
                })
        
        # Flag unusual thread counts
        for proc in new_procs:
            if proc.get('threads', 0) > 100:
                suspicious.append({
                    "type": "Unusual Thread Count",
                    "process": proc.get('name'),
                    "pid": proc.get('pid'),
                    "threads": proc.get('threads'),
                    "severity": "Medium"
                })
        
        return suspicious
