from rest_framework import serializers


class AICommandSerializer(serializers.Serializer):
    """Serializer for AI command input."""
    
    text = serializers.CharField(
        required=False,
        allow_blank=True,
        help_text="Natural language command to parse"
    )
    structured = serializers.JSONField(
        required=False,
        help_text="Pre-parsed structured command (bypasses Gemini)"
    )
    
    def validate(self, attrs):
        if not attrs.get('text') and not attrs.get('structured'):
            raise serializers.ValidationError(
                "Either 'text' or 'structured' must be provided"
            )
        return attrs


class TaskCandidateResponseSerializer(serializers.Serializer):
    """Serializer for task candidates in disambiguation."""
    
    id = serializers.IntegerField()
    title = serializers.CharField()
    state = serializers.CharField()
    created_at = serializers.DateTimeField()


class AIResponseSerializer(serializers.Serializer):
    """Serializer for AI command response."""
    
    status = serializers.CharField()
    message = serializers.CharField(required=False)
    action_performed = serializers.CharField(required=False)
    task = serializers.DictField(required=False)
    tasks = serializers.ListField(required=False)
    candidates = TaskCandidateResponseSerializer(many=True, required=False)
    suggested_actions = serializers.ListField(
        child=serializers.CharField(),
        required=False
    )
    error_type = serializers.CharField(required=False)
    current_state = serializers.CharField(required=False)
    allowed_transitions = serializers.ListField(
        child=serializers.CharField(),
        required=False
    )
