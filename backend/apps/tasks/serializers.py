from rest_framework import serializers
from .models import Task


class TaskSerializer(serializers.ModelSerializer):
    """Serializer for Task model."""
    
    owner_email = serializers.EmailField(source='owner.email', read_only=True)
    allowed_transitions = serializers.SerializerMethodField()
    
    class Meta:
        model = Task
        fields = [
            'id', 'title', 'description', 'state', 'owner', 'owner_email',
            'priority', 'due_date', 'created_at', 'updated_at', 'allowed_transitions'
        ]
        read_only_fields = ['id', 'state', 'owner', 'created_at', 'updated_at']
    
    def get_allowed_transitions(self, obj):
        """Get list of allowed state transitions for this task."""
        from .services import TaskService
        return TaskService.get_allowed_transitions(obj.state)


class TaskCreateSerializer(serializers.ModelSerializer):
    """Serializer for creating tasks."""
    
    class Meta:
        model = Task
        fields = ['title', 'description', 'priority', 'due_date']
    
    def validate_priority(self, value):
        """Validate priority is within 1-3 range."""
        if value is not None and value not in [1, 2, 3]:
            raise serializers.ValidationError("Priority must be 1 (High), 2 (Medium), or 3 (Low)")
        return value
    
    def create(self, validated_data):
        from .services import TaskService
        user = self.context['request'].user
        return TaskService.create_task(
            owner=user,
            title=validated_data['title'],
            description=validated_data.get('description', ''),
            priority=validated_data.get('priority', 2),
            due_date=validated_data.get('due_date')
        )


class TaskUpdateSerializer(serializers.ModelSerializer):
    """Serializer for updating tasks including state with validation."""
    
    state = serializers.ChoiceField(choices=Task.State.choices, required=False)
    
    class Meta:
        model = Task
        fields = ['title', 'description', 'priority', 'due_date', 'state']
        extra_kwargs = {
            'title': {'required': False},
            'description': {'required': False},
            'priority': {'required': False},
            'due_date': {'required': False},
            'state': {'required': False},
        }
    
    def validate_priority(self, value):
        """Validate priority is within 1-3 range."""
        if value is not None and value not in [1, 2, 3]:
            raise serializers.ValidationError("Priority must be 1 (High), 2 (Medium), or 3 (Low)")
        return value


class StateChangeSerializer(serializers.Serializer):
    """Serializer for state change requests."""
    
    new_state = serializers.ChoiceField(choices=Task.State.choices)


class TaskCandidateSerializer(serializers.ModelSerializer):
    """Lightweight serializer for task candidates in disambiguation."""
    
    class Meta:
        model = Task
        fields = ['id', 'title', 'state', 'created_at']
