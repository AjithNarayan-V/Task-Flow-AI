"""
AI Parser - Gemini integration for natural language processing.

ARCHITECTURE PRINCIPLE:
AI acts ONLY as an input and intent-interpretation layer. It does NOT contain 
business logic. The system remains fully functional even if AI is disabled or 
removed - in that case, clients must use the structured command API directly.

AI output is treated as UNTRUSTED input and must pass through the same validation
and business rules as any other user input (via the handler and TaskService).

This module handles:
1. Calling Gemini API to parse natural language into structured commands
2. Validating Gemini output against expected schema
3. Returning clear errors when AI is unavailable (no regex fallback)
"""

import json
import logging
from datetime import datetime
from typing import Any, Dict, Optional

from django.conf import settings

logger = logging.getLogger(__name__)


# System prompt for Gemini - defines the structured output format
SYSTEM_PROMPT = """You are an intelligent task management assistant. Your job is to parse natural language commands into structured JSON actions.

CRITICAL RULES:
1. Extract the EXACT task title from user input - preserve original wording
2. For "create" actions, the title is whatever comes after keywords like "called", "named", "titled", or after "create/add/new task"
3. Return ONLY valid JSON - no markdown, no explanation, no extra text
4. Be precise with title extraction

ACTIONS:
- create: Create a new task (extract title from: "called X", "named X", or text after "create task")
- view: View a specific task
- update: Update task fields
- delete: Delete a task  
- change_state: Change task state ("start/begin" → "In Progress", "complete/done/finish" → "Completed")
- list: List tasks with optional filters

JSON OUTPUT FORMAT:
{{
    "action": "create|view|update|delete|change_state|list",
    "match": {{
        "by": "id|title",
        "value": "exact task title or id to search"
    }},
    "new_state": "In Progress|Completed",
    "fields": {{
        "title": "exact title as specified by user",
        "description": "description if provided",
        "priority": 1-3,
        "due_date": "ISO 8601 date string (YYYY-MM-DD) or null"
    }},
    "filters": {{
        "state": "Not Started|In Progress|Completed",
        "search": "search term"
    }},
    "scope": "ALL",
    "confidence": 0.0-1.0
}}

Priority levels: 1 = High, 2 = Medium, 3 = Low
Current Date (for relative dates): {current_date}

CRITICAL: Do NOT include "due date", "priority", "with", "by" phrases in the 'title'. Extract them into 'fields'.

EXAMPLES:

Input: "Create a task called Prepare presentation due tomorrow"
Output: {{"action": "create", "fields": {{"title": "Prepare presentation", "due_date": "{tomorrow_date}"}}, "confidence": 0.95}}

Input: "Add new task: 'Review quarterly report' due on 30 Jan 2026"
Output: {{"action": "create", "fields": {{"title": "Review quarterly report", "due_date": "2026-01-30"}}, "confidence": 0.95}}

Input: "Create task Fix login bug with priority 1 by next week"
Output: {{"action": "create", "fields": {{"title": "Fix login bug", "priority": 1, "due_date": "{next_week_date}"}}, "confidence": 0.9}}

Input: "New task Buy groceries"
Output: {{"action": "create", "fields": {{"title": "Buy groceries"}}, "confidence": 0.9}}

Input: "Update task 'Buy milk' description to 'Almond milk'"
Output: {{"action": "update", "fields": {{"description": "Almond milk"}}, "match": {{"by": "title", "value": "Buy milk"}}, "confidence": 0.9}}

Input: "Change priority of 'Fix bug' to 1"
Output: {{"action": "update", "fields": {{"priority": 1}}, "match": {{"by": "title", "value": "Fix bug"}}, "confidence": 0.9}}

Input: "Start working on the presentation task"
Output: {{"action": "change_state", "new_state": "In Progress", "match": {{"by": "title", "value": "presentation"}}, "confidence": 0.85}}

Input: "Mark design review as complete"
Output: {{"action": "change_state", "new_state": "Completed", "match": {{"by": "title", "value": "design review"}}, "confidence": 0.9}}

Input: "Show all completed tasks"
Output: {{"action": "list", "filters": {{"state": "Completed"}}, "confidence": 0.95}}

Input: "Show all my tasks"
Output: {{"action": "list", "filters": {{}}, "confidence": 0.95}}

Input: "Update all in progress tasks to completed"
Output: {{"action": "change_state", "scope": "ALL", "new_state": "Completed", "filters": {{"state": "In Progress"}}, "confidence": 0.95}}

Input: "Delete all completed tasks"
Output: {{"action": "delete", "scope": "ALL", "filters": {{"state": "Completed"}}, "confidence": 0.95}}

Input: "Delete task Buy groceries"
Output: {{"action": "delete", "match": {{"by": "title", "value": "Buy groceries"}}, "confidence": 0.9}}

Input: "Create a task"
Output: {{"action": "create", "fields": {{}}, "incomplete": true, "confidence": 0.9}}

Return ONLY the JSON object, nothing else."""


# Allowed values for validation (business rules applied by handler/service)
ALLOWED_ACTIONS = ['create', 'view', 'update', 'delete', 'change_state', 'list']
VALID_STATES = ['Not Started', 'In Progress', 'Completed']


class AIParseError(Exception):
    """Raised when AI parsing fails."""
    pass


class AIUnavailableError(Exception):
    """Raised when AI service is not configured or unavailable."""
    pass


class GeminiParser:
    """
    Parser that uses Gemini AI to convert natural language to structured commands.
    
    This is purely an INPUT INTERPRETATION layer - it converts natural language
    to structured data. All business logic validation happens in the handler/service.
    """
    
    def __init__(self):
        self.api_key = getattr(settings, 'GEMINI_API_KEY', None)
        self._client = None
    
    @property
    def client(self):
        """Lazy load Gemini client."""
        if self._client is None and self.api_key:
            try:
                from google import genai
                self._client = genai.Client(api_key=self.api_key)
            except ImportError:
                logger.error("google-genai package not installed. Run: pip install google-genai")
            except Exception as e:
                logger.error(f"Failed to initialize Gemini client: {e}")
        return self._client
    
    @property
    def is_available(self) -> bool:
        """Check if AI parsing is available."""
        return bool(self.api_key and self.client)
    
    def parse(self, text: str, context: Optional[Dict] = None) -> Dict[str, Any]:
        """
        Parse natural language text into structured command.
        
        Args:
            text: Natural language command from user
            context: Optional context (e.g., user's task titles for better matching)
            
        Returns:
            Structured command dict that passes through validation
            
        Raises:
            AIUnavailableError: When AI service is not configured
            AIParseError: When AI returns invalid/unparseable response
        """
        if not self.is_available:
            raise AIUnavailableError(
                "AI service is not configured. Please set GEMINI_API_KEY in settings "
                "or use the structured command API directly."
            )
        
        try:
            # Build prompt with current date context for relative date parsing
            from datetime import timedelta
            today = datetime.now()
            current_date = today.strftime('%Y-%m-%d')
            tomorrow_date = (today + timedelta(days=1)).strftime('%Y-%m-%d')
            next_week_date = (today + timedelta(days=7)).strftime('%Y-%m-%d')
            
            prompt = SYSTEM_PROMPT.format(
                current_date=current_date,
                tomorrow_date=tomorrow_date,
                next_week_date=next_week_date
            ) + "\n\n"
            
            # Add context about user's existing tasks for better matching
            if context and 'task_titles' in context:
                prompt += f"CONTEXT - User's existing task titles: {context['task_titles']}\n\n"
            
            prompt += f"USER INPUT: {text}\n\nJSON OUTPUT:"
            
            from google.genai import types
            
            response = self.client.models.generate_content(
                model='gemini-2.5-flash',
                contents=prompt,
                config=types.GenerateContentConfig(
                    temperature=0.1,  # Low temperature for consistent parsing
                    top_p=0.8,
                    top_k=40,
                    max_output_tokens=1024,
                )
            )
            
            response_text = response.text.strip()
            logger.debug(f"Gemini raw response: {response_text}")
            
            # Extract JSON from response (handle markdown wrapping)
            response_text = self._extract_json(response_text)
            parsed = json.loads(response_text)
            logger.debug(f"Parsed JSON: {parsed}")
            
            # Validate and sanitize AI output (AI is untrusted!)
            return self._validate_output(parsed)
            
        except json.JSONDecodeError as e:
            logger.error(f"Failed to parse Gemini response as JSON: {e}")
            raise AIParseError(
                "I couldn't understand that command. Please try rephrasing it, "
                "for example: 'Create a task called Meeting notes' or 'Show all my tasks'"
            )
        except AIParseError:
            raise
        except Exception as e:
            logger.error(f"Gemini API call failed: {e}")
            raise AIParseError(
                f"AI service temporarily unavailable. Please try again or use specific commands."
            )
    
    def _extract_json(self, text: str) -> str:
        """Extract JSON from potentially markdown-wrapped response."""
        import re
        text = text.strip()
        
        # Handle markdown code blocks
        if text.startswith('```'):
            lines = text.split('\n')
            json_lines = []
            in_json = False
            for line in lines:
                if line.startswith('```json') or line.startswith('```'):
                    in_json = not in_json
                    continue
                if in_json:
                    json_lines.append(line)
            text = '\n'.join(json_lines).strip()
        
        # If still not starting with {, try to find JSON object
        if not text.startswith('{'):
            match = re.search(r'\{.*\}', text, re.DOTALL)
            if match:
                text = match.group(0)
        
        return text
    
    def _validate_output(self, parsed: Dict[str, Any]) -> Dict[str, Any]:
        """
        Validate and sanitize Gemini output.
        
        AI output is UNTRUSTED - this function ensures it conforms to expected
        schema before passing to business logic layer.
        """
        # Validate action
        action = parsed.get('action', '').lower()
        if action not in ALLOWED_ACTIONS:
            raise AIParseError(f"Invalid action: {action}. Allowed: {ALLOWED_ACTIONS}")
        
        result = {'action': action}
        
        # Validate match specification
        if 'match' in parsed:
            match = parsed['match']
            if isinstance(match, dict):
                by = match.get('by', 'title')
                if by not in ['id', 'title']:
                    by = 'title'
                value = str(match.get('value', '')).strip()
                if value:
                    result['match'] = {'by': by, 'value': value}
        
        # Validate new_state
        if 'new_state' in parsed:
            new_state = parsed['new_state']
            if new_state in VALID_STATES:
                result['new_state'] = new_state
            else:
                raise AIParseError(f"Invalid state: {new_state}. Valid states: {VALID_STATES}")
        
        # Validate and sanitize fields
        if 'fields' in parsed:
            fields = parsed['fields']
            if isinstance(fields, dict):
                validated_fields = {}
                
                if 'title' in fields and fields['title']:
                    title = str(fields['title']).strip().strip('"\'')
                    if title:
                        validated_fields['title'] = title[:255]  # Max length
                
                if 'description' in fields and fields['description']:
                    validated_fields['description'] = str(fields['description']).strip()
                
                if 'priority' in fields:
                    try:
                        priority = int(fields['priority'])
                        validated_fields['priority'] = max(1, min(3, priority))  # Clamp 1-3
                    except (ValueError, TypeError):
                        pass  # Ignore invalid priority
                
                if 'due_date' in fields and fields['due_date']:
                    validated_fields['due_date'] = str(fields['due_date'])
                
                if validated_fields:
                    result['fields'] = validated_fields
        
        # Validate filters
        if 'filters' in parsed:
            filters = parsed['filters']
            if isinstance(filters, dict):
                validated_filters = {}
                if 'state' in filters and filters['state'] in VALID_STATES:
                    validated_filters['state'] = filters['state']
                if 'search' in filters and filters['search']:
                    validated_filters['search'] = str(filters['search'])[:100]  # Max length
                if validated_filters:
                    result['filters'] = validated_filters
        
        # Validate confidence score
        if 'confidence' in parsed:
            try:
                result['confidence'] = min(1.0, max(0.0, float(parsed['confidence'])))
            except (ValueError, TypeError):
                result['confidence'] = 0.5
        else:
            result['confidence'] = 0.8
        
        # Pass through flags
        if parsed.get('incomplete'):
            result['incomplete'] = True
            
        if parsed.get('ambiguous'):
            result['ambiguous'] = True
            
        if parsed.get('scope') == 'ALL':
            result['scope'] = 'ALL'
        
        return result


# Module-level parser instance
parser = GeminiParser()


def parse_command(text: str, context: Optional[Dict] = None) -> Dict[str, Any]:
    """
    Convenience function to parse a natural language command.
    
    This is the main entry point for AI-based parsing.
    
    Args:
        text: Natural language command
        context: Optional context for better parsing
        
    Returns:
        Structured command dict
        
    Raises:
        AIUnavailableError: When AI is not configured
        AIParseError: When parsing fails
    """
    return parser.parse(text, context)


def is_ai_available() -> bool:
    """Check if AI parsing service is available."""
    return parser.is_available
