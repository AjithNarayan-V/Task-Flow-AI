import { Button, Card, PriorityBadge, Skeleton, StatusBadge } from '@/components/ui';
import { getTasks } from '@/features/tasks/services/tasks';
import {
  ChartBarIcon,
  CheckCircleIcon,
  ClockIcon,
  ExclamationTriangleIcon,
  FireIcon,
  PlusIcon,
  SparklesIcon
} from '@heroicons/react/24/outline';
import { CheckCircleIcon as CheckCircleIconSolid } from '@heroicons/react/24/solid';
import { format, isPast, parseISO } from 'date-fns';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

export default function DashboardPage() {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    total: 0,
    completed: 0,
    inProgress: 0,
    notStarted: 0,
    overdue: 0,
    completionRate: 0,
  });

  useEffect(() => {
    loadTasks();
  }, []);

  const loadTasks = async () => {
    try {
      setLoading(true);
      const data = await getTasks();
      const taskList = Array.isArray(data) ? data : (data.results || []);
      setTasks(taskList);
      calculateStats(taskList);
    } catch (error) {
      console.error('Failed to load tasks:', error);
    } finally {
      setLoading(false);
    }
  };

  const calculateStats = (taskList) => {
    const total = taskList.length;
    const completed = taskList.filter(t => t.state === 'Completed').length;
    const inProgress = taskList.filter(t => t.state === 'In Progress').length;
    const notStarted = taskList.filter(t => t.state === 'Not Started').length;
    const overdue = taskList.filter(t =>
      t.due_date && isPast(parseISO(t.due_date)) && t.state !== 'Completed'
    ).length;
    const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;

    setStats({ total, completed, inProgress, notStarted, overdue, completionRate });
  };

  const recentTasks = tasks.slice(0, 5);
  const urgentTasks = tasks
    .filter(t => t.priority <= 2 && t.state !== 'Completed')
    .slice(0, 3);
  const upcomingTasks = tasks
    .filter(t => t.due_date && t.state !== 'Completed')
    .sort((a, b) => new Date(a.due_date) - new Date(b.due_date))
    .slice(0, 5);

  const statCards = [
    {
      name: 'Total Tasks',
      value: stats.total,
      icon: ChartBarIcon,
      color: 'indigo',
    },
    {
      name: 'Completed',
      value: stats.completed,
      icon: CheckCircleIcon,
      color: 'emerald',
      suffix: `${stats.completionRate}%`,
    },
    {
      name: 'In Progress',
      value: stats.inProgress,
      icon: ClockIcon,
      color: 'amber',
    },
    {
      name: 'Overdue',
      value: stats.overdue,
      icon: ExclamationTriangleIcon,
      color: 'red',
    },
  ];

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Overview of your productivity and tasks.
          </p>
        </div>
        <div className="flex gap-3">
          <Link to="/ai-assistant">
            <Button variant="secondary" icon={SparklesIcon} size="sm">
              Ask AI
            </Button>
          </Link>
          <Link to="/tasks">
            <Button icon={PlusIcon} size="sm">
              New Task
            </Button>
          </Link>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {loading ? (
          Array(4).fill(0).map((_, i) => (
            <Card key={i} className="p-6">
              <div className="flex justify-between items-start">
                <div className="space-y-2">
                  <Skeleton className="h-4 w-20" />
                  <Skeleton className="h-8 w-12" />
                </div>
                <Skeleton className="h-10 w-10 rounded-xl" />
              </div>
            </Card>
          ))
        ) : (
          statCards.map((stat) => (
            <Card key={stat.name} className="p-6 hover:shadow-md transition-shadow duration-200">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-500">{stat.name}</p>
                  <div className="mt-2 flex items-baseline gap-2">
                    <p className="text-3xl font-bold text-slate-900">{stat.value}</p>
                    {stat.suffix && (
                      <span className="text-sm font-medium text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
                        {stat.suffix}
                      </span>
                    )}
                  </div>
                </div>
                <div className={`p-3 rounded-xl bg-${stat.color}-50`}>
                  <stat.icon className={`h-6 w-6 text-${stat.color}-600`} />
                </div>
              </div>
            </Card>
          ))
        )}
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Activity */}
        <div className="lg:col-span-2 space-y-6">
          <Card className="min-h-[400px]">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <h2 className="font-semibold text-slate-900">Recent Tasks</h2>
              <Link to="/tasks" className="text-sm font-medium text-indigo-600 hover:text-indigo-500">
                View all
              </Link>
            </div>

            {loading ? (
              <div className="p-6 space-y-4">
                {Array(3).fill(0).map((_, i) => (
                  <div key={i} className="flex gap-4">
                    <Skeleton className="h-10 w-10 rounded-full" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-4 w-3/4" />
                      <Skeleton className="h-3 w-1/2" />
                    </div>
                  </div>
                ))}
              </div>
            ) : recentTasks.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <div className="h-12 w-12 rounded-full bg-slate-100 flex items-center justify-center mb-4">
                  <CheckCircleIconSolid className="h-6 w-6 text-slate-400" />
                </div>
                <h3 className="text-sm font-medium text-slate-900">No tasks found</h3>
                <p className="mt-1 text-sm text-slate-500 max-w-xs mx-auto">
                  Get started by creating your first task.
                </p>
                <Link to="/tasks">
                  <Button size="sm" variant="secondary" className="mt-4">
                    Create Task
                  </Button>
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {recentTasks.map((task) => (
                  <div key={task.id} className="p-4 hover:bg-slate-50/50 transition-colors flex items-center gap-4 group">
                    <StatusBadge status={task.state} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-slate-900 truncate group-hover:text-indigo-600 transition-colors">
                        {task.title}
                      </p>
                      {task.description && (
                        <p className="text-xs text-slate-500 truncate mt-0.5">
                          {task.description}
                        </p>
                      )}
                    </div>
                    <PriorityBadge priority={task.priority} size="sm" />
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Urgent Tasks */}
          <Card className="overflow-hidden">
            <div className="p-4 bg-red-50/50 border-b border-red-100 flex items-center gap-2">
              <FireIcon className="h-5 w-5 text-red-600" />
              <h3 className="font-medium text-red-900">Urgent Attention</h3>
            </div>
            {loading ? (
              <div className="p-4 space-y-3">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-2/3" />
              </div>
            ) : urgentTasks.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-500">
                All caught up! No urgent tasks.
              </div>
            ) : (
              <div className="divide-y divide-red-100/50">
                {urgentTasks.map((task) => (
                  <div key={task.id} className="p-3 hover:bg-red-50/30 transition-colors">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {task.title}
                    </p>
                    <div className="flex items-center gap-2 mt-2">
                      <PriorityBadge priority={task.priority} size="xs" />
                      <span className="text-xs text-slate-500">
                        {task.due_date ? format(parseISO(task.due_date), 'MMM d') : 'No date'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Quick AI Action */}
          <div className="bg-gradient-to-br from-indigo-600 to-purple-600 rounded-2xl p-6 text-white shadow-lg shadow-indigo-500/20">
            <div className="flex items-start gap-4 mb-4">
              <div className="p-3 bg-white/10 rounded-xl backdrop-blur-sm">
                <SparklesIcon className="h-6 w-6 text-white" />
              </div>
              <div>
                <h3 className="font-semibold text-lg">AI Assistant</h3>
                <p className="text-indigo-100 text-sm mt-1">
                  "Show me my overdue tasks"
                </p>
              </div>
            </div>
            <Link to="/ai-assistant">
              <button className="w-full py-2.5 bg-white text-indigo-600 rounded-lg text-sm font-medium hover:bg-indigo-50 transition-colors shadow-sm">
                Open Assistant
              </button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
