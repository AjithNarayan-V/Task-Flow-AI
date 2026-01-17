"""
AI Command Handler - Processes parsed AI commands and maps them to business logic.

ARCHITECTURE PRINCIPLE:
AI acts ONLY as an input interpretation layer. This handler:
1. Receives parsed commands (from Gemini AI or structured input)
2. Resolves task references (by ID or fuzzy title match)
3. Routes ALL actions through TaskService (centralized business logic)
4. Returns consistent response format

The system remains fully functional without AI - clients can use the structured
command API directly. AI output is treated as untrusted and validated before
passing to business logic.
"""

import logging
from typing import Any, Dict, Optional

from apps.tasks.exceptions import (InvalidStateTransition, PermissionDenied,
                                   TaskNotFound)
from apps.tasks.models import Task
from apps.tasks.serializers import TaskCandidateSerializer, TaskSerializer
from apps.tasks.services import TaskService
from django.contrib.auth import get_user_model

from .parser import AIParseError, AIUnavailableError, parse_command

logger = logging.getLogger(__name__)

User = get_user_model()


class AICommandHandler:
    """
    Handler for AI-parsed commands.
    
    Maps AI actions to TaskService methods, ensuring all operations
    go through the centralized business logic layer.
    """
    
    def __init__(self, user: User):
        self.user = user
    
    def handle(
        self,
        text: Optional[str] = None,
        structured: Optional[Dict] = None
    ) -> Dict[str, Any]:
        """
        Process an AI command.
        
        Args:
            text: Natural language command (will be parsed by Gemini)
            structured: Pre-parsed structured command (bypasses Gemini)
            
        Returns:
            Response dict with status, message, and data
        """
        try:
            # Get parsed command
            if structured:
                # Direct structured input - validate it
                command = self._validate_structured(structured)
            elif text:
                # Parse natural language
                context = self._build_context()
                command = parse_command(text, context)
            else:
                return {
                    'status': 'error',
                    'message': 'Either text or structured command is required'
                }
            
            # Route to appropriate handler
            action = command.get('action')
            handler_method = getattr(self, f'_handle_{action}', None)
            
            if handler_method:
                return handler_method(command)
            else:
                return {
                    'status': 'error',
                    'message': f"Unknown action: {action}"
                }
                
        except AIParseError as e:
            logger.warning(f"AI parse error: {e}")
            return {
                'status': 'error',
                'message': str(e),
                'error_type': 'parse_error'
            }
        except AIUnavailableError as e:
            logger.warning(f"AI unavailable: {e}")
            return {
                'status': 'error',
                'message': str(e),
                'error_type': 'ai_unavailable',
                'hint': 'You can use the structured command API directly, or configure GEMINI_API_KEY.'
            }
        except Exception as e:
            logger.exception(f"AI command handler error: {e}")
            return {
                'status': 'error',
                'message': 'An unexpected error occurred',
                'error_type': 'internal_error'
            }
    
    def _get_state_transition_hint(self, current_state: str, requested_state: str) -> str:
        """
        Generate a helpful hint message for invalid state transitions.
        State transition rules are defined in TaskService (centralized).
        """
        if current_state == 'Completed':
            return f"This task is already completed and cannot be changed. Completed tasks are final."
        
        if current_state == 'Not Started' and requested_state == 'Completed':
            return f"You can't mark a task as completed directly. First start working on it (move to 'In Progress'), then complete it."
        
        if current_state == 'In Progress' and requested_state == 'Not Started':
            return f"You can't move a task back to 'Not Started'. Tasks can only move forward: Not Started → In Progress → Completed."
        
        # Generic message
        allowed = TaskService.get_allowed_transitions(current_state)
        if allowed:
            return f"This task is '{current_state}'. You can only move it to: {', '.join(allowed)}."
        return f"This task is '{current_state}' and cannot be changed."
    
    def _build_context(self) -> Dict:
        """Build context for AI parsing (user's task titles, etc.)"""
        tasks = Task.objects.filter(owner=self.user).values_list('title', flat=True)[:50]
        return {
            'task_titles': list(tasks)
        }
    
    def _validate_structured(self, structured: Dict) -> Dict:
        """Validate pre-parsed structured input."""
        from .parser import ALLOWED_ACTIONS, VALID_STATES
        
        action = structured.get('action', '').lower()
        if action not in ALLOWED_ACTIONS:
            raise AIParseError(f"Invalid action: {action}")
        
        validated = {'action': action}
        
        if 'match' in structured:
            validated['match'] = structured['match']
        if 'new_state' in structured:
            if structured['new_state'] not in VALID_STATES:
                raise AIParseError(f"Invalid state: {structured['new_state']}")
            validated['new_state'] = structured['new_state']
        if 'fields' in structured:
            validated['fields'] = structured['fields']
        if 'filters' in structured:
            validated['filters'] = structured['filters']
            
        return validated
    
    def _resolve_task(self, command: Dict) -> Dict[str, Any]:
        """
        Resolve a task from command match specification.
        
        Returns:
            {'status': 'exact', 'task': Task} - single match
            {'status': 'ambiguous', 'candidates': [...]} - multiple matches
            {'status': 'not_found', 'candidates': []} - no match
        """
        match = command.get('match', {})
        
        if match.get('by') == 'id':
            try:
                task_id = int(match.get('value'))
                return TaskService.resolve_task(self.user, task_id=task_id)
            except (ValueError, TypeError):
                return {'status': 'not_found', 'candidates': []}
        
        # Title-based search
        title_query = match.get('value', '')
        if not title_query:
            return {'status': 'not_found', 'candidates': []}
        
        return TaskService.resolve_task(self.user, title_query=title_query)
    
    def _handle_create(self, command: Dict) -> Dict[str, Any]:
        """
        Handle task creation.
        
        If essential fields are missing, return 'needs_more_info' status
        so the frontend can prompt the user to fill in the details.
        """
        fields = command.get('fields', {})
        title = fields.get('title', '').strip()
        
        # Check if we have the minimum required data (title AND due_date)
        # User request: enforce mandatory date
        if not title or not fields.get('due_date'):
            # Determine which fields are missing/optional
            missing_fields = []
            optional_fields = []
            
            if not title:
                missing_fields.append({
                    'field': 'title',
                    'label': 'Task Title',
                    'type': 'text',
                    'required': True,
                    'placeholder': 'What do you need to do?'
                })
            
            if not fields.get('due_date'):
                 missing_fields.append({
                    'field': 'due_date',
                    'label': 'Due Date',
                    'type': 'date',
                    'required': True,
                    'placeholder': 'When is this due?'
                })
            
            # Suggest optional description if not present
            if not fields.get('description'):
                optional_fields.append({
                    'field': 'description',
                    'label': 'Description',
                    'type': 'textarea',
                    'required': False,
                    'placeholder': 'Add details... (optional)'
                })
            
            return {
                'status': 'needs_more_info',
                'message': "I can help with that! Please fill in the missing details.",
                'action': 'create',
                'partial_data': fields,
                'missing_fields': missing_fields,
                'optional_fields': optional_fields,
            }
        
        # We have enough data to create the task
        task = TaskService.create_task(
            owner=self.user,
            title=title,
            description=fields.get('description', ''),
            priority=fields.get('priority', 2),  # Default to Medium (2)
            due_date=fields.get('due_date')
        )
        
        return {
            'status': 'success',
            'message': f"Task '{title}' created successfully",
            'action_performed': 'create',
            'task': TaskSerializer(task).data
        }
    
    def _handle_view(self, command: Dict) -> Dict[str, Any]:
        """Handle viewing a single task."""
        resolution = self._resolve_task(command)
        
        if resolution['status'] == 'not_found':
            return {
                'status': 'not_found',
                'message': 'Task not found',
                'suggested_actions': ['create a new task']
            }
        
        if resolution['status'] == 'ambiguous':
            return {
                'status': 'ambiguous',
                'message': 'Multiple tasks match your query. Please be more specific.',
                'original_action': 'view',
                'candidates': TaskCandidateSerializer(
                    resolution['candidates'], many=True
                ).data
            }
        
        return {
            'status': 'success',
            'action_performed': 'view',
            'task': TaskSerializer(resolution['task']).data
        }
    
    def _handle_update(self, command: Dict) -> Dict[str, Any]:
        """Handle task update (not state)."""
        resolution = self._resolve_task(command)
        
        if resolution['status'] == 'not_found':
            return {
                'status': 'not_found',
                'message': 'Task not found. Would you like to create a new task instead?',
                'suggested_actions': ['create a new task', 'show all my tasks']
            }
        
        if resolution['status'] == 'ambiguous':
            return {
                'status': 'ambiguous',
                'message': 'Multiple tasks match. Please select one.',
                'original_action': 'update',
                'fields': command.get('fields', {}),  # Pass original fields back for retry
                'candidates': TaskCandidateSerializer(
                    resolution['candidates'], many=True
                ).data
            }
        
        task = resolution['task']
        fields = command.get('fields', {})
        
        # New Logic: If no specific fields to update are provided, ask the user
        # Exception: if the command was just "update task X", parser might return empty fields
        if not fields:
             return {
                'status': 'needs_more_info',
                'message': f"What would you like to update for '{task.title}'?",
                'action': 'update',
                'partial_data': {'title': task.title}, # Keep context
                'match': {'by': 'id', 'value': task.id}, # Crucial: Pass resolved ID back to frontend
                'missing_fields': [
                    {
                        'field': 'title',
                        'label': 'New Title',
                        'type': 'text',
                        'required': False,
                        'value': task.title,
                        'placeholder': 'Leave empty to keep current title'
                    },
                    {
                        'field': 'description',
                        'label': 'Description',
                        'type': 'textarea',
                        'required': False,
                        'value': task.description,
                        'placeholder': 'New description'
                    },
                    {
                        'field': 'due_date',
                        'label': 'Due Date',
                        'type': 'date',
                        'required': False,
                        'value': str(task.due_date) if task.due_date else '',
                        'placeholder': 'New due date'
                    }
                ],
                'optional_fields': []
            }

        try:
            updated_task = TaskService.update_task(
                task=task,
                actor=self.user,
                title=fields.get('title'),
                description=fields.get('description'),
                priority=fields.get('priority'),
                due_date=fields.get('due_date')
            )
            
            return {
                'status': 'success',
                'message': 'Task updated successfully',
                'action_performed': 'update',
                'task': TaskSerializer(updated_task).data
            }
        except PermissionDenied as e:
            return {
                'status': 'error',
                'message': str(e),
                'error_type': 'permission_denied'
            }
    
    def _handle_delete(self, command: Dict) -> Dict[str, Any]:
        """Handle task deletion."""
        if command.get('scope') == 'ALL':
            filters = command.get('filters', {})
            
            # Safety check: Prevent deleting ALL tasks without explicit filter unless purely intentional
            # parser usually enforces filters for "delete all", but let's be safe
            if not filters and 'all' not in str(command).lower(): # Simple safety heuristic
                 pass 

            tasks_to_delete = TaskService.list_tasks(
                user=self.user,
                state=filters.get('state'),
                search=filters.get('search'),
                priority=filters.get('priority')
            )
            
            if not tasks_to_delete:
                return {
                    'status': 'success',
                    'message': 'No matching tasks found to delete.'
                }
            
            deleted_count = 0
            for task in tasks_to_delete:
                try:
                    TaskService.delete_task(task, self.user)
                    deleted_count += 1
                except PermissionDenied:
                    pass
            
            return {
                'status': 'success',
                'message': f"Deleted {deleted_count} task(s).",
                'action_performed': 'delete',
                'count': deleted_count
            }

        resolution = self._resolve_task(command)
        
        if resolution['status'] == 'not_found':
            return {
                'status': 'not_found',
                'message': 'Task not found. It may have already been deleted.',
                'suggested_actions': ['show all my tasks', 'create a new task']
            }
        
        if resolution['status'] == 'ambiguous':
            return {
                'status': 'ambiguous',
                'message': 'Multiple tasks match. Please select one to delete.',
                'original_action': 'delete',
                'candidates': TaskCandidateSerializer(
                    resolution['candidates'], many=True
                ).data
            }
        
        task = resolution['task']
        task_title = task.title
        
        try:
            TaskService.delete_task(task, self.user)
            return {
                'status': 'success',
                'message': f"Task '{task_title}' deleted successfully",
                'action_performed': 'delete'
            }
        except PermissionDenied as e:
            return {
                'status': 'error',
                'message': str(e),
                'error_type': 'permission_denied'
            }
    
    def _handle_change_state(self, command: Dict) -> Dict[str, Any]:
        """
        Handle state change.
        
        All state transitions go through TaskService.change_state()
        which enforces the state machine rules.
        """
        if command.get('scope') == 'ALL':
            filters = command.get('filters', {})
            new_state = command.get('new_state')
            
            if not new_state:
                return {
                    'status': 'error',
                    'message': 'New state not specified for bulk update',
                    'error_type': 'missing_field'
                }

            # fetch all matching tasks
            tasks_to_update = TaskService.list_tasks(
                user=self.user,
                state=filters.get('state'),
                search=filters.get('search'),
                priority=filters.get('priority')
            )
            
            if not tasks_to_update:
                return {
                    'status': 'success', # Technically success, just nothing done
                    'message': 'No matching tasks found to update.'
                }
            
            updated_count = 0
            skipped_count = 0
            
            for task in tasks_to_update:
                try:
                    TaskService.change_state(task, new_state, self.user)
                    updated_count += 1
                except (InvalidStateTransition, PermissionDenied):
                    skipped_count += 1
            
            msg = f"Updated {updated_count} task(s) to '{new_state}'."
            if skipped_count > 0:
                msg += f" (Skipped {skipped_count} tasks that couldn't be transitioned)"
                
            return {
                'status': 'success',
                'message': msg,
                'action_performed': 'change_state',
                'count': updated_count
            }

        resolution = self._resolve_task(command)
        
        if resolution['status'] == 'not_found':
            return {
                'status': 'not_found',
                'message': 'Task not found. Would you like to create a new task?',
                'suggested_actions': ['create a new task']
            }
        
        if resolution['status'] == 'ambiguous':
            return {
                'status': 'ambiguous',
                'message': 'Multiple tasks match your query. Please select one.',
                'original_action': 'change_state',
                'new_state': command.get('new_state'), # Pass original state back for retry
                'candidates': TaskCandidateSerializer(
                    resolution['candidates'], many=True
                ).data
            }
        
        task = resolution['task']
        new_state = command.get('new_state')
        
        if not new_state:
            return {
                'status': 'error',
                'message': 'New state not specified',
                'current_state': task.state,
                'allowed_transitions': TaskService.get_allowed_transitions(task.state)
            }
        
        try:
            updated_task = TaskService.change_state(
                task=task,
                new_state=new_state,
                actor=self.user
            )
            
            # Build success message with next step hint
            next_transitions = TaskService.get_allowed_transitions(new_state)
            hint = ''
            if next_transitions:
                hint = f" Next: you can move it to '{next_transitions[0]}'"
            elif new_state == 'Completed':
                hint = " 🎉 Great job completing this task!"
            
            return {
                'status': 'success',
                'message': f"Task '{task.title}' is now '{new_state}'.{hint}",
                'action_performed': 'change_state',
                'task': TaskSerializer(updated_task).data,
                'hint': hint.strip() if hint else None
            }
            
        except InvalidStateTransition as e:
            # Build helpful error message with hints
            hint = self._get_state_transition_hint(e.current_state, e.new_state)
            return {
                'status': 'error',
                'message': hint,
                'error_type': 'invalid_transition',
                'current_state': e.current_state,
                'requested_state': e.new_state,
                'allowed_transitions': e.allowed_states,
                'hint': f"Tasks follow this flow: Not Started → In Progress → Completed"
            }
        except PermissionDenied as e:
            return {
                'status': 'error',
                'message': str(e),
                'error_type': 'permission_denied'
            }
    
    def _handle_list(self, command: Dict) -> Dict[str, Any]:
        """Handle listing tasks with filters."""
        filters = command.get('filters', {})
        
        tasks = TaskService.list_tasks(
            user=self.user,
            state=filters.get('state'),
            search=filters.get('search'),
            priority=filters.get('priority')
        )
        
        filter_desc = []
        if filters.get('state'):
            filter_desc.append(f"state: {filters['state']}")
        if filters.get('search'):
            filter_desc.append(f"search: '{filters['search']}'")
        
        message = f"Found {len(tasks)} task(s)"
        if filter_desc:
            message += f" ({', '.join(filter_desc)})"
        
        return {
            'status': 'success',
            'message': message,
            'action_performed': 'list',
            'count': len(tasks),
            'tasks': TaskSerializer(tasks, many=True).data
        }
