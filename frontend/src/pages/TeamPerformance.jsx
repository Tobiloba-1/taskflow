import { useState, useEffect } from 'react';
import { TrendingUp, Target, Award, Users, Calendar, CheckCircle, Filter, Search } from 'lucide-react';
import Card, { CardHeader, CardContent, CardTitle } from '../components/ui/Card';
// import Badge from '../components/ui/Badge';
// import Button from '../components/ui/Button';
import { CircularProgress } from '../components/charts/ProgressBar';
import { teamAPI, tasksAPI } from '../utils/api';
import { useNotification } from '../hooks/useNotification';

export default function TeamPerformance() {
  const { success, error } = useNotification();
  const [employees, setEmployees] = useState([]);
  const [performance, setPerformance] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterEmployee, setFilterEmployee] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    const loadTeamPerformance = async () => {
      try {
        // Get employees
        const employeesResponse = await teamAPI.getEmployees();
        if (employeesResponse.success) {
          setEmployees(employeesResponse.data);
        }

        // Get performance metrics
        const performanceResponse = await teamAPI.getPerformance();
        if (performanceResponse.success) {
          setPerformance(performanceResponse.data);
        }

        // Get all tasks
        const tasksResponse = await tasksAPI.getTasks();
        if (tasksResponse.success) {
          setTasks(tasksResponse.data || []);
        }
      } catch (error) {
        console.error('Failed to load team performance:', error);
      } finally {
        setLoading(false);
      }
    };

    loadTeamPerformance();
  }, []);

  const handleUpdateTaskStatus = async (taskId, newStatus, currentStatus) => {
    // Prevent downgrading from completed
    if (currentStatus === 'completed' && newStatus !== 'completed') {
      error('Cannot change status of a completed task');
      return;
    }
    
    try {
      const response = await tasksAPI.updateTask(taskId, { status: newStatus });
      if (response.success) {
        success('Task status updated successfully!');
        // Update local state
        setTasks(tasks.map(task => 
          task.id === taskId ? { ...task, status: newStatus } : task
        ));
      } else {
        error('Failed to update task status');
      }
    } catch (err) {
      error('Failed to update task status: ' + err.message);
    }
  };

  // Filter tasks
  const filteredTasks = tasks.filter(task => {
    const matchesStatus = filterStatus === 'all' || task.status === filterStatus;
    const matchesEmployee = filterEmployee === 'all' || task.assigned_to === parseInt(filterEmployee);
    const matchesSearch = task.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          task.description?.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesStatus && matchesEmployee && matchesSearch;
  });

  const getStatusColor = (status) => {
    switch (status) {
      case 'completed': return 'bg-green-100 text-green-800';
      // case 'in_progress': return 'bg-blue-100 text-blue-800';
      case 'pending': return 'bg-yellow-100 text-yellow-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getPriorityColor = (priority) => {
    switch (priority) {
      case 'high': return 'text-red-600';
      case 'medium': return 'text-orange-600';
      case 'low': return 'text-green-600';
      default: return 'text-gray-600';
    }
  };

  const stats = [
    { label: 'Total Tasks', value: performance?.total_tasks?.toString() || '0', icon: Target, color: 'text-blue-600' },
    { label: 'Completed Tasks', value: performance?.completed_tasks?.toString() || '0', icon: CheckCircle, color: 'text-green-600' },
    { label: 'Team Members', value: employees.length.toString(), icon: Users, color: 'text-purple-600' },
    { label: 'Completion Rate', value: `${performance?.completion_rate || 0}%`, icon: Award, color: 'text-orange-600' },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600 dark:text-gray-300">Loading team performance...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900 dark:text-white">Team Performance</h1>
        <p className="text-gray-600 dark:text-gray-300 mt-1">Monitor your team's productivity and achievements</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card>
          <CardContent className="p-6 text-center">
            <CircularProgress value={performance?.completion_rate || 0} size={100} />
            <p className="text-sm text-gray-600 dark:text-gray-400 mt-3">Overall Team Completion Rate</p>
          </CardContent>
        </Card>

        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <Card key={stat.label}>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600 dark:text-gray-400">{stat.label}</p>
                    <p className="text-2xl font-semibold text-gray-900 dark:text-white mt-1">{stat.value}</p>
                  </div>
                  <Icon className={`w-8 h-8 ${stat.color}`} />
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* All Tasks Section */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <CardTitle>All Tasks ({filteredTasks.length})</CardTitle>
              
              <div className="flex flex-col sm:flex-row gap-2">
                {/* Search */}
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Search tasks..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10 pr-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm focus:ring-2 focus:ring-primary dark:bg-gray-700 dark:text-white"
                  />
                </div>

                {/* Status Filter */}
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm focus:ring-2 focus:ring-primary dark:bg-gray-700 dark:text-white"
                >
                  <option value="all">All Status</option>
                  <option value="pending">Pending</option>
                  <option value="in_progress">In Progress</option>
                  <option value="completed">Completed</option>
                </select>

                {/* Employee Filter */}
                <select
                  value={filterEmployee}
                  onChange={(e) => setFilterEmployee(e.target.value)}
                  className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm focus:ring-2 focus:ring-primary dark:bg-gray-700 dark:text-white"
                >
                  <option value="all">All Employees</option>
                  {employees.map(emp => (
                    <option key={emp.id} value={emp.id}>{emp.name}</option>
                  ))}
                </select>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {filteredTasks.length === 0 ? (
                <p className="text-center text-gray-500 dark:text-gray-400 py-8">No tasks found</p>
              ) : (
                filteredTasks.map((task) => {
                  return (
                    <div key={task.id} className="p-4 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <h3 className="font-medium text-gray-900 dark:text-white truncate">{task.title}</h3>
                            <span className={`text-xs font-medium ${getPriorityColor(task.priority)}`}>
                              {task.priority?.toUpperCase()}
                            </span>
                          </div>
                          
                          {task.description && (
                            <p className="text-sm text-gray-600 dark:text-gray-400 mb-2 line-clamp-1">
                              {task.description}
                            </p>
                          )}
                          
                          <div className="flex flex-wrap items-center gap-3 text-xs text-gray-500 dark:text-gray-400">
                            <span className="flex items-center gap-1">
                              <Users className="w-3 h-3" />
                              {task.assigned_to_name || 'Unassigned'}
                            </span>
                            {task.due_date && (
                              <span className="flex items-center gap-1">
                                <Calendar className="w-3 h-3" />
                                {new Date(task.due_date).toLocaleDateString()}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <select
                            value={task.status}
                            onChange={(e) => handleUpdateTaskStatus(task.id, e.target.value, task.status)}
                            disabled={task.status === 'completed' || task.status === 'pending'}
                            className={`px-3 py-1 text-xs font-medium rounded-full border-0 focus:ring-2 focus:ring-primary ${getStatusColor(task.status)} ${task.status === 'completed' ? 'opacity-100 cursor-not-allowed' : 'cursor-pointer'}`}
                          >
                            <option value="pending">Pending</option>
                            <option value="in_progress">In Progress</option>
                            <option value="completed">Completed</option>
                          </select>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </CardContent>
        </Card>

        {/* Team Members Performance */}
        <Card>
          <CardHeader>
            <CardTitle>Team Members Performance</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {employees.map((employee) => (
                <div key={employee.id} className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 bg-primary rounded-full flex items-center justify-center">
                      <span className="text-white font-medium">
                        {employee.name.split(' ').map(n => n[0]).join('').toUpperCase()}
                      </span>
                    </div>
                    <div>
                      <p className="font-medium text-gray-900 dark:text-white">{employee.name}</p>
                      <p className="text-sm text-gray-500 dark:text-gray-400">
                        {employee.tasks_completed}/{employee.tasks_assigned} tasks completed
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center space-x-2">
                    <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                      employee.performance_score === 'A' ? 'bg-green-100 text-green-800' :
                      employee.performance_score === 'B' ? 'bg-blue-100 text-blue-800' :
                      'bg-gray-100 text-gray-800'
                    }`}>
                      {employee.performance_score}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Performance Insights</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="text-center p-4 bg-green-50 dark:bg-green-900/20 rounded-lg">
              <TrendingUp className="w-8 h-8 text-green-600 mx-auto mb-2" />
              <p className="font-medium text-green-900 dark:text-green-300">High Performers</p>
              <p className="text-2xl font-bold text-green-600">
                {employees.filter(emp => emp.performance_score === 'A').length}
              </p>
            </div>
            <div className="text-center p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
              <Target className="w-8 h-8 text-blue-600 mx-auto mb-2" />
              <p className="font-medium text-blue-900 dark:text-blue-300">Average Performers</p>
              <p className="text-2xl font-bold text-blue-600">
                {employees.filter(emp => emp.performance_score === 'B').length}
              </p>
            </div>
            <div className="text-center p-4 bg-orange-50 dark:bg-orange-900/20 rounded-lg">
              <Calendar className="w-8 h-8 text-orange-600 mx-auto mb-2" />
              <p className="font-medium text-orange-900 dark:text-orange-300">Need Support</p>
              <p className="text-2xl font-bold text-orange-600">
                {employees.filter(emp => !['A', 'B'].includes(emp.performance_score)).length}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}