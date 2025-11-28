const API_BASE_URL = 'http://localhost/task-manager/backend';
// const API_BASE_URL = 'https://tobex.com.ng/taskflow/backend';

// Auth utilities - use same token key as Login component
const TOKEN_KEY = 'token'; 
const USER_KEY = 'user';    

const getAuthToken = () => {
  return localStorage.getItem(TOKEN_KEY);
};

const setAuthToken = (token) => {
  localStorage.setItem(TOKEN_KEY, token);
};

const clearAuthToken = () => {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
};

// API request helper
const apiRequest = async (endpoint, options = {}) => {
  const token = getAuthToken();
  
  const config = {
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
      ...options.headers,
    },
    ...options,
  };

  // Add timeout for requests
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 15000); // 15 second timeout
  
  config.signal = controller.signal;

  try {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, config);
    clearTimeout(timeoutId);
    
    if (!response.ok) {
      let errorMessage = `HTTP error! status: ${response.status}`;
      try {
        const errorData = await response.json();
        if (errorData.error) {
          errorMessage = errorData.error;
        }
      } catch (e) {
        // If response is not JSON, use default message
      }
      throw new Error(errorMessage);
    }
    
    return await response.json();
  } catch (error) {
    clearTimeout(timeoutId);
    if (error.name === 'AbortError') {
      throw new Error('Request timeout - please try again');
    }
    console.error('API request failed:', error);
    throw error;
  }
};

// Auth API
export const authAPI = {
  login: (credentials) => 
    apiRequest('/auth/login.php', {
      method: 'POST',
      body: JSON.stringify(credentials),
    }),
  
  signup: (userData) => 
    apiRequest('/auth/signup.php', {
      method: 'POST',
      body: JSON.stringify(userData),
    }),
  
  getCurrentUser: () => apiRequest('/current_user.php'),
  
  forgotPassword: (email) => 
    apiRequest('/auth/forgot_password.php', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
  
  resetPassword: (token, password) => 
    apiRequest('/auth/reset_password.php', {
      method: 'POST',
      body: JSON.stringify({ token, password }),
    }),
};

// Tasks API
export const tasksAPI = {
  getTasks: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return apiRequest(`/get_tasks.php${query ? `?${query}` : ''}`);
  },
  
  getTask: (id) => apiRequest(`/get_task.php?id=${id}`),
  
  createTask: (taskData) => 
    apiRequest('/create_task.php', {
      method: 'POST',
      body: JSON.stringify(taskData),
    }),
  
  updateTask: (id, updates) => 
    apiRequest(`/update_tasks.php`, {
      method: 'POST',
      body: JSON.stringify({ id, ...updates }),
    }),
  
  uploadFile: (taskId, file) => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('task_id', taskId);
    
    const token = getAuthToken();
    return fetch(`${API_BASE_URL}/tasks/upload_file.php`, {
      method: 'POST',
      headers: {
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: formData,
    }).then(res => res.json());
  },
  
  getTaskFiles: (taskId) => apiRequest(`/tasks/get_files.php?task_id=${taskId}`),
};

// Users API
export const usersAPI = {
  getProfile: () => apiRequest('/users/profile.php'),
  
  updateProfile: (profileData) => 
    apiRequest('/users/update_profile.php', {
      method: 'POST',
      body: JSON.stringify(profileData),
    }),
};

// Team API (Manager/Admin only)
export const teamAPI = {
  getEmployees: () => apiRequest('/employees.php'),
  
  getPerformance: () => apiRequest('/performance.php'),
  getManagers: () => apiRequest('/get_managers.php'),
  
  assignTask: (taskData) => 
    apiRequest('/team/assign_task.php', {
      method: 'POST',
      body: JSON.stringify(taskData),
    }),
  
  inviteUser: (email, role = 'employee') => 
    apiRequest('/team/invite.php', {
      method: 'POST',
      body: JSON.stringify({ email, role }),
    }),
  
  updateUser: (userId, userData) =>
    apiRequest(`/update_user.php`, {
      method: 'POST',
      body: JSON.stringify({ userId, ...userData }),
    }),
  
  deleteUser: (userId) =>
    apiRequest(`/delete_user.php`, {
      method: 'POST',
      body: JSON.stringify({ userId }),
    }),
};

// Chat API
export const chatAPI = {
  getMessages: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return apiRequest(`/get_messages.php${query ? `?${query}` : ''}`);
  },
  
  sendMessage: (messageData) => 
    apiRequest('/send_message.php', {
      method: 'POST',
      body: JSON.stringify(messageData),
    }),
  
  getConversations: () => apiRequest('/get_conversations.php'),
};

// Notifications API
export const notificationsAPI = {
  getNotifications: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return apiRequest(`/get_notifications.php${query ? `?${query}` : ''}`);
  },

  markAsRead: (payload) =>
    apiRequest(`/mark_read.php`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  createNotification: (data) =>
    apiRequest('/create_notifications.php', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
};


// Logs API (Admin only)
export const logsAPI = {
  getLogs: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return apiRequest(`/logs/get_logs.php${query ? `?${query}` : ''}`);
  },
};


// System API (Admin only)
export const systemAPI = {
  getSystemMetrics: () => apiRequest('/system/metrics.php'),
  getActivityLogs: () => apiRequest('/system/activity_logs.php'),
};

// Settings API
export const settingsAPI = {
  updateSettings: (settingsData) => 
    apiRequest('/users/update_settings.php', {
      method: 'POST',
      body: JSON.stringify(settingsData),
    }),
  
  getSettings: () => apiRequest('/users/get_settings.php'),
  
  changePassword: (passwordData) => 
    apiRequest('/users/change_password.php', {
      method: 'POST',
      body: JSON.stringify(passwordData),
    }),
};

// Export auth utilities
export { getAuthToken, setAuthToken, clearAuthToken };