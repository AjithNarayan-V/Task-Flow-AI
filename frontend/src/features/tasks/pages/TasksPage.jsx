import { Button, Card, Input, Modal, PriorityBadge, StatusBadge, Tooltip } from '@/components/ui';
import { Menu, Transition } from '@headlessui/react';
import {
  ArrowsUpDownIcon,
  CheckIcon,
  EllipsisHorizontalIcon,
  FunnelIcon,
  ListBulletIcon,
  MagnifyingGlassIcon,
  PencilIcon,
  PlayIcon,
  PlusIcon,
  Squares2X2Icon,
  TrashIcon
} from '@heroicons/react/24/outline';
import { format, parseISO } from 'date-fns';
import { Fragment, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { changeTaskState, createTask, deleteTask, getTasks, updateTask } from '../services/tasks';

const stateFilters = [
  { value: '', label: 'All Tasks' },
  { value: 'Not Started', label: 'Not Started' },
  { value: 'In Progress', label: 'In Progress' },
  { value: 'Completed', label: 'Completed' },
];

const priorityOptions = [
  { value: 1, label: 'High', color: 'red' },
  { value: 2, label: 'Medium', color: 'yellow' },
  { value: 3, label: 'Low', color: 'green' },
];

export default function TasksPage() {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState('list'); // 'list' or 'grid'
  const [searchQuery, setSearchQuery] = useState('');
  const [stateFilter, setStateFilter] = useState('');
  const [sortBy, setSortBy] = useState('created_at');
  const [sortOrder, setSortOrder] = useState('desc');

  // Modal states
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState(null);

  // Form state
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    priority: 3,
    due_date: '',
  });

  useEffect(() => {
    loadTasks();
  }, []);

  const loadTasks = async () => {
    try {
      setLoading(true);
      const data = await getTasks();
      // Handle both array and paginated response formats
      const taskList = Array.isArray(data) ? data : (data.results || []);
      setTasks(taskList);
    } catch (error) {
      toast.error('Failed to load tasks');
    } finally {
      setLoading(false);
    }
  };

  const filteredTasks = tasks
    .filter(task => {
      if (searchQuery && !task.title.toLowerCase().includes(searchQuery.toLowerCase())) {
        return false;
      }
      if (stateFilter && task.state !== stateFilter) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      let comparison = 0;
      if (sortBy === 'created_at') {
        comparison = new Date(a.created_at) - new Date(b.created_at);
      } else if (sortBy === 'priority') {
        comparison = a.priority - b.priority;
      } else if (sortBy === 'title') {
        comparison = a.title.localeCompare(b.title);
      } else if (sortBy === 'due_date') {
        comparison = new Date(a.due_date || 0) - new Date(b.due_date || 0);
      }
      return sortOrder === 'desc' ? -comparison : comparison;
    });

  const handleCreateTask = async (e) => {
    e.preventDefault();
    try {
      const newTask = await createTask(formData);
      setTasks([newTask, ...tasks]);
      setIsCreateModalOpen(false);
      setFormData({ title: '', description: '', priority: 3, due_date: '' });
      toast.success('Task created successfully!');
    } catch (error) {
      toast.error('Failed to create task');
    }
  };

  const handleUpdateTask = async (e) => {
    e.preventDefault();
    try {
      const updated = await updateTask(selectedTask.id, formData);
      setTasks(tasks.map(t => t.id === selectedTask.id ? updated : t));
      setIsEditModalOpen(false);
      setSelectedTask(null);
      toast.success('Task updated successfully!');
    } catch (error) {
      toast.error('Failed to update task');
    }
  };

  const handleDeleteTask = async () => {
    try {
      await deleteTask(selectedTask.id);
      setTasks(tasks.filter(t => t.id !== selectedTask.id));
      setIsDeleteModalOpen(false);
      setSelectedTask(null);
      toast.success('Task deleted successfully!');
    } catch (error) {
      toast.error('Failed to delete task');
    }
  };

  const handleStateChange = async (task, newState) => {
    try {
      const data = await changeTaskState(task.id, newState);
      setTasks(tasks.map(t => t.id === task.id ? data.task : t));
      toast.success(`Task moved to "${newState}"`);
    } catch (error) {
      toast.error(error.response?.data?.error || 'Invalid state transition');
    }
  };

  const openEditModal = (task) => {
    setSelectedTask(task);
    setFormData({
      title: task.title,
      description: task.description || '',
      priority: task.priority,
      due_date: task.due_date || '',
    });
    setIsEditModalOpen(true);
  };

  const openDeleteModal = (task) => {
    setSelectedTask(task);
    setIsDeleteModalOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Tasks</h1>
          <p className="mt-1 text-slate-500">
            Manage and organize your tasks efficiently
          </p>
        </div>
        <Button icon={PlusIcon} onClick={() => setIsCreateModalOpen(true)}>
          New Task
        </Button>
      </div>

      {/* Filters & Controls */}
      <Card variant="elevated" size="md">
        <div className="flex flex-col lg:flex-row lg:items-center gap-4">
          {/* Search */}
          <div className="flex-1">
            <Input
              placeholder="Search tasks..."
              icon={MagnifyingGlassIcon}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          {/* State Filter */}
          <div className="flex items-center gap-2">
            <FunnelIcon className="h-5 w-5 text-slate-400" />
            <select
              value={stateFilter}
              onChange={(e) => setStateFilter(e.target.value)}
              className="rounded-xl border-slate-300 bg-white text-sm py-2.5 pl-3 pr-10 focus:ring-2 focus:ring-indigo-500"
            >
              {stateFilters.map(filter => (
                <option key={filter.value} value={filter.value}>{filter.label}</option>
              ))}
            </select>
          </div>

          {/* Sort */}
          <div className="flex items-center gap-2">
            <ArrowsUpDownIcon className="h-5 w-5 text-slate-400" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="rounded-xl border-slate-300 bg-white text-sm py-2.5 pl-3 pr-10 focus:ring-2 focus:ring-indigo-500"
            >
              <option value="created_at">Date Created</option>
              <option value="priority">Priority</option>
              <option value="due_date">Due Date</option>
            </select>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
            >
              {sortOrder === 'asc' ? '↑' : '↓'}
            </Button>
          </div>

          {/* View Toggle */}
          <div className="flex items-center bg-slate-100 rounded-xl p-1">
            <button
              onClick={() => setViewMode('list')}
              className={`p-2 rounded-lg transition-colors ${viewMode === 'list'
                ? 'bg-white shadow-sm'
                : 'text-slate-500 hover:text-slate-700'
                }`}
            >
              <ListBulletIcon className="h-5 w-5" />
            </button>
            <button
              onClick={() => setViewMode('grid')}
              className={`p-2 rounded-lg transition-colors ${viewMode === 'grid'
                ? 'bg-white shadow-sm'
                : 'text-slate-500 hover:text-slate-700'
                }`}
            >
              <Squares2X2Icon className="h-5 w-5" />
            </button>
          </div>
        </div>
      </Card>

      {/* Task Stats */}
      <div className="grid grid-cols-3 gap-4">
        {stateFilters.slice(1).map(filter => (
          <button
            key={filter.value}
            onClick={() => setStateFilter(stateFilter === filter.value ? '' : filter.value)}
            className={`p-4 rounded-xl border-2 transition-all ${stateFilter === filter.value
              ? 'border-indigo-500 bg-indigo-50'
              : 'border-slate-200 hover:border-slate-300'
              }`}
          >
            <p className="text-2xl font-bold text-slate-900">
              {tasks.filter(t => t.state === filter.value).length}
            </p>
            <p className="text-sm text-slate-500">{filter.label}</p>
          </button>
        ))}
      </div>

      {/* Tasks List/Grid */}
      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600"></div>
        </div>
      ) : filteredTasks.length === 0 ? (
        <Card variant="elevated" size="lg" className="text-center">
          <div className="py-12">
            <div className="mx-auto h-16 w-16 rounded-2xl bg-slate-100 flex items-center justify-center mb-4">
              <ListBulletIcon className="h-8 w-8 text-slate-400" />
            </div>
            <h3 className="text-lg font-semibold text-slate-900">No tasks found</h3>
            <p className="mt-2 text-slate-500">
              {searchQuery || stateFilter
                ? 'Try adjusting your search or filters'
                : 'Create your first task to get started'}
            </p>
            <Button className="mt-4" icon={PlusIcon} onClick={() => setIsCreateModalOpen(true)}>
              Create Task
            </Button>
          </div>
        </Card>
      ) : viewMode === 'list' ? (
        <Card variant="elevated" size="none">
          <div className="divide-y divide-slate-100">
            {filteredTasks.map((task) => (
              <TaskListItem
                key={task.id}
                task={task}
                onEdit={openEditModal}
                onDelete={openDeleteModal}
                onStateChange={handleStateChange}
              />
            ))}
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredTasks.map((task) => (
            <TaskGridItem
              key={task.id}
              task={task}
              onEdit={openEditModal}
              onDelete={openDeleteModal}
              onStateChange={handleStateChange}
            />
          ))}
        </div>
      )}

      {/* Create Task Modal */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title="Create New Task"
        description="Add a new task to your list"
        size="md"
      >
        <form onSubmit={handleCreateTask} className="space-y-4">
          <Input
            label="Task Title"
            placeholder="Enter task title"
            value={formData.title}
            onChange={(e) => setFormData({ ...formData, title: e.target.value })}
            required
          />
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Description
            </label>
            <textarea
              rows={3}
              placeholder="Enter task description (optional)"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="w-full p-2 rounded-xl border-slate-300 bg-white text-sm focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Priority
              </label>
              <select
                value={formData.priority}
                onChange={(e) => setFormData({ ...formData, priority: parseInt(e.target.value) })}
                className="w-full rounded-xl border-slate-300 bg-white py-2.5 text-sm focus:ring-2 focus:ring-indigo-500"
              >
                {priorityOptions.map(opt => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>
            <Input
              type="date"
              label="Due Date"
              value={formData.due_date}
              onChange={(e) => setFormData({ ...formData, due_date: e.target.value })}
            />
          </div>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setIsCreateModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Create Task</Button>
          </Modal.Footer>
        </form>
      </Modal>

      {/* Edit Task Modal */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        title="Edit Task"
        size="md"
      >
        <form onSubmit={handleUpdateTask} className="space-y-4">
          <Input
            label="Task Title"
            value={formData.title}
            onChange={(e) => setFormData({ ...formData, title: e.target.value })}
            required
          />
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Description
            </label>
            <textarea
              rows={3}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="w-full rounded-xl border-slate-300 bg-white text-sm focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Priority
              </label>
              <select
                value={formData.priority}
                onChange={(e) => setFormData({ ...formData, priority: parseInt(e.target.value) })}
                className="w-full rounded-xl border-slate-300 bg-white py-2.5 text-sm focus:ring-2 focus:ring-indigo-500"
              >
                {priorityOptions.map(opt => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>
            <Input
              type="date"
              label="Due Date"
              value={formData.due_date}
              onChange={(e) => setFormData({ ...formData, due_date: e.target.value })}
            />
          </div>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setIsEditModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Changes</Button>
          </Modal.Footer>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        title="Delete Task"
        description="Are you sure you want to delete this task? This action cannot be undone."
        size="sm"
      >
        <div className="mt-4 p-4 rounded-xl bg-red-50 border border-red-200">
          <p className="font-medium text-red-800">
            {selectedTask?.title}
          </p>
        </div>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setIsDeleteModalOpen(false)}>
            Cancel
          </Button>
          <Button variant="danger" onClick={handleDeleteTask}>
            Delete Task
          </Button>
        </Modal.Footer>
      </Modal>
    </div>
  );
}

// Task List Item Component
function TaskListItem({ task, onEdit, onDelete, onStateChange }) {
  const getNextState = () => {
    if (task.state === 'Not Started') return 'In Progress';
    if (task.state === 'In Progress') return 'Completed';
    return null;
  };

  const nextState = getNextState();

  return (
    <div className="p-4 hover:bg-slate-50 transition-colors first:rounded-t-xl last:rounded-b-xl">
      <div className="flex items-center gap-4">
        {/* Quick Action Button */}
        {nextState && (
          <Tooltip content={`Move to ${nextState}`}>
            <button
              onClick={() => onStateChange(task, nextState)}
              className={`
              h-6 w-6 rounded-full border-2 flex items-center justify-center transition-all
              ${task.state === 'In Progress'
                  ? 'border-emerald-500 hover:bg-emerald-500 text-emerald-500 hover:text-white'
                  : 'border-slate-300 hover:border-amber-500 hover:bg-amber-500 hover:text-white text-slate-400'}
            `}
            >
              {task.state === 'In Progress' && <CheckIcon className="h-3 w-3" />}
              {task.state === 'Not Started' && <PlayIcon className="h-3 w-3" />}
            </button>
          </Tooltip>
        )}
        {task.state === 'Completed' && (
          <div className="h-6 w-6 rounded-full bg-emerald-500 flex items-center justify-center">
            <CheckIcon className="h-3 w-3 text-white" />
          </div>
        )}

        {/* Task Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3">
            <p className={`font-medium ${task.state === 'Completed'
              ? 'text-slate-400 line-through'
              : 'text-slate-900'
              }`}>
              {task.title}
            </p>
          </div>
          {task.description && (
            <p className="mt-1 text-sm text-slate-500 truncate">
              {task.description}
            </p>
          )}
        </div>

        {/* Meta Info */}
        <div className="flex items-center gap-3">
          {task.due_date && (
            <span className="text-sm text-slate-500">
              {format(parseISO(task.due_date), 'MMM d, yyyy')}
            </span>
          )}
          <PriorityBadge priority={task.priority} />
          <StatusBadge status={task.state} />

          {/* Actions Menu */}
          <Menu as="div" className="relative">
            <Menu.Button className="p-2 rounded-lg hover:bg-slate-100 transition-colors">
              <EllipsisHorizontalIcon className="h-5 w-5 text-slate-400" />
            </Menu.Button>
            <Transition
              as={Fragment}
              enter="transition ease-out duration-100"
              enterFrom="transform opacity-0 scale-95"
              enterTo="transform opacity-100 scale-100"
              leave="transition ease-in duration-75"
              leaveFrom="transform opacity-100 scale-100"
              leaveTo="transform opacity-0 scale-95"
            >
              <Menu.Items className="absolute right-0 z-50 mt-2 w-48 origin-top-right rounded-xl bg-white shadow-lg ring-1 ring-slate-200 focus:outline-none overflow-hidden">
                <div className="p-1">
                  <Menu.Item>
                    {({ active }) => (
                      <button
                        onClick={() => onEdit(task)}
                        className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm ${active ? 'bg-slate-100' : ''
                          } text-slate-700`}
                      >
                        <PencilIcon className="h-4 w-4" />
                        Edit Task
                      </button>
                    )}
                  </Menu.Item>
                  {nextState && (
                    <Menu.Item>
                      {({ active }) => (
                        <button
                          onClick={() => onStateChange(task, nextState)}
                          className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm ${active ? 'bg-slate-100' : ''
                            } text-slate-700`}
                        >
                          {nextState === 'In Progress' ? (
                            <PlayIcon className="h-4 w-4" />
                          ) : (
                            <CheckIcon className="h-4 w-4" />
                          )}
                          Move to {nextState}
                        </button>
                      )}
                    </Menu.Item>
                  )}
                </div>
                <div className="border-t border-slate-200 p-1">
                  <Menu.Item>
                    {({ active }) => (
                      <button
                        onClick={() => onDelete(task)}
                        className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm ${active ? 'bg-red-50' : ''
                          } text-red-600`}
                      >
                        <TrashIcon className="h-4 w-4" />
                        Delete Task
                      </button>
                    )}
                  </Menu.Item>
                </div>
              </Menu.Items>
            </Transition>
          </Menu>
        </div>
      </div>
    </div>
  );
}

// Task Grid Item Component
function TaskGridItem({ task, onEdit, onDelete, onStateChange }) {
  const getNextState = () => {
    if (task.state === 'Not Started') return 'In Progress';
    if (task.state === 'In Progress') return 'Completed';
    return null;
  };

  const nextState = getNextState();

  return (
    <Card variant="elevated" hover className="hover:shadow-lg transition-shadow duration-300 border border-slate-100 p-5 h-full flex flex-col">
      <div className="flex items-start justify-between mb-3">
        <StatusBadge status={task.state} />
        <Menu as="div" className="relative">
          <Menu.Button className="p-1 rounded-lg hover:bg-slate-100 transition-colors">
            <EllipsisHorizontalIcon className="h-5 w-5 text-slate-400" />
          </Menu.Button>
          <Transition
            as={Fragment}
            enter="transition ease-out duration-100"
            enterFrom="transform opacity-0 scale-95"
            enterTo="transform opacity-100 scale-100"
            leave="transition ease-in duration-75"
            leaveFrom="transform opacity-100 scale-100"
            leaveTo="transform opacity-0 scale-95"
          >
            <Menu.Items className="absolute right-0 z-10 mt-2 w-40 origin-top-right rounded-xl bg-white shadow-lg ring-1 ring-slate-200 focus:outline-none overflow-hidden">
              <div className="p-1">
                <Menu.Item>
                  {({ active }) => (
                    <button
                      onClick={() => onEdit(task)}
                      className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm ${active ? 'bg-slate-100' : ''
                        }`}
                    >
                      <PencilIcon className="h-4 w-4" />
                      Edit
                    </button>
                  )}
                </Menu.Item>
                <Menu.Item>
                  {({ active }) => (
                    <div className="w-full">
                      <button
                        onClick={() => onDelete(task)}
                        className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-red-600 ${active ? 'bg-red-50' : ''
                          }`}
                      >
                        <TrashIcon className="h-4 w-4" />
                        Delete
                      </button>
                    </div>

                  )}
                </Menu.Item>
              </div>
            </Menu.Items>
          </Transition>
        </Menu>
      </div>

      <h3 className={`font-semibold mb-2 ${task.state === 'Completed'
        ? 'text-slate-400 line-through'
        : 'text-slate-900'
        }`}>
        {task.title}
      </h3>

      {task.description && (
        <p className="text-sm text-slate-500 mb-4 line-clamp-2">
          {task.description}
        </p>
      )}

      <div className="flex items-center justify-between mt-auto pt-4">
        <div className="flex items-center gap-2">
          <PriorityBadge priority={task.priority} size="sm" />
          {task.due_date && (
            <span className="text-xs text-slate-500">
              {format(parseISO(task.due_date), 'MMM d')}
            </span>
          )}
        </div>

        {nextState && (
          <Tooltip content={`Move to ${nextState}`}>
            <Button
              size="xs"
              variant={nextState === 'Completed' ? 'success' : 'secondary'}
              onClick={() => onStateChange(task, nextState)}
            >
              {nextState === 'In Progress' ? 'Start' : 'Complete'}
            </Button>
          </Tooltip>
        )}
      </div>
    </Card>
  );
}
