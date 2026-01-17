from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework.filters import SearchFilter, OrderingFilter

from .models import Task
from .serializers import (
    TaskSerializer,
    TaskCreateSerializer,
    TaskUpdateSerializer,
    StateChangeSerializer,
)
from .services import TaskService
from .exceptions import InvalidStateTransition, TaskNotFound, PermissionDenied


class TaskViewSet(viewsets.ModelViewSet):
    """
    ViewSet for Task CRUD operations.
    
    Endpoints:
    - GET /api/tasks/ - List tasks
    - POST /api/tasks/ - Create task
    - GET /api/tasks/{id}/ - Get task
    - PUT/PATCH /api/tasks/{id}/ - Update task
    - DELETE /api/tasks/{id}/ - Delete task
    - POST /api/tasks/{id}/change_state/ - Change task state
    """
    
    permission_classes = [IsAuthenticated]
    filter_backends = [DjangoFilterBackend, SearchFilter, OrderingFilter]
    filterset_fields = ['state', 'priority']
    search_fields = ['title', 'description']
    ordering_fields = ['created_at', 'updated_at', 'priority', 'due_date']
    ordering = ['-created_at']
    
    def get_queryset(self):
        """Return tasks owned by the current user, or all for admin."""
        user = self.request.user
        if user.is_admin:
            return Task.objects.all()
        return Task.objects.filter(owner=user)
    
    def get_serializer_class(self):
        if self.action == 'create':
            return TaskCreateSerializer
        elif self.action in ['update', 'partial_update']:
            return TaskUpdateSerializer
        return TaskSerializer
    
    def create(self, request, *args, **kwargs):
        """Create a new task."""
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        task = serializer.save()
        
        return Response(
            TaskSerializer(task).data,
            status=status.HTTP_201_CREATED
        )
    
    def update(self, request, *args, **kwargs):
        """
        Update task including state with validation.
        
        State transitions are validated:
        - Not Started → In Progress
        - In Progress → Completed
        """
        partial = kwargs.pop('partial', False)
        task = self.get_object()
        
        try:
            serializer = self.get_serializer(task, data=request.data, partial=partial)
            serializer.is_valid(raise_exception=True)
            
            # Check if state change is requested
            new_state = serializer.validated_data.get('state')
            
            if new_state and new_state != task.state:
                # Validate and perform state transition first
                updated_task = TaskService.change_state(
                    task=task,
                    new_state=new_state,
                    actor=request.user
                )
                task = updated_task
            
            # Use TaskService for other field updates
            updated_task = TaskService.update_task(
                task=task,
                actor=request.user,
                title=serializer.validated_data.get('title'),
                description=serializer.validated_data.get('description'),
                priority=serializer.validated_data.get('priority'),
                due_date=serializer.validated_data.get('due_date'),
            )
            
            return Response(TaskSerializer(updated_task).data)
        
        except InvalidStateTransition as e:
            return Response({
                'error': 'Invalid state transition',
                'detail': str(e),
                'current_state': e.current_state,
                'requested_state': e.new_state,
                'allowed_states': e.allowed_states,
                'hint': 'Tasks can only move forward: Not Started → In Progress → Completed'
            }, status=status.HTTP_400_BAD_REQUEST)
            
        except PermissionDenied as e:
            return Response(
                {'error': str(e)},
                status=status.HTTP_403_FORBIDDEN
            )
    
    def destroy(self, request, *args, **kwargs):
        """Delete a task."""
        task = self.get_object()
        
        try:
            TaskService.delete_task(task, request.user)
            return Response(status=status.HTTP_204_NO_CONTENT)
        except PermissionDenied as e:
            return Response(
                {'error': str(e)},
                status=status.HTTP_403_FORBIDDEN
            )
    
    @action(detail=True, methods=['post'], url_path='change_state')
    def change_state(self, request, pk=None):
        """
        Change task state.
        
        POST /api/tasks/{id}/change_state/
        Body: { "new_state": "In Progress" }
        
        State transitions are validated by TaskService.
        """
        task = self.get_object()
        serializer = StateChangeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        
        new_state = serializer.validated_data['new_state']
        
        try:
            updated_task = TaskService.change_state(
                task=task,
                new_state=new_state,
                actor=request.user
            )
            
            return Response({
                'message': f"Task state changed to '{new_state}'",
                'task': TaskSerializer(updated_task).data
            })
            
        except InvalidStateTransition as e:
            return Response({
                'error': 'Invalid state transition',
                'detail': str(e),
                'current_state': e.current_state,
                'requested_state': e.new_state,
                'allowed_states': e.allowed_states,
            }, status=status.HTTP_400_BAD_REQUEST)
            
        except PermissionDenied as e:
            return Response(
                {'error': str(e)},
                status=status.HTTP_403_FORBIDDEN
            )
