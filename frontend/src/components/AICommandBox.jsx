import { PaperAirplaneIcon, SparklesIcon } from '@heroicons/react/24/outline'
import { useState } from 'react'
import { aiService } from '../services/ai'

export default function AICommandBox({ onResult, setPendingAction }) {
  const [command, setCommand] = useState('')
  const [loading, setLoading] = useState(false)
  const [lastResult, setLastResult] = useState(null)
  
  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!command.trim()) return
    
    setLoading(true)
    setLastResult(null)
    
    try {
      const result = await aiService.sendCommand(command)
      setLastResult(result)
      
      // If ambiguous, set up pending action for disambiguation
      if (result.status === 'ambiguous') {
        // Try to parse the original command to understand the intent
        const lowerCommand = command.toLowerCase()
        if (lowerCommand.includes('start') || lowerCommand.includes('begin')) {
          setPendingAction({ type: 'change_state', newState: 'In Progress' })
        } else if (lowerCommand.includes('complete') || lowerCommand.includes('done')) {
          setPendingAction({ type: 'change_state', newState: 'Completed' })
        }
      }
      
      onResult(result)
      
      if (result.status === 'success') {
        setCommand('')
      }
    } catch (error) {
      setLastResult({
        status: 'error',
        message: error.response?.data?.message || 'Failed to process command',
      })
    } finally {
      setLoading(false)
    }
  }
  
  return (
    <div className="card">
      <div className="flex items-center gap-2 mb-3">
        <SparklesIcon className="h-5 w-5 text-purple-600" />
        <h3 className="font-medium text-gray-900">AI Assistant</h3>
      </div>
      
      <form onSubmit={handleSubmit} className="flex gap-2">
        <input
          type="text"
          className="input flex-1"
          placeholder='Try: "Start working on presentation task" or "Show all completed tasks"'
          value={command}
          onChange={(e) => setCommand(e.target.value)}
          disabled={loading}
        />
        <button
          type="submit"
          disabled={loading || !command.trim()}
          className="btn btn-primary flex items-center"
        >
          {loading ? (
            <span className="flex items-center">
              <svg className="animate-spin h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
            </span>
          ) : (
            <PaperAirplaneIcon className="h-5 w-5" />
          )}
        </button>
      </form>
      
      {lastResult && (
        <div className={`mt-3 p-3 rounded-lg text-sm ${
          lastResult.status === 'success' 
            ? 'bg-green-50 text-green-700' 
            : lastResult.status === 'error'
            ? 'bg-red-50 text-red-700'
            : 'bg-yellow-50 text-yellow-700'
        }`}>
          {lastResult.message}
        </div>
      )}
      
      <div className="mt-3 text-xs text-gray-500">
        <p className="font-medium mb-1">Example commands:</p>
        <ul className="list-disc list-inside space-y-0.5">
          <li>"Create a task called Prepare presentation"</li>
          <li>"Start working on the report task"</li>
          <li>"Mark the design task as complete"</li>
          <li>"Show all my in progress tasks"</li>
        </ul>
      </div>
    </div>
  )
}
