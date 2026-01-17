"""
Custom exceptions for task operations.
"""


class TaskException(Exception):
    """Base exception for task operations."""
    pass


class InvalidStateTransition(TaskException):
    """Raised when an invalid state transition is attempted."""
    
    def __init__(self, current_state: str, new_state: str, allowed_states: list = None):
        self.current_state = current_state
        self.new_state = new_state
        self.allowed_states = allowed_states or []
        message = f"Invalid state transition: '{current_state}' → '{new_state}'"
        if allowed_states:
            message += f". Allowed transitions from '{current_state}': {allowed_states}"
        super().__init__(message)


class TaskNotFound(TaskException):
    """Raised when a task is not found."""
    
    def __init__(self, identifier):
        self.identifier = identifier
        super().__init__(f"Task not found: {identifier}")


class PermissionDenied(TaskException):
    """Raised when user doesn't have permission for the operation."""
    
    def __init__(self, message: str = "You don't have permission to perform this action"):
        super().__init__(message)


class AmbiguousTaskMatch(TaskException):
    """Raised when multiple tasks match a search query."""
    
    def __init__(self, query: str, candidates: list):
        self.query = query
        self.candidates = candidates
        super().__init__(f"Multiple tasks match '{query}': found {len(candidates)} matches")
