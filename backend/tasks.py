import sys
import os
from pathlib import Path

# Add 'agent' directory to sys.path
agent_dir = str(Path(__file__).parent.parent / "agent")
if agent_dir not in sys.path:
    sys.path.append(agent_dir)

from celery_app import celery_app

# Import Agent Components (Lazy import inside task to avoid import errors during worker startup if path issues)
# But here we try top-level
try:
    from agent import AgentCapabilityManager, load_config
except ImportError:
    # If running from backend dir, agent might not be found without sys.path
    pass

@celery_app.task(name='tasks.add')
def add(x, y):
    """
    Simple task to verify Celery worker is up and running.
    """
    time.sleep(2) # Simulate work
    return x + y

@celery_app.task(name='tasks.run_agent_task_async')
def run_agent_task_async(task_description: str, agent_id: str = "default"):
    """
    Executes the actual Agent Logic in a background process.
    """
    print(f"🚀 [Worker] Starting Agent Task: {task_description}")
    
    try:
        from agent import AgentCapabilityManager, load_config
        
        # 1. Load Config
        cfg = load_config()
        
        # 2. Initialize Agent
        print("... Initializing Agent Manager ...")
        manager = AgentCapabilityManager(cfg)
        manager.fetch_configuration() # Hydrate from backend if needed
        
        # 3. Execute Instruction
        print("... Executing Instruction ...")
        result = manager.execute_single_instruction(task_description)
        
        return result
        
    except Exception as e:
        print(f"❌ [Worker] Task Failed: {e}")
        return {
            "status": "failed",
            "error": str(e)
        }
