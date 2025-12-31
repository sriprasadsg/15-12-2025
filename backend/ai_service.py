
import google.generativeai as genai
import json
import os
from database import get_database

class IncidentAnalyzer:
    def __init__(self):
        self.model = None
        self.is_configured = False

    async def initialize(self):
        """
        Initialize the Gemini model using settings from the database.
        """
        db = get_database()
        settings = await db.system_settings.find_one({"type": "llm"})
        
        if settings and settings.get("apiKey"):
            try:
                genai.configure(api_key=settings["apiKey"])
                model_name = settings.get("model", "gemini-pro")
                self.model = genai.GenerativeModel(model_name)
                self.is_configured = True
                print(f"AI Service Initialized with model: {model_name}")
            except Exception as e:
                print(f"Failed to initialize AI Service: {e}")
                self.is_configured = False
        else:
            print("AI Service: No API Key found in settings.")
            self.is_configured = False

    async def analyze_impact(self, context_data: dict):
        """
        Analyze an incident using GenAI.
        """
        if not self.is_configured:
            await self.initialize()
            if not self.is_configured:
                return {
                    "error": "AI Service not configured. Please set API Key in Settings.",
                    "isMock": True
                }

        prompt = f"""
        You are an expert Security Operations Center (SOC) AI Analyst.
        Analyze the following incident context and provide a structured impact assessment.

        INCIDENT CONTEXT:
        {json.dumps(context_data, indent=2)}

        Provide your response in raw JSON format with the following structure:
        {{
            "summary": "1-2 sentence executive summary",
            "rootCauseAnalysis": "Likely root cause based on evidence",
            "severityAssessment": "Low/Medium/High/Critical with justification",
            "impactedServices": ["List of likely impacted business services"],
            "mitigationSteps": ["Step-by-step remediation plan"],
            "containmentStrategy": "Immediate actions to stop the threat"
        }}
        """

        try:
            response = self.model.generate_content(prompt)
            # Cleanup Markdown code blocks if present
            cleaned_text = response.text.replace("```json", "").replace("```", "").strip()
            return json.loads(cleaned_text)
        except Exception as e:
            print(f"AI Analysis Failed: {e}")
            return {
                "error": f"AI Analysis failed: {str(e)}",
                "fallback": "Please analyze manually."
            }

    async def chat(self, message: str, context: dict):
        """Chat with the AI assistant"""
        if not self.is_configured:
            await self.initialize()
        
        if not self.is_configured:
            return "AI Service not configured. Please set API Key in Settings."
            
        prompt = f"""
        You are a helpful AI assistant for an enterprise IT platform.
        Context: User is viewing {context.get('currentView', 'unknown')}.
        User Query: {message}
        Provide a helpful, concise response.
        """
        try:
            response = self.model.generate_content(prompt)
            return response.text
        except Exception as e:
            return f"Error: {str(e)}"

ai_service = IncidentAnalyzer()
