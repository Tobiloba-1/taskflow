import { useState, useEffect } from 'react';
import { Bell } from 'lucide-react';

export default function NotificationBell({ userId, onNavigate }) {
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState([]);
  const [showDropdown, setShowDropdown] = useState(false);

  useEffect(() => {
    loadNotifications();
    const interval = setInterval(loadNotifications, 30000); // refresh every 30s
    return () => clearInterval(interval);
  }, []);

  const loadNotifications = async () => {
    try {
      const res = await fetch(
        `http://localhost/task-manager/backend/get_notifications.php?user_id=${userId}`
      );
      const data = await res.json();

      if (data.success) {
        setNotifications(data.notifications.slice(0, 5));
        setUnreadCount(data.unread_count);
      }
    } catch (error) {
      console.error("Failed to load notifications:", error);
    }
  };

  const handleMarkAsRead = async (id) => {
    try {
      await fetch(
        `http://localhost/task-manager/api/mark_notification_read.php?id=${id}`,
        { method: "POST" }
      );

      loadNotifications();
    } catch (error) {
      console.error("Failed to mark notification as read:", error);
    }
  };

  const getTimeAgo = (timestamp) => {
    const seconds = Math.floor((new Date() - new Date(timestamp)) / 1000);
    if (seconds < 60) return "Just now";
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
    return `${Math.floor(seconds / 86400)}d ago`;
  };

  return (
    <div className="relative">
      <button
        onClick={() => setShowDropdown(!showDropdown)}
        className="relative p-2 text-gray-600 dark:text-gray-300 
                   hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg"
      >
        <Bell className="w-5 h-5" />

        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 
                           bg-red-500 text-white text-xs rounded-full 
                           w-5 h-5 flex items-center justify-center font-bold">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {showDropdown && (
        <>
          <div
            className="fixed inset-0 z-10"
            onClick={() => setShowDropdown(false)}
          />

          <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-gray-800 
                          rounded-lg shadow-xl border border-gray-200 
                          dark:border-gray-700 z-20">

            <div className="p-4 border-b border-gray-200 dark:border-gray-700">
              <h3 className="font-semibold text-gray-900 dark:text-white">
                Notifications
              </h3>
            </div>

            <div className="max-h-96 overflow-y-auto">
              {notifications.length === 0 ? (
                <div className="p-8 text-center text-gray-500">
                  <Bell className="w-12 h-12 mx-auto mb-2 opacity-30" />
                  <p>No notifications</p>
                </div>
              ) : (
                notifications.map((notif) => (
                  <div
                    key={notif.id}
                    onClick={() => {
                      if (!notif.is_read) handleMarkAsRead(notif.id);
                    }}
                    className={`p-4 border-b border-gray-100 
                                dark:border-gray-700 cursor-pointer 
                                hover:bg-gray-50 dark:hover:bg-gray-700
                                ${
                                  !notif.is_read
                                    ? "bg-blue-50 dark:bg-blue-900/20"
                                    : ""
                                }`}
                  >
                    <div className="flex justify-between items-start gap-2">
                      <div className="flex-1">
                        <p className="font-medium text-sm text-gray-900 dark:text-white">
                          {notif.title}
                        </p>
                        <p className="text-sm text-gray-600 dark:text-gray-300 mt-1">
                          {notif.message}
                        </p>
                        <p className="text-xs text-gray-500 mt-1">
                          {getTimeAgo(notif.created_at)}
                        </p>
                      </div>

                      {!notif.is_read && (
                        <div className="w-2 h-2 bg-blue-600 rounded-full mt-1" />
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>

            {notifications.length > 0 && (
              <div className="p-2 border-t border-gray-200 dark:border-gray-700">
                <button
                  onClick={() => {
                    setShowDropdown(false);
                    onNavigate?.("/notifications");
                  }}
                  className="w-full text-center text-sm text-blue-600 
                             py-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-md"
                >
                  View All
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
