"""
Log Collection Capability
Gathers and forwards logs from the host system
"""
from .base import BaseCapability
import platform
import subprocess
from typing import Dict, Any, List

class LogsCapability(BaseCapability):
    
    @property
    def capability_id(self) -> str:
        return "log_collection"
    
    @property
    def capability_name(self) -> str:
        return "Log Collection"
    
    def collect(self) -> Dict[str, Any]:
        """Collect recent system logs"""
        system = platform.system()
        logs = []
        
        try:
            if system == "Windows":
                logs = self._collect_windows_logs()
            elif system == "Linux":
                logs = self._collect_linux_logs()
            else:
                logs = [{"message": f"Log collection not supported on {system}", "level": "INFO"}]
        except Exception as e:
            logs = [{"message": f"Log collection error: {e}", "level": "ERROR"}]
        
        return {"logs": logs, "count": len(logs)}
    
    def _collect_windows_logs(self) -> List[Dict[str, Any]]:
        """Collect Windows Event Logs"""
        try:
            result = subprocess.run(
                ['powershell', '-Command', 
                 'Get-EventLog -LogName System -Newest 10 | Select-Object TimeGenerated, EntryType, Message | ConvertTo-Json'],
                capture_output=True, text=True, timeout=5
            )
            if result.returncode == 0 and result.stdout:
                import json
                logs_data = json.loads(result.stdout)
                if not isinstance(logs_data, list):
                    logs_data = [logs_data]
                return [
                    {
                        "timestamp": log.get("TimeGenerated", ""),
                        "level": log.get("EntryType", "INFO"),
                        "message": log.get("Message", "")[:200]  # Truncate long messages
                    }
                    for log in logs_data
                ]
        except Exception as e:
            return [{"message": f"Windows log error: {e}", "level": "ERROR"}]
        return []
    
    def _collect_linux_logs(self) -> List[Dict[str, Any]]:
        """Collect Linux system logs"""
        try:
            result = subprocess.run(
                ['journalctl', '-n', '10', '--output=json'],
                capture_output=True, text=True, timeout=5
            )
            if result.returncode == 0:
                import json
                logs = []
                for line in result.stdout.strip().split('\n'):
                    if line:
                        log = json.loads(line)
                        logs.append({
                            "timestamp": log.get("__REALTIME_TIMESTAMP", ""),
                            "level": log.get("PRIORITY", "INFO"),
                            "message": log.get("MESSAGE", "")[:200]
                        })
                return logs
        except Exception as e:
            return [{"message": f"Linux log error: {e}", "level": "ERROR"}]
        return []
