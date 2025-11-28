import { useState, useEffect, useRef } from 'react';
import { Send, MessageSquare, Search } from 'lucide-react';
import Card, { CardHeader, CardContent, CardTitle } from '../components/ui/Card';
import Button from '../components/ui/Button';
import { chatAPI, authAPI, teamAPI } from '../utils/api';

export default function ManagerChat() {
  const [messages, setMessages] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [employees, setEmployees] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const messagesEndRef = useRef(null);
  const pollingInterval = useRef(null);

  // Load current user and available employees
  useEffect(() => {
    const loadInitialData = async () => {
      try {
        setLoading(true);
        
        // Get current user
        const userResponse = await authAPI.getCurrentUser();
        if (userResponse.success) {
          setCurrentUser(userResponse.data);
        }
        
        // Get all employees to chat with
        const employeesResponse = await teamAPI.getEmployees();
        if (employeesResponse.success) {
          setEmployees(employeesResponse.data);
        }
        
        // Load conversations
        await loadConversations();
        
      } catch (error) {
        console.error('Failed to load initial data:', error);
      } finally {
        setLoading(false);
      }
    };

    loadInitialData();
  }, []);

  // Load conversations list
  const loadConversations = async () => {
    try {
      const response = await chatAPI.getConversations();
      console.log('Conversations Response:', response);
      if (response.success) {
        console.log('Setting conversations:', response.data);
        setConversations(response.data || []);
      }
    } catch (error) {
      console.error('Failed to load conversations:', error);
    }
  };

  // Load messages for selected user
  useEffect(() => {
    if (selectedUser) {
      loadMessages();
      
      // Poll for new messages every 3 seconds
      pollingInterval.current = setInterval(loadMessages, 3000);
      
      return () => {
        if (pollingInterval.current) {
          clearInterval(pollingInterval.current);
        }
      };
    }
  }, [selectedUser]);

  const loadMessages = async () => {
    if (!selectedUser) return;
    
    try {
      const response = await chatAPI.getMessages({ chat_with: selectedUser.id });
      if (response.success) {
        setMessages(response.data || []);
      }
    } catch (error) {
      console.error('Failed to load messages:', error);
    }
  };

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = async () => {
    if (!newMessage.trim() || !selectedUser) return;

    try {
      setSending(true);
      
      const response = await chatAPI.sendMessage({ 
        receiver_id: selectedUser.id,
        message: newMessage.trim()
      });
      
      if (response.success) {
        setMessages(prev => [...prev, response.data]);
        setNewMessage('');
        
        // Refresh conversations to update last message
        await loadConversations();
      }
    } catch (error) {
      console.error('Failed to send message:', error);
      alert('Failed to send message: ' + error.message);
    } finally {
      setSending(false);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const formatTime = (timestamp) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffMins < 1440) return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  // Filter employees based on search
  const filteredEmployees = employees.filter(emp => 
    emp.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    emp.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Combine conversations and all employees
  const displayList = filteredEmployees.map(emp => {
    // Find conversation for this employee
    const conversation = conversations.find(c => {
      const match = Number(c.user_id) === Number(emp.id);
      console.log(`Comparing conversation user_id ${c.user_id} (${typeof c.user_id}) with employee id ${emp.id} (${typeof emp.id}) = ${match}`);
      return match;
    });
    
    console.log(`Employee ${emp.name} (ID: ${emp.id}):`, conversation);
    
    return {
      ...emp,
      last_message: conversation?.last_message || null,
      last_message_time: conversation?.last_message_time || null,
      unread_count: conversation?.unread_count || 0
    };
  }).sort((a, b) => {
    // Sort by last message time (most recent first), then alphabetically
    if (a.last_message_time && b.last_message_time) {
      return new Date(b.last_message_time) - new Date(a.last_message_time);
    }
    if (a.last_message_time) return -1;
    if (b.last_message_time) return 1;
    return a.name.localeCompare(b.name);
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600 dark:text-gray-300">Loading chat...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900 dark:text-white">Team Chat</h1>
        <p className="text-gray-600 dark:text-gray-300 mt-1">Communicate with your team members</p>
      </div>

      <div className="grid grid-cols-12 gap-6">
        {/* Conversations Sidebar */}
        <div className="col-span-12 lg:col-span-4">
          <Card>
            <CardHeader>
              <CardTitle>Team Members</CardTitle>
              <div className="mt-3 relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search employees..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent text-sm dark:bg-gray-700 dark:text-white"
                />
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-2 max-h-[500px] overflow-y-auto">
                {displayList.length === 0 ? (
                  <p className="text-sm text-gray-500 dark:text-gray-400 text-center py-8">
                    {searchTerm ? 'No employees found' : 'No employees available'}
                  </p>
                ) : (
                  displayList.map((employee) => {
                    const isSelected = selectedUser?.id === employee.id;
                    
                    return (
                      <button
                        key={employee.id}
                        onClick={() => setSelectedUser(employee)}
                        className={`w-full text-left p-3 rounded-lg transition-colors ${
                          isSelected
                            ? 'bg-primary text-white'
                            : 'bg-gray-50 dark:bg-gray-700 hover:bg-gray-100 dark:hover:bg-gray-600'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-3 flex-1 min-w-0">
                            <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${
                              isSelected ? 'bg-white text-primary' : 'bg-primary text-white'
                            }`}>
                              {employee.name.charAt(0).toUpperCase()}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className={`font-medium truncate ${isSelected ? 'text-white' : 'text-gray-900 dark:text-white'}`}>
                                {employee.name}
                              </p>
                              <p className={`text-sm truncate ${isSelected ? 'text-white opacity-90' : 'text-gray-500 dark:text-gray-400'}`}>
                                {employee.last_message || 'No messages yet'}
                              </p>
                            </div>
                          </div>
                          {employee.unread_count > 0 && (
                            <span className="bg-red-500 text-white text-xs rounded-full px-2 py-1 flex-shrink-0">
                              {employee.unread_count}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Chat Area */}
        <div className="col-span-12 lg:col-span-8">
          <Card className="h-[600px] flex flex-col">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  {selectedUser ? (
                    <>
                      <div className="w-10 h-10 rounded-full bg-primary text-white flex items-center justify-center">
                        {selectedUser.name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <CardTitle>{selectedUser.name}</CardTitle>
                        <p className="text-sm text-gray-500 dark:text-gray-400">{selectedUser.email}</p>
                      </div>
                    </>
                  ) : (
                    <CardTitle>Select a team member</CardTitle>
                  )}
                </div>
              </div>
            </CardHeader>
            
            <CardContent className="flex-1 flex flex-col overflow-hidden">
              {!selectedUser ? (
                <div className="flex-1 flex items-center justify-center">
                  <div className="text-center text-gray-500 dark:text-gray-400">
                    <MessageSquare className="w-16 h-16 mx-auto mb-4 opacity-50" />
                    <p>Select a team member to start chatting</p>
                  </div>
                </div>
              ) : (
                <>
                  {/* Messages */}
                  <div className="flex-1 overflow-y-auto space-y-4 mb-4">
                    {messages.length === 0 ? (
                      <div className="flex items-center justify-center h-full">
                        <p className="text-gray-500 dark:text-gray-400">No messages yet. Start the conversation!</p>
                      </div>
                    ) : (
                      messages.map((msg) => {
                        const isOwnMessage = currentUser && msg.sender_id === currentUser.id;
                        return (
                          <div key={msg.id} className={`flex ${isOwnMessage ? 'justify-end' : 'justify-start'}`}>
                            <div className={`max-w-xs lg:max-w-md px-4 py-2 rounded-lg ${
                              isOwnMessage 
                                ? 'bg-primary text-white' 
                                : 'bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-white'
                            }`}>
                              {!isOwnMessage && (
                                <p className="text-xs font-medium mb-1 opacity-75">{msg.sender_name}</p>
                              )}
                              <p className="text-sm whitespace-pre-wrap break-words">{msg.message}</p>
                              <div className="text-xs opacity-75 mt-1">
                                <p>{formatTime(msg.created_at)}</p>
                                <p className="text-[10px]">
                                  {new Date(msg.created_at).toLocaleString('en-US', { 
                                   hour: 'numeric',
                                    minute: '2-digit',
                                    hour12: true,
                                    day: 'numeric',
                                     month: 'short',
                                    year: 'numeric',
                                    
                                    
                                  })}
                                </p>
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                    <div ref={messagesEndRef} />
                  </div>

                  {/* Message Input */}
                  <div className="flex space-x-2 pt-4 border-t border-gray-200 dark:border-gray-700">
                    <textarea
                      value={newMessage}
                      onChange={(e) => setNewMessage(e.target.value)}
                      onKeyPress={handleKeyPress}
                      placeholder="Type a message..."
                      rows="2"
                      disabled={sending}
                      className="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent resize-none dark:bg-gray-700 dark:text-white"
                    />
                    <Button 
                      onClick={sendMessage} 
                      disabled={sending || !newMessage.trim()}
                      className="self-end"
                    >
                      <Send className="w-4 h-4" />
                    </Button>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}