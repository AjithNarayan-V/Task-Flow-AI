import TaskCard from './TaskCard'

export default function TaskList({ tasks, onEdit, onDelete, onStateChange }) {
  if (tasks.length === 0) {
    return (
      <div className="card text-center py-12">
        <p className="text-gray-500">No tasks found. Create one to get started!</p>
      </div>
    )
  }
  
  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {tasks.map((task) => (
        <TaskCard
          key={task.id}
          task={task}
          onEdit={onEdit}
          onDelete={onDelete}
          onStateChange={onStateChange}
        />
      ))}
    </div>
  )
}
