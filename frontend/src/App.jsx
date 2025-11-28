import React, { useState, useEffect } from "react";
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/layout/Layout';
import NotificationContainer from './components/NotificationContainer';
import { NotificationProvider } from './context/NotificationContext';
import AdminDashboard from './pages/AdminDashboard';
import ManagerDashboard from './pages/ManagerDashboard';
import ManagerChat from './pages/ManagerChat';
import EmployeeDashboard from './pages/EmployeeDashboard';
import EmployeeChat from './pages/EmployeeChat';
import EmployeeNotifications from './pages/EmployeeNotifications';
import EmployeePerformance from './pages/EmployeePerformance';
import TeamPerformance from './pages/TeamPerformance';
import AssignTasks from './pages/AssignTasks';
import UserManagement from './pages/UserManagement';
import AccessRoles from './pages/AccessRoles';
import ApplicationLogs from './pages/ApplicationLogs';
import GlobalSettings from './pages/GlobalSettings';
import Profile from './pages/Profile';
import Settings from './pages/Settings';
import Login from './pages/Login';
import LandingPage from './pages/LandingPage';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import ManagerNotifications from './pages/ManagerNotifications';

function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isDark, setIsDark] = useState(false);
  const [currentPath, setCurrentPath] = useState('/');
  const [showLanding, setShowLanding] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  // Theme object
  const theme = {
    background: isDark ? '#1a202c' : '#ffffff',
    color: isDark ? '#ffffff' : '#000000'
  };

  // Check for saved user session on mount
  useEffect(() => {
    const savedToken = localStorage.getItem('token');
    const savedUser = localStorage.getItem('user');

    if (savedToken && savedUser) {
      try {
        const parsedUser = JSON.parse(savedUser);
        setUser(parsedUser);
        setCurrentPath(`/${parsedUser.role}`);
        setShowLanding(false);
      } catch (error) {
        console.error('Error parsing saved user:', error);
        localStorage.removeItem('token');
        localStorage.removeItem('user');
      }
    } else {
      setShowLanding(true);
    }
    setLoading(false);
  }, []);

  // Login handler
  const handleLogin = (userData) => {
    setUser(userData);
    setCurrentPath(`/${userData.role}`);
    setShowLanding(false);
  };

  // Logout handler
  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
    setCurrentPath('/');
    setShowLanding(true);
  };

  // Navigation handler
  const handleNavigation = (path) => {
    setCurrentPath(path);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  const renderDashboard = () => {
    // Common pages for all roles
    if (currentPath === '/profile') return <Profile user={user} theme={theme} />;
    if (currentPath === '/settings') return <Settings isDark={isDark} setIsDark={setIsDark} theme={theme} currentTheme={isDark ? 'dark' : 'light'} />;
    
    switch (user.role) {
      case 'admin':
        if (currentPath === '/admin/users' || currentPath === '/user-management') return <UserManagement />;
        if (currentPath === '/admin/roles') return <AccessRoles />;
        if (currentPath === '/admin/logs') return <ApplicationLogs />;
        if (currentPath === '/admin/settings') return <GlobalSettings />;
        return <AdminDashboard />;
        case 'manager':
          if (currentPath === '/manager/chat') return <ManagerChat />;
          if (currentPath === '/manager/performance') return <TeamPerformance />;
          if (currentPath === '/manager/tasks') return <AssignTasks />;
          if (currentPath === '/manager/notifications') return <ManagerNotifications />; // ← ADD THIS
          if (currentPath === '/user-management' || currentPath === '/manager/users') return <UserManagement />;
          return <ManagerDashboard onNavigate={handleNavigation} />;
        
      case 'employee':
      default:
        if (currentPath === '/employee/chat') return <EmployeeChat />;
        if (currentPath === '/employee/notifications') return <EmployeeNotifications />;
        if (currentPath === '/employee/performance') return <EmployeePerformance />;
        return <EmployeeDashboard onNavigate={handleNavigation} theme={theme} />;
    }
  };

  return (
    <NotificationProvider>
      <Router>
        <div className={isDark ? 'dark' : ''} style={{ backgroundColor: theme.background, color: theme.color, minHeight: '100vh' }}>
          <NotificationContainer />
          <Routes>
            {/* Public routes */}
            <Route path="/" element={
              !user ? (
                showLanding ? (
                  <LandingPage 
                    onGetStarted={() => setShowLanding(false)}
                    isDark={isDark}
                    setIsDark={setIsDark}
                  />
                ) : (
                  <Login onLogin={handleLogin} onBackToLanding={() => setShowLanding(true)} />
                )
              ) : (
                <Navigate to={`/${user.role}`} replace />
              )
            } />
            <Route path="/login" element={
              !user ? (
                <Login onLogin={handleLogin} onBackToLanding={() => setShowLanding(true)} />
              ) : (
                <Navigate to={`/${user.role}`} replace />
              )
            } />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            
            {/* Protected routes */}
            <Route path="/*" element={
              user ? (
                <Layout 
                  unreadCount={unreadCount}
                  userRole={user.role} 
                  userName={user.name}
                  currentPath={currentPath}
                  onNavigate={handleNavigation}
                  onLogout={handleLogout}
                  theme={theme}
                
                >
                  {renderDashboard()}
                </Layout>
              ) : (
                <Navigate to="/" replace />
              )
            } />
          </Routes>
        </div>
      </Router>
    </NotificationProvider>
  );
}

export default App;