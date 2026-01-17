const variants = {
  info: {
    bg: 'bg-blue-50',
    border: 'border-blue-200',
    text: 'text-blue-800',
    icon: 'text-blue-500',
  },
  success: {
    bg: 'bg-emerald-50',
    border: 'border-emerald-200',
    text: 'text-emerald-800',
    icon: 'text-emerald-500',
  },
  warning: {
    bg: 'bg-amber-50',
    border: 'border-amber-200',
    text: 'text-amber-800',
    icon: 'text-amber-500',
  },
  error: {
    bg: 'bg-red-50',
    border: 'border-red-200',
    text: 'text-red-800',
    icon: 'text-red-500',
  },
};

const sizes = {
  sm: 'px-3 py-2 text-xs',
  md: 'px-4 py-3 text-sm',
  lg: 'px-5 py-4 text-base',
};

export default function Badge({
  children,
  variant = 'info',
  size = 'sm',
  dot = false,
  className = '',
  ...props
}) {
  const styles = variants[variant];

  return (
    <span
      className={`
        inline-flex items-center font-medium rounded-full
        ${styles.bg} ${styles.border} ${styles.text} border
        ${sizes[size]}
        ${className}
      `}
      {...props}
    >
      {dot && (
        <span className={`w-1.5 h-1.5 rounded-full mr-2 ${styles.icon} bg-current`} />
      )}
      {children}
    </span>
  );
}

// Status Badge Component
export function StatusBadge({ status, size = 'sm' }) {
  const statusStyles = {
    'Not Started': { bg: 'bg-slate-100', text: 'text-slate-700', dot: 'bg-slate-400' },
    'In Progress': { bg: 'bg-amber-100', text: 'text-amber-700', dot: 'bg-amber-500' },
    'Completed': { bg: 'bg-emerald-100', text: 'text-emerald-700', dot: 'bg-emerald-500' },
  };

  const style = statusStyles[status] || statusStyles['Not Started'];

  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${style.bg} ${style.text}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} />
      {status}
    </span>
  );
}

// Priority Badge Component
export function PriorityBadge({ priority, size = 'sm' }) {
  const priorityStyles = {
    1: { bg: 'bg-red-100', text: 'text-red-700', label: 'High' },
    2: { bg: 'bg-yellow-100', text: 'text-yellow-700', label: 'Medium' },
    3: { bg: 'bg-green-100', text: 'text-green-700', label: 'Low' },
  };

  const style = priorityStyles[priority] || priorityStyles[2];

  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium ${style.bg} ${style.text}`}>
      {style.label}
    </span>
  );
}
