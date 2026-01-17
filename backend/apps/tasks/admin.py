from django.contrib import admin
from .models import Task


@admin.register(Task)
class TaskAdmin(admin.ModelAdmin):
    list_display = ['id', 'title', 'state', 'owner', 'priority', 'due_date', 'created_at']
    list_filter = ['state', 'priority', 'created_at']
    search_fields = ['title', 'description', 'owner__email']
    ordering = ['-created_at']
    readonly_fields = ['created_at', 'updated_at']
