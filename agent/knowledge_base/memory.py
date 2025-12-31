import json
import time
import logging
from pathlib import Path
from typing import List, Dict

logger = logging.getLogger(__name__)

class AgentMemory:
    """
    Lightweight Knowledge Base for the Agent.
    Stores past experiences to learn from successes and failures.
    Simulates a Vector DB using simple JSON storage for low overhead.
    """
    
    def __init__(self, data_dir="data"):
        self.data_dir = Path(data_dir)
        self.data_dir.mkdir(exist_ok=True)
        self.memory_file = self.data_dir / "agent_memory.json"
        self.experiences = self._load_memory()

    def _load_memory(self) -> List[Dict]:
        if self.memory_file.exists():
            try:
                return json.loads(self.memory_file.read_text())
            except Exception as e:
                logger.error(f"Failed to load memory: {e}")
                return []
        return []

    def _save_memory(self):
        try:
            self.memory_file.write_text(json.dumps(self.experiences, indent=2))
        except Exception as e:
            logger.error(f"Failed to save memory: {e}")

    def store_experience(self, context: dict, action: str, outcome: dict):
        """
        Record a new experience.
        """
        experience = {
            "id": f"exp_{int(time.time())}",
            "timestamp": time.time(),
            "context_summary": self._summarize_context(context),
            "action": action,
            "outcome": outcome, # e.g. {"success": True/False, "score": 0.9}
        }
        self.experiences.append(experience)
        self._save_memory()
        logger.info(f"Learned new experience: {action} -> Success: {outcome.get('success')}")

    def find_similar_situations(self, current_context: dict) -> List[Dict]:
        """
        Find past experiences that match the current context.
        (Simple keyword matching for now, replacing vector similarity)
        """
        matches = []
        current_summary = self._summarize_context(current_context)
        
        for exp in self.experiences:
            score = self._calculate_similarity(current_summary, exp['context_summary'])
            if score > 0.5: # Threshold
                matches.append(exp)
        
        # Sort by recency and success
        return sorted(matches, key=lambda x: x['timestamp'], reverse=True)[:5]

    def _summarize_context(self, context: dict) -> str:
        # Create a comparable string signature of the situation
        # e.g. "high_cpu | service_down:nginx"
        keys = []
        if context.get('cpu_usage', 0) > 80: keys.append("high_cpu")
        if context.get('memory_usage', 0) > 80: keys.append("high_memory")
        for alert in context.get('alerts', []):
            keys.append(f"alert:{alert.get('type')}")
        return " | ".join(keys)

    def _calculate_similarity(self, ctx1: str, ctx2: str) -> float:
        # Jaccard similarity of tokens
        set1 = set(ctx1.split(" | "))
        set2 = set(ctx2.split(" | "))
        if not set1 or not set2: return 0.0
        intersection = len(set1.intersection(set2))
        union = len(set1.union(set2))
        return intersection / union
