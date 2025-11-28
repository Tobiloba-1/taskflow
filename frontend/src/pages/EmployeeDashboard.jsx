import { CheckCircle, Clock, MessageSquare, Calendar, Paperclip, Upload, CalendarPlus } from 'lucide-react';
import { useState, useEffect } from 'react';
import Card, { CardHeader, CardContent, CardTitle } from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import { CircularProgress } from '../components/charts/ProgressBar';
import { tasksAPI, authAPI } from '../utils/api';

export default function EmployeeDashboard({ onNavigate }) {
  const [activeTab, setActiveTab] = useState('today');
  const [tasks, setTasks] = useState({ today: [], week: [], later: [] });
  const [focusTask, setFocusTask] = useState(null);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({ completed: 0, streak: 0, completionRate: 0 });
  const [updating, setUpdating] = useState(null);
  const [user, setUser] = useState(null);

  const handleMarkComplete = async (taskId) => {
    setUpdating(taskId);
    try {
      const response = await tasksAPI.updateTask(taskId, { status: 'completed' });
      if (response.success) {
        // Reload tasks to reflect changes
        loadTasks();
      } else {
        alert('Failed to update task: ' + response.error);
      }
    } catch (error) {
      alert('Failed to update task: ' + error.message);
    } finally {
      setUpdating(null);
    }
  };

  const loadTasks = async () => {
    try {
      setLoading(true);
      
      // Get current user and their tasks
      const userResponse = await authAPI.getCurrentUser();
      
      if (userResponse.success) {
        const currentUser = userResponse.data;
        setUser(currentUser);
        
        // Get tasks assigned ONLY to this employee
        const tasksResponse = await tasksAPI.getTasks({ employee_id: currentUser.id });
        
        if (tasksResponse.success) {
          const allTasks = tasksResponse.data;
          
          
          // Categorize tasks by due date
          const today = new Date();
          today.setHours(0, 0, 0, 0);
          
          const tomorrow = new Date(today);
          tomorrow.setDate(tomorrow.getDate() + 1);
          
          const nextWeek = new Date(today);
          nextWeek.setDate(nextWeek.getDate() + 7);
          
          const todayTasks = allTasks.filter(task => {
            if (!task.due_date) return false;
            const dueDate = new Date(task.due_date);
            dueDate.setHours(0, 0, 0, 0);
            return dueDate.getTime() === today.getTime();
          });
          
          const weekTasks = allTasks.filter(task => {
            if (!task.due_date) return false;
            const dueDate = new Date(task.due_date);
            dueDate.setHours(0, 0, 0, 0);
            return dueDate > today && dueDate <= nextWeek;
          });
          
          const laterTasks = allTasks.filter(task => {
            if (!task.due_date) return true;
            const dueDate = new Date(task.due_date);
            dueDate.setHours(0, 0, 0, 0);
            return dueDate > nextWeek;
          });
          
          // Format tasks for display
          const formatTask = (task) => ({
            ...task,
            _id: task.id,
            dueDate: task.due_date ? new Date(task.due_date).toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
              year: 'numeric'
            }) : 'No due date',
            status: task.status || 'pending'
          });
          
          setTasks({
            today: todayTasks.map(formatTask),
            week: weekTasks.map(formatTask),
            later: laterTasks.map(formatTask)
          });
          
          // Set focus task (most urgent incomplete task)
          const urgentTask = 
            todayTasks.find(task => task.priority === 'high' && task.status !== 'completed') ||
            todayTasks.find(task => task.status !== 'completed') ||
            weekTasks.find(task => task.priority === 'high' && task.status !== 'completed') ||
            weekTasks.find(task => task.status !== 'completed');
          
          if (urgentTask) {
            setFocusTask({
              ...urgentTask,
              _id: urgentTask.id,
              dueDate: urgentTask.due_date ? new Date(urgentTask.due_date).toLocaleDateString('en-US', {
                month: 'long',
                day: 'numeric',
                year: 'numeric'
              }) : 'No due date',
              priority: urgentTask.priority ? urgentTask.priority.charAt(0).toUpperCase() + urgentTask.priority.slice(1) : 'Medium'
            });
          }
          
          // Calculate stats
          const completed = allTasks.filter(task => task.status === 'completed').length;
          const total = allTasks.length;
          const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;
          
          // Calculate streak (consecutive days of completed tasks)
          const tasksByDate = {};
          allTasks.forEach(task => {
            if (task.completed_at) {
              const date = new Date(task.completed_at).toDateString();
              tasksByDate[date] = (tasksByDate[date] || 0) + 1;
            }
          });
          
          let streak = 0;
          const currentDate = new Date();
          for (let i = 0; i < 365; i++) {
            const checkDate = new Date(currentDate);
            checkDate.setDate(checkDate.getDate() - i);
            if (tasksByDate[checkDate.toDateString()]) {
              streak++;
            } else if (i > 0) {
              break;
            }
          }
          
          setStats({
            completed,
            streak,
            completionRate
          });
        }
      }
    } catch (error) {
      console.error('Failed to load tasks:', error);
      alert('Failed to load tasks. Please refresh the page.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTasks();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">Loading your tasks...</p>
        </div>
      </div>
    );
  }

  const getStatusColor = (status) => {
    switch (status) {
      case 'completed': return 'success';
      case 'in_progress': return 'primary';
      case 'overdue': return 'error';
      default: return 'default';
    }
  };

  const getPriorityColor = (priority) => {
    switch (priority?.toLowerCase()) {
      case 'high': return 'text-red-600 bg-red-50';
      case 'medium': return 'text-amber-600 bg-amber-50';
      case 'low': return 'text-green-600 bg-green-50';
      default: return 'text-gray-600 bg-gray-50';
    }
  };

  const getRowColor = (task) => {
    if (task.status === 'overdue') return 'bg-red-50 border-red-200';
    const today = new Date().toDateString();
    if (task.due_date && new Date(task.due_date).toDateString() === today) return 'bg-amber-50 border-amber-200';
    return 'bg-white border-gray-200';
  };

  return (
    <div className="space-y-8 bg-gray-50 dark:bg-gray-900 min-h-screen p-6 -m-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900 dark:text-white">My Tasks</h1>
        <p className="text-gray-600 dark:text-gray-300 mt-1">
          Stay focused and track your progress
          {user?.company && (
            <span className="ml-2 px-2 py-1 bg-blue-100 text-blue-800 text-xs font-medium rounded-full">
              {user.company}
            </span>
          )}
        </p>
      </div>

      {/* Focus Task */}
      <Card className="border-l-4 border-l-primary">
        <CardContent className="p-6">
          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
            <div className="flex-1">
              <div className="flex items-center space-x-2 mb-2">
                <Clock className="w-5 h-5 text-primary" />
                <span className="text-sm font-medium text-primary">Most Urgent</span>
              </div>
              <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
                {focusTask?.title || 'No urgent tasks'}
              </h3>
              <p className="text-gray-600 dark:text-gray-300 mb-3">
                {focusTask?.description || 'Great job! No urgent tasks at the moment.'}
              </p>
              <div className="flex items-center space-x-4 text-sm text-gray-500 dark:text-gray-400">
                <div className="flex items-center">
                  <Calendar className="w-4 h-4 mr-1" />
                  {focusTask?.dueDate || 'No due date'}
                </div>
                {focusTask && (
                  <Badge variant="error" className={getPriorityColor(focusTask.priority)}>
                    {focusTask.priority} Priority
                  </Badge>
                )}
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-2 sm:space-x-3 w-full lg:w-auto">
              {focusTask && (
                <>
                  <Button 
                    size="lg" 
                    variant="outline"
                    onClick={() => {
                      const startDate = new Date();
                      const endDate = new Date(startDate.getTime() + 60 * 60 * 1000);
                      const googleCalendarUrl = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(focusTask.title)}&dates=${startDate.toISOString().replace(/[-:]/g, '').split('.')[0]}Z/${endDate.toISOString().replace(/[-:]/g, '').split('.')[0]}Z&details=${encodeURIComponent(focusTask.description || 'Task from TaskFlow')}`;
                      window.open(googleCalendarUrl, '_blank');
                    }}
                  >
                    <CalendarPlus className="w-5 h-5 mr-2" />
                    Add to Calendar
                  </Button>
                  <Button 
                    size="lg"
                    onClick={() => handleMarkComplete(focusTask._id)}
                    disabled={updating === focusTask._id}
                  >
                    <CheckCircle className="w-5 h-5 mr-2" />
                    {updating === focusTask._id ? 'Updating...' : 'Mark Complete'}
                  </Button>
                </>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 lg:gap-8">
        {/* Task List */}
        <div className="lg:col-span-2 order-2 lg:order-1">
          <Card>
            <CardHeader>
              <div className="flex space-x-1 border-b border-gray-200 dark:border-gray-700">
                {[
                  { key: 'today', label: `Today (${tasks.today.length})` },
                  { key: 'week', label: `This Week (${tasks.week.length})` },
                  { key: 'later', label: `Later (${tasks.later.length})` }
                ].map((tab) => (
                  <button
                    key={tab.key}
                    onClick={() => setActiveTab(tab.key)}
                    className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
                      activeTab === tab.key
                        ? 'border-primary text-primary'
                        : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </CardHeader>
            <CardContent>
              {tasks[activeTab].length === 0 ? (
                <div className="text-center py-12 text-gray-500 dark:text-gray-400">
                  <CheckCircle className="w-12 h-12 mx-auto mb-3 opacity-50" />
                  <p>No tasks in this category</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {tasks[activeTab].map((task) => (
                    <div
                      key={task.id}
                      className={`p-4 rounded-lg border transition-colors ${getRowColor(task)}`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="flex-1">
                            <div className="flex items-center space-x-3">
                              <input
                                type="checkbox"
                                checked={task.status === 'completed'}
                                onChange={() => task.status !== 'completed' && handleMarkComplete(task._id)}
                                disabled={updating === task._id}
                                className="w-4 h-4 text-primary border-gray-300 rounded focus:ring-primary"
                              />
                              <div>
                                <p className={`font-medium ${task.status === 'completed' ? 'line-through text-gray-500 dark:text-gray-400' : 'text-gray-900 dark:text-white'}`}>
                                  {task.title}
                                </p>
                                <p className="text-sm text-gray-500 dark:text-gray-400">{task.dueDate}</p>
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center space-x-2">
                            <Badge variant={getStatusColor(task.status)}>
                              {task.status.replace('_', ' ')}
                            </Badge>
                            <span className={`px-2 py-1 text-xs font-medium rounded ${getPriorityColor(task.priority)}`}>
                              {task.priority}
                            </span>
                            <button 
                              onClick={() => onNavigate && onNavigate('/employee/chat')}
                              className="p-1 text-gray-400 dark:text-gray-300 hover:text-primary"
                            >
                              <MessageSquare className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                        
                        {task.description && (
                          <p className="text-sm text-gray-600 dark:text-gray-300 pl-7">
                            {task.description}
                          </p>
                        )}
                        
                        {/* File Upload Section */}
                        <div className="flex items-center justify-between pt-2 border-t border-gray-100 dark:border-gray-700">
                          <div className="flex items-center space-x-2">
                            <label className="flex items-center space-x-2 cursor-pointer text-sm text-gray-600 dark:text-gray-300 hover:text-primary">
                              <input type="file" className="hidden" multiple />
                              <Paperclip className="w-4 h-4" />
                              <span>Attach files</span>
                            </label>
                            <button 
                              onClick={() => {
                                const startDate = new Date();
                                const endDate = new Date(startDate.getTime() + 60 * 60 * 1000);
                                const googleCalendarUrl = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(task.title)}&dates=${startDate.toISOString().replace(/[-:]/g, '').split('.')[0]}Z/${endDate.toISOString().replace(/[-:]/g, '').split('.')[0]}Z&details=${encodeURIComponent(task.description || 'Task from TaskManager')}`;
                                window.open(googleCalendarUrl, '_blank');
                              }}
                              className="flex items-center space-x-1 text-sm text-gray-600 dark:text-gray-300 hover:text-primary"
                            >
                              <CalendarPlus className="w-4 h-4" />
                              <span>Add to Calendar</span>
                            </button>
                          </div>
                          <Button size="sm" variant="outline">
                            <Upload className="w-3 h-3 mr-1" />
                            Submit
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Performance Sidebar */}
        <div className="space-y-4 lg:space-y-6 order-1 lg:order-2">
          <Card>
            <CardHeader>
              <CardTitle>My Performance</CardTitle>
            </CardHeader>
            <CardContent className="text-center">
              <CircularProgress value={stats.completionRate} />
              <p className="text-sm text-gray-600 dark:text-gray-300 mt-4">Completion Rate</p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="text-center space-y-4">
                <div>
                  <div className="text-2xl font-bold text-gray-900 dark:text-white">{stats.completed}</div>
                  <div className="text-sm text-gray-600 dark:text-gray-300">Tasks Completed</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-primary">{stats.streak}</div>
                  <div className="text-sm text-gray-600 dark:text-gray-300">Streak Days</div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800">
            <CardContent className="p-6 text-center">
              <div className="text-green-800 dark:text-green-300">
                <CheckCircle className="w-8 h-8 mx-auto mb-2" />
                <p className="font-medium">Great job!</p>
                <p className="text-sm">You completed {stats.completed} task{stats.completed !== 1 ? 's' : ''} so far.</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}