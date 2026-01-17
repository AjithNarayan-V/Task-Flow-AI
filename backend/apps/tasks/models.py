from django.db import models
from django.conf import settings


class Task(models.Model):
    """
    Task model representing a task in the task management system.
    
    State Machine:
    - Not Started → In Progress (only valid transition from Not Started)
    - In Progress → Completed (only valid transition from In Progress)
    - Completed → (no valid transitions, terminal state)
    """
    
    class State(models.TextChoices):
        NOT_STARTED = "Not Started", "Not Started"
        IN_PROGRESS = "In Progress", "In Progress"
        COMPLETED = "Completed", "Completed"
    
    id = models.AutoField(primary_key=True)
    title = models.CharField(max_length=255)
    description = models.TextField(blank=True, default='')
    state = models.CharField(
        max_length=20,
        choices=State.choices,
        default=State.NOT_STARTED
    )
    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='tasks'
    )
    priority = models.IntegerField(
        default=2,
        help_text="Priority: 1 (High), 2 (Medium), 3 (Low)"
    )
    due_date = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        db_table = 'tasks'
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['state']),
            models.Index(fields=['owner']),
            models.Index(fields=['priority']),
            models.Index(fields=['due_date']),
        ]
    
    def __str__(self):
        return f"{self.title} ({self.state})"
    
    def to_dict(self):
        """Convert task to dictionary for API responses."""
        return {
            'id': self.id,
            'title': self.title,
            'description': self.description,
            'state': self.state,
            'owner_id': self.owner_id,
            'priority': self.priority,
            'due_date': self.due_date.isoformat() if self.due_date else None,
            'created_at': self.created_at.isoformat(),
            'updated_at': self.updated_at.isoformat(),
        }
