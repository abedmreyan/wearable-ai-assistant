"""
Summarization using DeepSeek API.
Uses API only for non-continuous operations (summarization, analysis).
"""
import logging
from typing import List, Optional
from dataclasses import dataclass
import httpx

from config import settings

logger = logging.getLogger(__name__)

DEEPSEEK_API_URL = f"{settings.deepseek_base_url}/v1/chat/completions"


@dataclass
class Summary:
    """Conversation summary."""
    brief: str           # One-line summary
    detailed: str        # Detailed summary
    key_points: List[str]  # Bullet points
    action_items: List[str]  # Tasks/actions mentioned
    topics: List[str]    # Main topics discussed


class DeepSeekSummarizer:
    """
    Summarization using DeepSeek API.
    
    Uses DeepSeek's chat API for generating summaries.
    This is for non-continuous, one-time operations only.
    """
    
    def __init__(self):
        self.api_key = settings.deepseek_api_key
        self.base_url = settings.deepseek_base_url
        
        if not self.api_key:
            logger.warning("DEEPSEEK_API_KEY not set. Summarization will be disabled.")
    
    async def summarize(
        self,
        transcript: str,
        speaker_info: Optional[dict] = None,
    ) -> Summary:
        """
        Generate a summary of the transcript.
        
        Args:
            transcript: Full conversation transcript
            speaker_info: Optional speaker name mappings
            
        Returns:
            Summary with brief, detailed, key points, actions, topics
        """
        if not self.api_key:
            return self._fallback_summary(transcript)
        
        # Build context about speakers
        speaker_context = ""
        if speaker_info:
            speaker_context = "\n\nSpeaker identification:\n"
            for speaker_id, name in speaker_info.items():
                speaker_context += f"- {speaker_id}: {name}\n"
        
        prompt = f"""Analyze this conversation transcript and provide:
1. A one-line brief summary (max 100 characters)
2. A detailed summary (2-3 paragraphs)
3. Key points discussed (bullet list)
4. Action items or tasks mentioned (bullet list)
5. Main topics covered (comma-separated list)
{speaker_context}
TRANSCRIPT:
{transcript}

Respond in this exact JSON format:
{{
    "brief": "One line summary here",
    "detailed": "Detailed summary here...",
    "key_points": ["Point 1", "Point 2", "Point 3"],
    "action_items": ["Action 1", "Action 2"],
    "topics": ["Topic 1", "Topic 2", "Topic 3"]
}}"""
        
        try:
            async with httpx.AsyncClient(timeout=60.0) as client:
                response = await client.post(
                    f"{self.base_url}/v1/chat/completions",
                    headers={
                        "Authorization": f"Bearer {self.api_key}",
                        "Content-Type": "application/json",
                    },
                    json={
                        "model": "deepseek-chat",
                        "messages": [
                            {
                                "role": "system",
                                "content": "You are a helpful assistant that summarizes conversations. Always respond with valid JSON."
                            },
                            {
                                "role": "user",
                                "content": prompt
                            }
                        ],
                        "temperature": 0.3,
                        "max_tokens": 2000,
                    },
                )
                
                response.raise_for_status()
                data = response.json()
                
                # Extract content from response
                content = data["choices"][0]["message"]["content"]
                
                # Parse JSON response
                import json
                # Handle markdown code blocks if present
                if "```json" in content:
                    content = content.split("```json")[1].split("```")[0]
                elif "```" in content:
                    content = content.split("```")[1].split("```")[0]
                
                result = json.loads(content.strip())
                
                return Summary(
                    brief=result.get("brief", ""),
                    detailed=result.get("detailed", ""),
                    key_points=result.get("key_points", []),
                    action_items=result.get("action_items", []),
                    topics=result.get("topics", []),
                )
                
        except httpx.HTTPError as e:
            logger.error(f"DeepSeek API error: {e}")
            return self._fallback_summary(transcript)
        except Exception as e:
            logger.error(f"Summarization error: {e}")
            return self._fallback_summary(transcript)
    
    def _fallback_summary(self, transcript: str) -> Summary:
        """Generate a basic summary without API."""
        words = transcript.split()
        word_count = len(words)
        
        # Simple extractive summary: first 50 words
        brief = " ".join(words[:20]) + "..." if word_count > 20 else transcript
        
        return Summary(
            brief=brief[:100],
            detailed=f"Transcript contains {word_count} words. API summarization unavailable.",
            key_points=["Full transcript available for review"],
            action_items=[],
            topics=["Conversation"],
        )
    
    async def extract_entities(self, transcript: str) -> dict:
        """
        Extract named entities from the transcript.
        
        Returns dict with people, places, organizations, dates, etc.
        """
        if not self.api_key:
            return {"entities": []}
        
        prompt = f"""Extract named entities from this transcript. 
Return JSON with categories: people, organizations, locations, dates, products, other.

TRANSCRIPT:
{transcript}

Respond in JSON format:
{{
    "people": ["Name 1", "Name 2"],
    "organizations": ["Org 1"],
    "locations": ["Place 1"],
    "dates": ["Date 1"],
    "products": ["Product 1"],
    "other": ["Other entity"]
}}"""
        
        try:
            async with httpx.AsyncClient(timeout=30.0) as client:
                response = await client.post(
                    f"{self.base_url}/v1/chat/completions",
                    headers={
                        "Authorization": f"Bearer {self.api_key}",
                        "Content-Type": "application/json",
                    },
                    json={
                        "model": "deepseek-chat",
                        "messages": [
                            {"role": "user", "content": prompt}
                        ],
                        "temperature": 0.1,
                        "max_tokens": 500,
                    },
                )
                
                response.raise_for_status()
                data = response.json()
                content = data["choices"][0]["message"]["content"]
                
                import json
                if "```" in content:
                    content = content.split("```json")[1].split("```")[0] if "```json" in content else content.split("```")[1].split("```")[0]
                
                return json.loads(content.strip())
                
        except Exception as e:
            logger.error(f"Entity extraction error: {e}")
            return {"entities": []}


# Singleton instance
summarizer = DeepSeekSummarizer()

