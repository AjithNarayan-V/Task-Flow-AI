from rest_framework import status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework.throttling import UserRateThrottle

from .serializers import AICommandSerializer
from .handler import AICommandHandler


class AICommandThrottle(UserRateThrottle):
    """Custom throttle for AI commands."""
    rate = '500/hour'


class AICommandView(APIView):
    """
    POST /api/ai/command/
    
    Process a natural language command using AI parsing.
    
    Request body:
    {
        "text": "Start working on the presentation task"
    }
    
    OR (for testing/direct structured input):
    {
        "structured": {
            "action": "change_state",
            "match": {"by": "title", "value": "presentation"},
            "new_state": "In Progress"
        }
    }
    
    Response:
    - Success: { "status": "success", "task": {...}, "message": "..." }
    - Ambiguous: { "status": "ambiguous", "candidates": [...] }
    - Not found: { "status": "not_found", "suggested_actions": [...] }
    - Error: { "status": "error", "message": "...", "error_type": "..." }
    """
    
    permission_classes = [IsAuthenticated]
    throttle_classes = [AICommandThrottle]
    
    def post(self, request):
        serializer = AICommandSerializer(data=request.data)
        
        if not serializer.is_valid():
            return Response(
                {
                    'status': 'error',
                    'message': 'Invalid request',
                    'errors': serializer.errors
                },
                status=status.HTTP_400_BAD_REQUEST
            )
        
        handler = AICommandHandler(request.user)
        try:
            result = handler.handle(
                text=serializer.validated_data.get('text'),
                structured=serializer.validated_data.get('structured')
            )
        except Exception as e:
            return Response(
                {
                    'status': 'error',
                    'message': str(e),
                    'error_type': 'internal_error'
                },
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
        
        # Map status to HTTP status code
        status_mapping = {
            'success': status.HTTP_200_OK,
            'error': status.HTTP_400_BAD_REQUEST,
            'not_found': status.HTTP_404_NOT_FOUND,
            'ambiguous': status.HTTP_200_OK,  # Ambiguous is not an error
            'needs_more_info': status.HTTP_200_OK,  # Prompt for more details
        }
        
        http_status = status_mapping.get(
            result.get('status'),
            status.HTTP_200_OK
        )
        
        # Permission denied should be 403
        if result.get('error_type') == 'permission_denied':
            http_status = status.HTTP_403_FORBIDDEN
        
        return Response(result, status=http_status)
