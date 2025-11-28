import { useState } from 'react';
import { 
  BarChart3, Users, Settings, Bell, MessageSquare, 
  CheckSquare, TrendingUp, Shield, Activity, FileText, X 
} from 'lucide-react';

export default function Sidebar({
  userRole = 'employee',
  currentPath = '/',
  onNavigate,
  isMobileOpen,
  setIsMobileOpen,
  unreadCount = 0, // make sure parent passes this
}) {
  const [isExpanded, setIsExpanded] = useState(false);

  // Build role menus here so we can use unreadCount prop
  const roleMenus = {
    admin: [
      { icon: Activity, label: 'System Health', path: '/admin' },
      { icon: Users, label: 'User Management', path: '/admin/users' },
      { icon: Shield, label: 'Access Roles', path: '/admin/roles' },
      { icon: FileText, label: 'Application Logs', path: '/admin/logs' },
      { icon: Settings, label: 'Global Settings', path: '/admin/settings' },
    ],
    manager: [
      { icon: BarChart3, label: 'Team Dashboard', path: '/manager' },
      { icon: Users, label: 'Employees', path: '/user-management' },
      { icon: CheckSquare, label: 'Assign Tasks', path: '/manager/tasks' },
      { icon: TrendingUp, label: 'Team Performance', path: '/manager/performance' },
      { icon: MessageSquare, label: 'Chat', path: '/manager/chat' },
      {
        icon: Bell,
        label: 'Notifications',
        path: '/manager/notifications',
        badge: unreadCount > 0 ? unreadCount : null
      }
    ],
    employee: [
      { icon: CheckSquare, label: 'My Tasks', path: '/employee' },
      { icon: TrendingUp, label: 'My Performance', path: '/employee/performance' },
      { icon: MessageSquare, label: 'Chat', path: '/employee/chat' },
      { icon: Bell, label: 'Notifications', path: '/employee/notifications' },
    ],
  };

  const menuItems = roleMenus[userRole] || roleMenus.employee;

  return (
    <>
      {/* Mobile Overlay */}
      {isMobileOpen && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-50 z-40 lg:hidden"
          onClick={() => setIsMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <div 
        className={`bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700 transition-all duration-300 fixed lg:relative z-50 h-full ${
          isMobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        } ${isExpanded ? 'w-64' : 'w-16 lg:w-16'}`}
        onMouseEnter={() => setIsExpanded(true)}
        onMouseLeave={() => setIsExpanded(false)}
      >
        <div className="p-4">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
              <BarChart3 className="w-5 h-5 text-white" />
            </div>
            {isExpanded && (
              <span className="font-semibold text-gray-900 dark:text-white">TaskManager</span>
            )}
          </div>
        </div>

        <nav className="mt-8">
          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentPath === item.path;

            return (
              <button
                key={item.path}
                onClick={() => {
                  onNavigate && onNavigate(item.path);
                  // close mobile menu on nav
                  if (isMobileOpen) setIsMobileOpen(false);
                }}
                className={`w-full flex items-center px-4 py-3 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-primary/10 text-primary border-r-2 border-primary'
                    : 'text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 hover:text-gray-900 dark:hover:text-white'
                }`}
              >
                <div className="relative flex items-center">
                  <Icon className="w-5 h-5" />
                  {/* show badge when collapsed as a tiny dot on the icon */}
                  {item.badge && !isExpanded && (
                    <span className="absolute -top-1 -right-3 bg-red-500 text-white text-[10px] rounded-full w-5 h-5 flex items-center justify-center font-bold">
                      {item.badge > 9 ? '9+' : item.badge}
                    </span>
                  )}
                </div>

                {isExpanded && (
                  <div className="ml-3 flex-1 flex items-center justify-between">
                    <span>{item.label}</span>
                    {/* badge on expanded view */}
                    {item.badge && (
                      <span className="ml-2 bg-red-500 text-white text-xs rounded-full px-2 py-0.5">
                        {item.badge > 9 ? '9+' : item.badge}
                      </span>
                    )}
                  </div>
                )}
              </button>
            );
          })}
        </nav>

        {/* Mobile Close Button */}
        <button
          onClick={() => setIsMobileOpen(false)}
          className="lg:hidden absolute top-4 right-4 p-2 text-gray-400 hover:text-gray-600"
        >
          <X className="w-5 h-5" />
        </button>
      </div>
    </>
  );
}
