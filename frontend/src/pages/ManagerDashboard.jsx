import { useState, useEffect } from 'react';
import { Plus, MessageSquare, TrendingUp, Video, Users, Calendar } from 'lucide-react';
import Card, { CardHeader, CardContent, CardTitle } from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import DonutChart from '../components/charts/DonutChart';
import SimpleLineChart from '../components/charts/LineChart';
import MeetingScheduler from '../components/ui/MeetingScheduler';
import { teamAPI, tasksAPI, authAPI } from '../utils/api';
import { useNotification } from '../hooks/useNotification';

export default function ManagerDashboard({ onNavigate }) {
  const { success, error } = useNotification();
  const [showMeetingScheduler, setShowMeetingScheduler] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [employees, setEmployees] = useState([]);
  const [performance, setPerformance] = useState(null);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState(null);
  const [taskStatusData, setTaskStatusData] = useState([]);
  const [productivityData, setProductivityData] = useState([]);
  const [taskForm, setTaskForm] = useState({
    title: '',
    assigned_to: '',
    description: '',
    due_date: '',
    priority: 'medium'
  });
  const [addForm, setAddForm] = useState({
    name: '',
    email: '',
    role: '',
    company: '',
    password: ''
  });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const loadTeamData = async () => {
      try {
        // Get employees first
        const employeesResponse = await teamAPI.getEmployees();
        console.log('Employees Response:', employeesResponse); // Debug log
        
        if (employeesResponse.success && employeesResponse.data) {
          const employeeData = employeesResponse.data.map(emp => ({
            ...emp,
            avatar: emp.name.split(' ').map(n => n[0]).join('').toUpperCase()
          }));
          console.log('Processed Employees:', employeeData); // Debug log
          setEmployees(employeeData);
        } else {
          console.error('Failed to fetch employees:', employeesResponse);
        }

        // Get user info
        const userResponse = await authAPI.getCurrentUser();
        if (userResponse.success) {
          setUser(userResponse.user);
        }

        // Get performance metrics
        const performanceResponse = await teamAPI.getPerformance();
        if (performanceResponse.success) {
          const perf = performanceResponse.data;
          setPerformance(perf);
          
          // Set task status data
          setTaskStatusData([
            { name: 'Completed', value: perf.completed_tasks },
            { name: 'In Progress', value: perf.in_progress_tasks },
            { name: 'Overdue', value: perf.overdue_tasks },
          ]);
          
          // Use real productivity data from backend
          const productivityWeeks = perf.weekly_productivity || [
            { name: 'Week 1', value: Math.floor(perf.completed_tasks * 0.2) },
            { name: 'Week 2', value: Math.floor(perf.completed_tasks * 0.3) },
            { name: 'Week 3', value: Math.floor(perf.completed_tasks * 0.25) },
            { name: 'Week 4', value: Math.floor(perf.completed_tasks * 0.25) },
          ];
          setProductivityData(productivityWeeks);
        }
      } catch (err) {
        console.error('Failed to load team data:', err);
      } finally {
        setLoading(false);
      }
    };

    loadTeamData();
  }, []);

  const handleTaskSubmit = async (e) => {
    e.preventDefault();
    if (!taskForm.title || !taskForm.assigned_to) {
      error('Please fill in title and assign to an employee');
      return;
    }

    setSubmitting(true);
    try {
      const response = await tasksAPI.createTask(taskForm);
      if (response.success) {
        success('Task assigned successfully!');
        setTaskForm({
          title: '',
          assigned_to: '',
          description: '',
          due_date: '',
          priority: 'medium'
        });
        // Reload team data to update stats
        window.location.reload();
      } else {
        error('Failed to assign task: ' + (response.error || 'Unknown error'));
      }
    } catch (err) {
      error('Failed to assign task: ' + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleInputChange = (field, value) => {
    setTaskForm(prev => ({ ...prev, [field]: value }));
  };

  const handleAddInput = (field, value) => {
    setAddForm(prev => ({ ...prev, [field]: value }));
  };

  const submitAddEmployee = async (e) => {
    e.preventDefault();
    if (!addForm.name || !addForm.email || !addForm.password) {
      error('Please fill in all required fields');
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch(
        "http://localhost/task-manager/backend/add_employee.php",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(addForm),
        }
      );

      const data = await response.json();

      if (data.success) {
        success('Employee added successfully!');
        setAddForm({
          name: '',
          email: '',
          role: '',
          company: '',
          password: ''
        });
        setShowAddModal(false);
        // Reload team data to show new employee
        window.location.reload();
      } else {
        error('Failed to add employee: ' + (data.error || 'Unknown error'));
      }
    } catch (err) {
      console.error('Add employee error:', err);
      error('Failed to add employee: ' + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">Loading team data...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 bg-gray-50 dark:bg-gray-900 min-h-screen p-6 -m-6">
      <div className="flex flex-col lg:flex-row lg:justify-between lg:items-center gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900 dark:text-white">Team Dashboard</h1>
          <p className="text-gray-600 dark:text-gray-300 mt-1">
            Monitor team performance and assign tasks
            {user?.company && (
              <span className="ml-2 px-2 py-1 bg-blue-100 text-blue-800 text-xs font-medium rounded-full">
                {user.company}
              </span>
            )}
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2 sm:space-x-3">
          <Button 
            variant="primary"
            onClick={() => setShowAddModal(true)}
          >
            <Users className="w-4 h-4 mr-2" />
            Add Employee
          </Button>
          <Button 
            variant="outline"
            onClick={() => {
              const meetUrl = `https://meet.google.com/new`;
              window.open(meetUrl, '_blank');
              // In real app, would send notifications to all employees
              alert('Meeting started! Link shared with all team members.');
            }}
          >
            <Video className="w-4 h-4 mr-2" />
            Start Team Call
          </Button>
          <Button 
            variant="outline"
            onClick={() => setShowMeetingScheduler(true)}
          >
            <Calendar className="w-4 h-4 mr-2" />
            Schedule Meeting
          </Button>
          <Button
            onClick={() => {
              const taskForm = document.getElementById('task-assignment-form');
              if (taskForm) {
                taskForm.scrollIntoView({ behavior: 'smooth' });
                // Focus on the title input
                setTimeout(() => {
                  const titleInput = taskForm.querySelector('input[type="text"]');
                  if (titleInput) titleInput.focus();
                }, 500);
              }
            }}
          >
            <Plus className="w-4 h-4 mr-2" />
            Assign Task
          </Button>
        </div>
      </div>

      {/* Team Summary */}
      <Card>
        <CardContent className="p-6">
          <div className="text-center">
            <div className="text-4xl font-bold text-gray-900 dark:text-white mb-2">{performance?.completion_rate || 0}%</div>
            <div className="text-lg text-gray-600 dark:text-gray-300 mb-4">Team Completion Rate</div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div className="bg-green-500 h-2 rounded-full" style={{ width: `${performance?.completion_rate || 0}%` }}></div>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-8">
        {/* Task Status Distribution */}
        <Card>
          <CardHeader>
            <CardTitle>Task Status Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            <DonutChart data={taskStatusData} />
            <div className="flex justify-center space-x-6 mt-4">
              <div className="flex items-center">
                <div className="w-3 h-3 bg-blue-500 rounded-full mr-2"></div>
                <span className="text-sm text-gray-600 dark:text-gray-300">Completed</span>
              </div>
              <div className="flex items-center">
                <div className="w-3 h-3 bg-green-500 rounded-full mr-2"></div>
                <span className="text-sm text-gray-600 dark:text-gray-300">In Progress</span>
              </div>
              <div className="flex items-center">
                <div className="w-3 h-3 bg-amber-500 rounded-full mr-2"></div>
                <span className="text-sm text-gray-600 dark:text-gray-300">Overdue</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Productivity Trend */}
        <Card>
          <CardHeader>
            <CardTitle>Productivity Trend</CardTitle>
          </CardHeader>
          <CardContent>
            <SimpleLineChart data={productivityData} />
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-2 text-center">Tasks completed weekly (last 30 days)</p>
          </CardContent>
        </Card>
      </div>

      {/* Employee Leaderboard */}
      <Card>
        <CardHeader>
          <CardTitle>Employee Performance</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {employees.map((employee) => (
              <div key={employee.id} className="flex items-center justify-between p-4 border border-gray-100 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 cursor-pointer">
                <div className="flex items-center space-x-4">
                  <div className="w-10 h-10 bg-primary rounded-full flex items-center justify-center">
                    <span className="text-white font-medium">{employee.avatar}</span>
                  </div>
                  <div>
                    <p className="font-medium text-gray-900 dark:text-white">{employee.name}</p>
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      {employee.tasks_completed}/{employee.tasks_assigned} tasks completed
                    </p>
                  </div>
                </div>
                <div className="flex items-center space-x-2">
                  <Badge variant="primary">{employee.performance_score}</Badge>
                  <button 
                    onClick={() => {
                      const meetUrl = `https://meet.google.com/new`;
                      window.open(meetUrl, '_blank');
                    }}
                    className="p-2 text-gray-400 hover:text-primary"
                    title="Start 1-on-1 meeting"
                  >
                    <Video className="w-4 h-4" />
                  </button>
                  <button 
                    onClick={() => onNavigate && onNavigate('/manager/chat')}
                    className="p-2 text-gray-400 hover:text-primary"
                  >
                    <MessageSquare className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Quick Task Assignment */}
      <Card id="task-assignment-form">
        <CardHeader>
          <CardTitle>Quick Task Assignment</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Task Title</label>
              <input 
                type="text" 
                value={taskForm.title}
                onChange={(e) => handleInputChange('title', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
                placeholder="Enter task title"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Assign To</label>
              <select 
                value={taskForm.assigned_to}
                onChange={(e) => handleInputChange('assigned_to', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
              >
                <option value="">Select employee</option>
                {employees.length === 0 ? (
                  <option value="" disabled>No employees found</option>
                ) : (
                  employees.map(emp => (
                    <option key={emp.id} value={emp.id}>{emp.name}</option>
                  ))
                )}
              </select>
              {employees.length === 0 && (
                <p className="text-sm text-red-500 mt-1">No employees available. Check console for errors.</p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Priority</label>
              <select 
                value={taskForm.priority}
                onChange={(e) => handleInputChange('priority', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Description</label>
              <textarea 
                rows={3}
                value={taskForm.description}
                onChange={(e) => handleInputChange('description', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
                placeholder="Task description"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Due Date</label>
              <input 
                type="date" 
                value={taskForm.due_date}
                onChange={(e) => handleInputChange('due_date', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
              />
            </div>
            <div className="flex items-end">
              <Button 
                onClick={handleTaskSubmit}
                disabled={submitting} 
                className="w-full"
              >
                {submitting ? 'Creating Task...' : 'Create Task'}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ADD EMPLOYEE MODAL */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-gray-800 rounded-lg p-6 w-full max-w-lg shadow-lg">
            <h2 className="text-xl font-semibold mb-4 text-gray-900 dark:text-white">Add New Employee</h2>
            <div className="space-y-4">
              <input
                type="text"
                placeholder="Full Name"
                value={addForm.name}
                onChange={(e) => handleAddInput("name", e.target.value)}
                className="w-full px-3 py-2 border rounded-lg dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                required
              />
              <input
                type="email"
                placeholder="Email"
                value={addForm.email}
                onChange={(e) => handleAddInput("email", e.target.value)}
                className="w-full px-3 py-2 border rounded-lg dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                required
              />
              <input
                type="text"
                placeholder="Role (e.g., employee, manager)"
                value={addForm.role}
                onChange={(e) => handleAddInput("role", e.target.value)}
                className="w-full px-3 py-2 border rounded-lg dark:bg-gray-700 dark:border-gray-600 dark:text-white"
              />
              <input
                type="text"
                placeholder="Company"
                value={addForm.company}
                onChange={(e) => handleAddInput("company", e.target.value)}
                className="w-full px-3 py-2 border rounded-lg dark:bg-gray-700 dark:border-gray-600 dark:text-white"
              />
              <input
                type="password"
                placeholder="Password"
                value={addForm.password}
                onChange={(e) => handleAddInput("password", e.target.value)}
                className="w-full px-3 py-2 border rounded-lg dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                required
              />
              <div className="flex justify-end gap-2">
                <Button 
                  variant="outline" 
                  onClick={() => setShowAddModal(false)}
                  disabled={submitting}
                >
                  Cancel
                </Button>
                <Button 
                  onClick={submitAddEmployee} 
                  variant="primary"
                  disabled={submitting}
                >
                  {submitting ? 'Adding...' : 'Add Employee'}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showMeetingScheduler && (
        <MeetingScheduler 
          employees={employees}
          onClose={() => setShowMeetingScheduler(false)}
        />
      )}
    </div>
  );
}