"""
Task Service - Centralized business logic for task operations.

This module contains ALL business rules for tasks, including:
- State transition validation
- Permission checks
- Task CRUD operations

No other module should contain state transition logic.
"""

from typing import Optional, List, Dict, Any
from django.db.models import Q
from django.contrib.auth import get_user_model
from fuzzywuzzy import fuzz

from .models import Task
from .exceptions import (
    InvalidStateTransition,
    TaskNotFound,
    PermissionDenied,
    AmbiguousTaskMatch,
)

User = get_user_model()


# Allowed state transitions - THE single source of truth
ALLOWED_TRANSITIONS: Dict[str, List[str]] = {
    Task.State.NOT_STARTED: [Task.State.IN_PROGRESS],
    Task.State.IN_PROGRESS: [Task.State.COMPLETED],
    Task.State.COMPLETED: [],  # Terminal state - no transitions allowed
}


class TaskService:
    """
    Centralized service for all task operations.
    
    All state changes MUST go through this service.
    """
    
    @staticmethod
    def get_allowed_transitions(current_state: str) -> List[str]:
        """Get list of allowed next states from current state."""
        return ALLOWED_TRANSITIONS.get(current_state, [])
    
    @staticmethod
    def is_valid_transition(current_state: str, new_state: str) -> bool:
        """Check if a state transition is valid."""
        return new_state in ALLOWED_TRANSITIONS.get(current_state, [])
    
    @staticmethod
    def change_state(task: Task, new_state: str, actor: User) -> Task:
        """
        Change task state with validation.
        
        Args:
            task: Task to update
            new_state: Target state
            actor: User performing the action
            
        Returns:
            Updated task
            
        Raises:
            InvalidStateTransition: If transition is not allowed
            PermissionDenied: If actor doesn't have permission
        """
        # Check permission - only owner or admin can change state
        if task.owner_id != actor.id and not actor.is_admin:
            raise PermissionDenied("Only the task owner or admin can change task state")
        
        # No-op if already in target state
        if new_state == task.state:
            return task
        
        # Validate transition
        allowed = ALLOWED_TRANSITIONS.get(task.state, [])
        if new_state not in allowed:
            raise InvalidStateTransition(task.state, new_state, allowed)
        
        # Perform the transition
        task.state = new_state
        task.save(update_fields=['state', 'updated_at'])
        
        return task
    
    @staticmethod
    def create_task(
        owner: User,
        title: str,
        description: str = '',
        priority: int = 3,
        due_date=None
    ) -> Task:
        """
        Create a new task.
        
        New tasks always start in 'Not Started' state.
        """
        # Validate priority (1-3)
        if priority < 1 or priority > 3:
            priority = 2  # Default to Medium
        
        task = Task.objects.create(
            owner=owner,
            title=title,
            description=description,
            state=Task.State.NOT_STARTED,  # Always start at Not Started
            priority=priority,
            due_date=due_date
        )
        return task
    
    @staticmethod
    def update_task(
        task: Task,
        actor: User,
        title: Optional[str] = None,
        description: Optional[str] = None,
        priority: Optional[int] = None,
        due_date: Optional[Any] = None
    ) -> Task:
        """
        Update task fields (not state).
        
        State changes must go through change_state().
        """
        # Check permission
        if task.owner_id != actor.id and not actor.is_admin:
            raise PermissionDenied("Only the task owner or admin can update this task")
        
        if title is not None:
            task.title = title
        if description is not None:
            task.description = description
        if priority is not None:
            task.priority = priority
        if due_date is not None:
            task.due_date = due_date
        
        task.save()
        return task
    
    @staticmethod
    def delete_task(task: Task, actor: User) -> None:
        """Delete a task."""
        # Check permission
        if task.owner_id != actor.id and not actor.is_admin:
            raise PermissionDenied("Only the task owner or admin can delete this task")
        
        task.delete()
    
    @staticmethod
    def get_task_by_id(task_id: int, user: User) -> Task:
        """
        Get a task by ID with ownership check.
        
        Admins can view any task.
        """
        try:
            task = Task.objects.get(pk=task_id)
            
            # Check permission - owner or admin
            if task.owner_id != user.id and not user.is_admin:
                raise PermissionDenied("You don't have permission to view this task")
            
            return task
        except Task.DoesNotExist:
            raise TaskNotFound(task_id)
    
    @staticmethod
    def list_tasks(
        user: User,
        state: Optional[str] = None,
        search: Optional[str] = None,
        priority: Optional[int] = None,
        include_all: bool = False
    ) -> List[Task]:
        """
        List tasks for a user with optional filters.
        
        Args:
            user: User requesting the list
            state: Filter by state
            search: Search in title/description
            priority: Filter by priority
            include_all: If True and user is admin, show all tasks
        """
        # Base queryset
        if include_all and user.is_admin:
            queryset = Task.objects.all()
        else:
            queryset = Task.objects.filter(owner=user)
        
        # Apply filters
        if state:
            queryset = queryset.filter(state=state)
        
        if search:
            queryset = queryset.filter(
                Q(title__icontains=search) | Q(description__icontains=search)
            )
        
        if priority:
            queryset = queryset.filter(priority=priority)
        
        return list(queryset)
    
    @staticmethod
    def search_tasks_by_title(
        user: User,
        query: str,
        threshold: int = 60
    ) -> Dict[str, Any]:
        """
        Search for tasks by title with fuzzy matching.
        
        Returns:
            dict with 'status' ('exact', 'ambiguous', 'not_found')
            and matching tasks
        """
        # Get user's tasks
        tasks = Task.objects.filter(owner=user)
        
        # Try exact match first
        exact_matches = tasks.filter(title__iexact=query)
        if exact_matches.count() == 1:
            return {
                'status': 'exact',
                'task': exact_matches.first()
            }
        
        # Try substring match
        substring_matches = list(tasks.filter(title__icontains=query))
        if len(substring_matches) == 1:
            return {
                'status': 'exact',
                'task': substring_matches[0]
            }
        elif len(substring_matches) > 1:
            return {
                'status': 'ambiguous',
                'candidates': substring_matches
            }
        
        # Fuzzy search
        matches = []
        for task in tasks:
            ratio = fuzz.partial_ratio(query.lower(), task.title.lower())
            if ratio >= threshold:
                matches.append({
                    'task': task,
                    'score': ratio
                })
        
        # Sort by score
        matches.sort(key=lambda x: x['score'], reverse=True)
        
        if len(matches) == 0:
            return {
                'status': 'not_found',
                'candidates': []
            }
        elif len(matches) == 1:
            return {
                'status': 'exact',
                'task': matches[0]['task']
            }
        else:
            # Check if top match is significantly better
            if matches[0]['score'] - matches[1]['score'] > 20:
                return {
                    'status': 'exact',
                    'task': matches[0]['task']
                }
            return {
                'status': 'ambiguous',
                'candidates': [m['task'] for m in matches[:5]]  # Top 5
            }
    
    @staticmethod
    def resolve_task(
        user: User,
        task_id: Optional[int] = None,
        title_query: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Resolve a task from either ID or title query.
        
        Returns dict with status and task/candidates.
        """
        if task_id is not None:
            try:
                task = TaskService.get_task_by_id(task_id, user)
                return {'status': 'exact', 'task': task}
            except TaskNotFound:
                return {'status': 'not_found', 'candidates': []}
        
        if title_query:
            return TaskService.search_tasks_by_title(user, title_query)
        
        return {'status': 'not_found', 'candidates': []}
