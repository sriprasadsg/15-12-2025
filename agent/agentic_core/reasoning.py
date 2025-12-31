import logging
import json

logger = logging.getLogger(__name__)

class AgenticReasoningEngine:
    """
    Core Decision Engine for the Agent.
    Orchestrates the flow between:
    1. Data Collection (Context)
    2. LLM Analysis (Reasoning)
    3. Safety Checks (Guardrails)
    4. Action Recommendation
    """
    
    def __init__(self, llm_engine, safety_guardrails, config=None):
        self.llm = llm_engine
        self.safety = safety_guardrails
        self.config = config or {}
        
        # Threshold for autonomous execution
        self.confidence_threshold = self.config.get("confidence_threshold", 0.8)
        self.require_approval = self.config.get("require_approval", True)

    def decide_action(self, context: dict) -> dict:
        """
        Main entry point for autonomous decision making.
        
        Returns a decision dict:
        {
            "action": <str>,
            "is_autonomous": <bool>,
            "reason": <str>,
            "plan": <dict> 
        }
        """
        # 1. Analyze Situation with LLM
        logger.info("Requesting LLM analysis for current context...")
        analysis = self.llm.analyze_situation(context)
        
        if "error" in analysis:
            return {
                "action": "none",
                "is_autonomous": False,
                "reason": f"LLM Analysis Failed: {analysis['error']}",
                "plan": {}
            }

        recommended_action = analysis.get("recommended_action", "none")
        confidence = analysis.get("confidence", 0.0)
        
        logger.info(f"LLM Recommended: '{recommended_action}' (Confidence: {confidence})")

        # 2. Check if LLM thinks it should be autonomous
        llm_autonomous_flag = analysis.get("is_autonomous_safe", False)

        # 3. Validation via Safety Guardrails
        is_safe, safety_reason = self.safety.is_safe_to_act(analysis)
        
        if not is_safe:
            logger.warning(f"Safety Check Failed: {safety_reason}")
            return {
                "action": recommended_action,
                "is_autonomous": False,
                "reason": f"Safety Guardrail Blocked: {safety_reason}",
                "plan": analysis
            }

        # 4. Final Decision Logic
        # Even if safe, we might enforce human approval via config
        if self.require_approval:
            return {
                "action": recommended_action,
                "is_autonomous": False,
                "reason": "Configuration requires human approval for all actions",
                "plan": analysis
            }
        
        # If we got here: Safe + Config allows autonomy + High confidence
        if confidence >= self.confidence_threshold and llm_autonomous_flag:
            return {
                "action": recommended_action,
                "is_autonomous": True,
                "reason": "Autonomous execution criteria met",
                "plan": analysis
            }
        
        return {
            "action": recommended_action,
            "is_autonomous": False,
            "reason": f"Low confidence or LLM flagged unsafe (Conf: {confidence})",
            "plan": analysis
        }
