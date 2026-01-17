import { Tooltip } from '@/components/ui';
import { useAI } from '@/features/ai-assistant/context/AIContext';
import aiService, { executeAICommand } from '@/features/ai-assistant/services/ai';
import { useAuth } from '@/features/auth/context/AuthContext';
import {
  CheckIcon,
  CommandLineIcon,
  PaperAirplaneIcon,
  PlusIcon,
  SparklesIcon,
  UserCircleIcon
} from '@heroicons/react/24/outline';
import { format } from 'date-fns';
import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';

const suggestions = [
  { icon: '📝', label: 'Create a task', text: 'Create a task' },
  { icon: '📋', label: 'Show all tasks', text: 'Show all my tasks' },
  { icon: '✏️', label: 'Update a task', text: 'Update task' },
  { icon: '🗑️', label: 'Delete a task', text: 'Delete task' },
  { icon: '✅', label: 'Completed', text: 'Show completed tasks' },
  { icon: '🚀', label: 'In Progress', text: 'Show tasks in progress' },
];

export default function AIAssistantPage() {
  const { user } = useAuth();
  const {
    history,
    setHistory,
    isProcessing,
    setIsProcessing,
    pendingAction,
    setPendingAction,
    clearPendingAction
  } = useAI();
  const [command, setCommand] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const chatEndRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [history, pendingAction]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!command.trim() || isProcessing) return;

    const userMessage = {
      id: Date.now(),
      type: 'user',
      content: command,
      timestamp: new Date(),
    };

    setHistory((prev) => [...prev, userMessage]);
    setCommand('');
    setIsProcessing(true);
    clearPendingAction(); // Clear any existing pending action

    try {
      const response = await executeAICommand(userMessage.content);
      handleAIResponse(response);
    } catch (error) {
      const errorMessage = {
        id: Date.now() + 1,
        type: 'assistant',
        content: error.response?.data?.message || 'Sorry, I encountered an error executing that command.',
        success: false,
        timestamp: new Date(),
      };
      setHistory((prev) => [...prev, errorMessage]);
    } finally {
      setIsProcessing(false);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  };

  const handleAIResponse = (response) => {
    // Handle different response statuses
    if (response.status === 'needs_more_info') {
      // Store pending action for the form
      setPendingAction({
        action: response.action,
        partialData: response.partial_data || {},
        missingFields: response.missing_fields || [],
        optionalFields: response.optional_fields || [],
        match: response.match, // Crucial: Store the task ID from backend
      });

      const assistantMessage = {
        id: Date.now() + 1,
        type: 'assistant',
        content: response.message,
        responseType: 'needs_more_info',
        timestamp: new Date(),
      };
      setHistory((prev) => [...prev, assistantMessage]);
    } else if (response.status === 'success') {
      const assistantMessage = {
        id: Date.now() + 1,
        type: 'assistant',
        content: response.message,
        responseType: response.action_performed,
        // Include tasks array for list action, or single task for other actions
        tasks: response.tasks || (response.task ? [response.task] : null),
        task: response.task,
        count: response.count,
        timestamp: new Date(),
      };
      setHistory((prev) => [...prev, assistantMessage]);

      if (response.action_performed === 'create') {
        toast.success(`Task created: ${response.task?.title}`);
      } else if (response.action_performed === 'change_state') {
        toast.success(response.message);
      } else if (response.action_performed === 'delete') {
        toast.success(response.message);
      }
    } else if (response.status === 'ambiguous') {
      const assistantMessage = {
        id: Date.now() + 1,
        type: 'assistant',
        content: response.message,
        responseType: 'ambiguous',
        candidates: response.candidates,
        original_action: response.original_action,
        new_state: response.new_state, // Store explicitly
        fields: response.fields,       // Store explicitly
        timestamp: new Date(),
      };
      setHistory((prev) => [...prev, assistantMessage]);
    } else if (response.status === 'not_found') {
      const assistantMessage = {
        id: Date.now() + 1,
        type: 'assistant',
        content: response.message,
        responseType: 'not_found',
        suggestedActions: response.suggested_actions,
        timestamp: new Date(),
      };
      setHistory((prev) => [...prev, assistantMessage]);
    } else if (response.status === 'error') {
      // Error with optional hint
      const assistantMessage = {
        id: Date.now() + 1,
        type: 'assistant',
        content: response.message || 'Something went wrong',
        responseType: 'error',
        errorType: response.error_type,
        hint: response.hint,
        currentState: response.current_state,
        allowedTransitions: response.allowed_transitions,
        timestamp: new Date(),
      };
      setHistory((prev) => [...prev, assistantMessage]);
    } else {
      // Unknown status
      const assistantMessage = {
        id: Date.now() + 1,
        type: 'assistant',
        content: response.message || 'Something went wrong',
        responseType: 'error',
        timestamp: new Date(),
      };
      setHistory((prev) => [...prev, assistantMessage]);
    }
  };

  const handleFormSubmit = async (formData) => {
    if (!pendingAction) return;

    setIsProcessing(true);

    // Merge partial data with form data
    const fields = {
      ...pendingAction.partialData,
      ...formData,
    };

    try {
      // Use sendStructuredCommand to include match info if present
      const structured = {
        action: pendingAction.action,
        fields: fields,
        match: pendingAction.match
      };
      const response = await aiService.sendStructuredCommand(structured);
      clearPendingAction();
      handleAIResponse(response);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to complete action');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleFormCancel = () => {
    clearPendingAction();
    const cancelMessage = {
      id: Date.now(),
      type: 'assistant',
      content: 'No problem! Let me know if you need anything else.',
      timestamp: new Date(),
    };
    setHistory((prev) => [...prev, cancelMessage]);
  };

  // Quick action handler for interactive task cards
  const handleQuickAction = async (commandText, structured = null) => {
    if (isProcessing) return;

    // Optimistic UI update or just loading state
    setIsProcessing(true);
    clearPendingAction();

    // If text command
    if (commandText) {
      const userMessage = {
        id: Date.now(),
        type: 'user',
        content: commandText,
        timestamp: new Date(),
      };
      setHistory((prev) => [...prev, userMessage]);

      try {
        const response = await executeAICommand(commandText);
        handleAIResponse(response);
      } catch (error) {
        handleErrorResponse(error);
      } finally {
        setIsProcessing(false);
      }
    }
    // If structured command (for conflict resolution etc)
    else if (structured) {
      try {
        const response = await aiService.sendStructuredCommand(structured);
        handleAIResponse(response);
      } catch (error) {
        handleErrorResponse(error);
      } finally {
        setIsProcessing(false);
      }
    }
  };

  const handleErrorResponse = (error) => {
    const errorMessage = {
      id: Date.now() + 1,
      type: 'assistant',
      content: error.response?.data?.message || 'Sorry, I encountered an error.',
      success: false,
      timestamp: new Date(),
    };
    setHistory((prev) => [...prev, errorMessage]);
  };

  const hasHistory = history.length > 0;

  // Handle update initialization (direct form open)
  const handleInitUpdate = (task) => {
    // Populate form with task data directly
    const partialData = {
      title: task.title,
      description: task.description,
      due_date: task.due_date ? task.due_date.split('T')[0] : '', // Format date for input
    };

    setPendingAction({
      action: 'update',
      partialData: partialData,
      match: { by: 'id', value: task.id }, // Crucial: identify task by ID
      missingFields: [], // No missing fields to require from AI for now, just user edits
      optionalFields: [
        { field: 'description', label: 'Description', type: 'textarea' },
        { field: 'due_date', label: 'Due Date', type: 'date' }
      ]
    });

    // Focus or scroll to form? For now just setting it makes it appear.
  };

  return (
    <div className="min-h-[calc(100vh-6rem)] relative flex flex-col items-center">

      {/* Messages Area */}
      <div className={`flex-1 w-full max-w-5xl px-4 transition-all duration-500 ease-in-out ${hasHistory ? 'opacity-100 mb-48' : 'opacity-0 h-0 hidden'}`}>
        <div className="space-y-6 pt-8 pb-4">
          {history.map((message) => (
            <ChatMessage
              key={message.id}
              message={message}
              onQuickAction={handleQuickAction}
              onInitUpdate={handleInitUpdate}
            />
          ))}

          {/* Pending Action Form */}
          {pendingAction && !isProcessing && (
            <TaskCreationForm
              pendingAction={pendingAction}
              onSubmit={handleFormSubmit}
              onCancel={handleFormCancel}
            />
          )}

          {isProcessing && (
            <div className="flex items-start gap-4 animate-pulse">
              <div className="h-8 w-8 rounded-full bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center flex-shrink-0">
                <SparklesIcon className="h-5 w-5 text-white" />
              </div>
              <div className="space-y-2">
                <div className="h-4 w-24 bg-slate-200 rounded"></div>
                <div className="h-4 w-48 bg-slate-200 rounded"></div>
              </div>
            </div>
          )}
          <div ref={chatEndRef} />
        </div>
      </div>

      {/* Hero Section - Only when no history */}
      {!hasHistory && (
        <div className="flex-1 flex flex-col items-center justify-center w-full max-w-4xl px-4 animate-fade-in">
          <div className="mb-8 text-left w-full">
            <h1 className="text-4xl md:text-5xl font-medium tracking-tight text-slate-300">
              <span className="font-bold bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 bg-clip-text text-transparent">
                TaskFlow Assistant
              </span>
            </h1>
            <h2 className="text-4xl md:text-5xl font-medium text-slate-300 mt-2">
              How can I help you organize today?
            </h2>
          </div>
        </div>
      )}

      {/* Input Area */}
      <div className={`w-full max-w-5xl px-4 transition-all duration-500 ${hasHistory ? 'fixed bottom-6' : 'mb-32'}`}>
        <form onSubmit={handleSubmit} className="relative group">
          <div
            className={`
              relative bg-white rounded-[2rem] shadow-sm transition-all duration-300
              ${isFocused ? 'shadow-xl ring-2 ring-indigo-100' : 'hover:shadow-md border border-slate-200'}
            `}
          >
            <input
              ref={inputRef}
              type="text"
              value={command}
              onChange={(e) => setCommand(e.target.value)}
              onFocus={() => setIsFocused(true)}
              onBlur={() => setIsFocused(false)}
              placeholder="Ask TaskFlow AI..."
              className="w-full h-16 pl-6 pr-14 bg-transparent border-none rounded-[2rem] text-lg text-slate-800 placeholder-slate-400 focus:ring-0"
              disabled={isProcessing}
            />
            <div className="absolute right-3 top-1/2 -translate-y-1/2">
              {command.trim() ? (
                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={isProcessing}
                  className="p-2 rounded-full bg-slate-900 text-white hover:bg-slate-700 transition-colors"
                >
                  <PaperAirplaneIcon className="h-5 w-5" />
                </button>
              ) : (
                <div className="p-2 rounded-full bg-slate-100 text-slate-400">
                  <CommandLineIcon className="h-5 w-5" />
                </div>
              )}
            </div>
          </div>
        </form>

        {/* Suggestion Chips */}
        <div className="flex flex-nowrap overflow-x-auto items-center gap-3 mt-4 pb-2 scrollbar-none mask-fade-right">
          {suggestions.map((s) => (
            <button
              key={s.label}
              onClick={() => {
                setCommand(s.text);
                inputRef.current?.focus();
              }}
              className="flex items-center gap-2 px-4 py-2.5 rounded-full bg-white border border-slate-200 hover:bg-indigo-50 hover:border-indigo-200 hover:text-indigo-600 transition-all text-sm font-medium text-slate-600 shadow-sm whitespace-nowrap flex-shrink-0"
            >
              <span>{s.icon}</span>
              {s.label}
            </button>
          ))}
        </div>
      </div>

    </div>
  );
}

/**
 * Task Creation Form - Minimal form for incomplete commands
 */
function TaskCreationForm({ pendingAction, onSubmit, onCancel }) {
  const [formData, setFormData] = useState({
    title: pendingAction.partialData?.title || '',
    description: pendingAction.partialData?.description || '',
    due_date: pendingAction.partialData?.due_date || '',
    priority: pendingAction.partialData?.priority || 2, // Default to Medium (2)
  });

  const isCreate = pendingAction.action === 'create';

  const handleChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.title?.trim()) {
      toast.error('Please enter a task title');
      return;
    }
    onSubmit(formData);
  };

  // Helper to check if a field is requested by backend
  const showField = (fieldName) => {
    // Always show title
    if (fieldName === 'title') return true;

    const missing = pendingAction.missingFields?.find(f => f.field === fieldName);
    const optional = pendingAction.optionalFields?.find(f => f.field === fieldName);
    return missing || optional;
  };

  return (
    <div className="flex gap-4">
      <div className="h-8 w-8 rounded-full bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center text-white shadow-lg shadow-indigo-500/30 flex-shrink-0">
        {isCreate ? <PlusIcon className="h-5 w-5" /> : <SparklesIcon className="h-5 w-5" />}
      </div>

      <div className="flex-1 max-w-sm">
        <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-2xl shadow-lg overflow-hidden">
          <div className="bg-gradient-to-r from-indigo-500 to-purple-500 px-4 py-2">
            <h3 className="text-white font-medium text-sm flex items-center gap-2">
              <SparklesIcon className="h-4 w-4" />
              {isCreate ? 'New Task' : 'Update Task'}
            </h3>
          </div>

          <div className="p-3 space-y-3">
            {/* Title Field - Always present */}
            <div>
              <input
                type="text"
                value={formData.title}
                onChange={(e) => handleChange('title', e.target.value)}
                placeholder="What needs to be done? *"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-sm"
                autoFocus
              />
            </div>

            {/* Description Field */}
            {showField('description') && (
              <div>
                <textarea
                  value={formData.description || ''}
                  onChange={(e) => handleChange('description', e.target.value)}
                  placeholder="Add details..."
                  rows={2}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-sm resize-none"
                />
              </div>
            )}

            {/* Priority Field (New) */}
            <div>
              <select
                value={formData.priority}
                onChange={(e) => handleChange('priority', parseInt(e.target.value))}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-sm bg-white text-slate-600"
              >
                <option value={1}>High Priority</option>
                <option value={2}>Medium Priority</option>
                <option value={3}>Low Priority</option>
              </select>
            </div>

            {/* Due Date */}
            {showField('due_date') && (
              <div>
                <input
                  type="date"
                  value={formData.due_date}
                  onChange={(e) => handleChange('due_date', e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-sm text-slate-600"
                />
                {!pendingAction.missingFields?.find(f => f.field === 'due_date') && (
                  <p className="text-xs text-slate-400 mt-1">Due date (optional)</p>
                )}
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="px-3 py-2 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
            <button
              type="button"
              onClick={onCancel}
              className="px-3 py-1.5 text-slate-500 hover:text-slate-700 text-sm font-medium rounded-lg hover:bg-slate-100 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-3 py-1.5 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 transition-colors flex items-center gap-1"
            >
              <CheckIcon className="h-3.5 w-3.5" />
              {isCreate ? 'Create' : 'Update'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/**
 * Chat Message Component
 */
function ChatMessage({ message, onQuickAction, onInitUpdate }) {
  const isUser = message.type === 'user';

  return (
    <div className={`flex gap-4 ${isUser ? 'flex-row-reverse' : ''}`}>
      {/* Avatar */}
      <div className="flex-shrink-0 mt-1">
        {isUser ? (
          <div className="h-8 w-8 rounded-full bg-slate-200 flex items-center justify-center text-slate-600">
            <UserCircleIcon className="h-5 w-5" />
          </div>
        ) : (
          <div className="h-8 w-8 rounded-full bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center text-white shadow-lg shadow-indigo-500/30">
            <SparklesIcon className="h-5 w-5" />
          </div>
        )}
      </div>

      {/* Message Content */}
      <div className={`flex-1 max-w-[85%] ${isUser ? 'text-right' : ''}`}>
        <div className={`prose prose-slate max-w-none ${isUser ? 'bg-slate-100 rounded-2xl rounded-tr-sm px-5 py-3 inline-block text-left' : ''}`}>
          {isUser ? (
            <p className="m-0 text-slate-800">{message.content}</p>
          ) : (
            <div>
              {/* Error messages with special styling */}
              {message.responseType === 'error' ? (
                <div className="not-prose">
                  <p className="m-0 text-slate-800 leading-relaxed">{message.content}</p>

                  {/* Hint Box for state transitions */}
                  {message.hint && (
                    <div className="mt-3 p-3 bg-amber-50 border border-amber-200 rounded-lg">
                      <p className="text-sm text-amber-800 flex items-start gap-2">
                        <span className="text-amber-500">💡</span>
                        {message.hint}
                      </p>
                    </div>
                  )}

                  {/* Show allowed transitions */}
                  {message.allowedTransitions && message.allowedTransitions.length > 0 && (
                    <div className="mt-2 flex items-center gap-2 text-sm text-slate-600">
                      <span>Available actions:</span>
                      {message.allowedTransitions.map((state, idx) => (
                        <span key={idx} className="px-2 py-0.5 bg-indigo-100 text-indigo-700 rounded-full text-xs font-medium">
                          → {state}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <>
                  <p className="m-0 text-slate-800 leading-relaxed text-lg">{message.content}</p>

                  {/* Task List Display */}
                  {message.tasks && message.tasks.length > 0 && (
                    <div className="mt-4 not-prose">
                      <TaskList tasks={message.tasks} onQuickAction={onQuickAction} onInitUpdate={onInitUpdate} />
                    </div>
                  )}

                  {/* Single Task Display (for create/update) */}
                  {message.task && !message.tasks && (
                    <div className="mt-4 not-prose">
                      <TaskCard task={message.task} highlighted onQuickAction={onQuickAction} onInitUpdate={onInitUpdate} />
                    </div>
                  )}

                  {/* Ambiguous Candidates */}
                  {message.candidates && message.candidates.length > 0 && (
                    <div className="mt-4 not-prose">
                      <p className="text-sm text-slate-500 mb-2">Did you mean one of these?</p>
                      <div className="space-y-2">
                        {message.candidates.map(task => (
                          <div
                            key={task.id}
                            onClick={() => {
                              // If we have an original action, use it to resolve
                              if (message.original_action) {
                                const structuredCommand = {
                                  action: message.original_action,
                                  match: { by: 'id', value: task.id }
                                };

                                // Add preserved parameters based on action
                                if (message.original_action === 'change_state' && message.new_state) {
                                  structuredCommand.new_state = message.new_state;
                                } else if (message.original_action === 'update' && message.fields) {
                                  structuredCommand.fields = message.fields;
                                }

                                onQuickAction(null, structuredCommand);
                              } else {
                                // Fallback to viewing the task
                                onQuickAction(`view task ${task.id}`);
                              }
                            }}
                            className="cursor-pointer"
                          >
                            <TaskCard task={task} compact />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Suggested Actions */}
                  {message.suggestedActions && message.suggestedActions.length > 0 && (
                    <div className="mt-4 not-prose flex flex-wrap gap-2">
                      {message.suggestedActions.map((action, idx) => (
                        <span key={idx} className="px-3 py-1 bg-indigo-50 text-indigo-600 rounded-full text-sm">
                          💡 {action}
                        </span>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Task List Component
 */
function TaskList({ tasks, onQuickAction, onInitUpdate }) {
  if (tasks.length === 0) {
    return (
      <div className="text-center py-4 text-slate-500">
        No tasks found
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
      {tasks.map(task => (
        <TaskCard key={task.id} task={task} onQuickAction={onQuickAction} onInitUpdate={onInitUpdate} />
      ))}
    </div>
  );
}

// Add Tooptip to imports at top if not present, but here just replacing TaskCard content
/**
 * Task Card Component - Minimal Modern Design
 */
function TaskCard({ task, highlighted = false, compact = false, onQuickAction, onInitUpdate }) {
  const stateConfig = {
    'Completed': { dot: 'bg-emerald-500', text: 'text-emerald-600', bg: 'bg-emerald-50' },
    'In Progress': { dot: 'bg-amber-500', text: 'text-amber-600', bg: 'bg-amber-50' },
    'Not Started': { dot: 'bg-slate-400', text: 'text-slate-500', bg: 'bg-slate-50' },
  };

  const priorityConfig = {
    1: { label: 'High', dot: 'bg-red-500', text: 'text-red-700', bg: 'bg-red-50' },
    2: { label: 'Medium', dot: 'bg-yellow-500', text: 'text-yellow-700', bg: 'bg-yellow-50' },
    3: { label: 'Low', dot: 'bg-green-500', text: 'text-green-700', bg: 'bg-green-50' },
  };

  // Get next possible action based on state
  const getNextAction = () => {
    switch (task.state) {
      case 'Not Started':
        return { label: 'Start', command: `start task "${task.title}"` };
      case 'In Progress':
        return { label: 'Done', command: `complete task "${task.title}"` };
      default:
        return null;
    }
  };

  const state = stateConfig[task.state] || stateConfig['Not Started'];
  const priority = priorityConfig[task.priority] || priorityConfig[3];
  const nextAction = getNextAction();
  const isCompleted = task.state === 'Completed';

  const handleAction = (command) => (e) => {
    e.stopPropagation();
    if (onQuickAction) onQuickAction(command);
  };

  // Compact View (for list items or ambiguity resolution)
  if (compact) {
    return (
      <div className="group flex items-center gap-3 px-3 py-2.5 bg-white/80 backdrop-blur-sm rounded-lg border border-slate-200 hover:border-indigo-300 hover:shadow-md transition-all">
        <div className={`w-2 h-2 rounded-full ${state.dot}`} />
        <div className="flex-1 min-w-0">
          <p className={`text-sm font-medium truncate ${isCompleted ? 'text-slate-400 line-through' : 'text-slate-700'}`}>
            {task.title}
          </p>
          <p className="text-xs text-slate-400 flex items-center gap-2">
            <span>{task.state}</span>
            <span>•</span>
            <span>{format(new Date(task.created_at || new Date()), 'MMM d')}</span>
          </p>
        </div>
        <div className={`px-2 py-0.5 rounded text-[10px] font-medium ${priority.bg} ${priority.text}`}>
          {priority.label}
        </div>
      </div>
    );
  }

  // Card View
  return (
    <div className={`group relative p-4 bg-white rounded-xl border transition-all duration-200 ${highlighted ? 'border-indigo-200 shadow-lg shadow-indigo-100/50 ring-1 ring-indigo-50' : 'border-slate-200 hover:border-indigo-200 shadow-sm hover:shadow-md'}`}>

      {/* Header */}
      <div className="flex items-start justify-between gap-3 mb-2">
        <h4 className={`font-medium leading-snug ${isCompleted ? 'text-slate-400 line-through' : 'text-slate-800'}`}>
          {task.title}
        </h4>
        <div className={`px-2 py-1 rounded-full text-xs font-medium flex items-center gap-1.5 ${state.bg} ${state.text}`}>
          <span className={`w-1.5 h-1.5 rounded-full ${state.dot}`} />
          {task.state}
        </div>
      </div>

      {/* Description */}
      {task.description && (
        <p className="text-sm text-slate-500 line-clamp-2 mb-4 h-10">{task.description}</p>
      )}
      {!task.description && <div className="h-10 mb-4" />} {/* Spacer for alignment */}

      {/* Footer */}
      <div className="flex items-center justify-between pt-3 border-t border-slate-50">
        <div className="flex items-center gap-3 text-xs text-slate-500 font-medium">
          {task.due_date && (
            <span title="Due Date" className="flex items-center gap-1 hover:text-slate-700">
              📅 {format(new Date(task.due_date), 'MMM d')}
            </span>
          )}
          <span title="Priority" className={`flex items-center gap-1 px-1.5 py-0.5 rounded ${priority.bg} ${priority.text}`}>
            {priority.label}
          </span>
        </div>

        {/* Action buttons with Tooltips */}
        <div className="flex items-center gap-1 pl-2">
          {nextAction && (
            <Tooltip content={nextAction.label === 'Start' ? 'Start working' : 'Mark as done'}>
              <button
                onClick={handleAction(nextAction.command)}
                className="px-2.5 py-1 text-xs font-medium text-indigo-600 bg-indigo-50 rounded-md hover:bg-indigo-100 transition-colors"
              >
                {nextAction.label}
              </button>
            </Tooltip>
          )}

          <Tooltip content="Update details">
            <button
              onClick={(e) => {
                e.stopPropagation();
                if (onInitUpdate) {
                  onInitUpdate(task);
                } else {
                  // Fallback to old flow
                  if (onQuickAction) onQuickAction(`update task "${task.title}"`);
                }
              }}
              className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-md transition-colors"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
              </svg>
            </button>
          </Tooltip>

          <Tooltip content="Delete task">
            <button
              onClick={handleAction(`delete task "${task.title}"`)}
              className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-md transition-colors"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </button>
          </Tooltip>
        </div>
      </div>
    </div>
  );
}
