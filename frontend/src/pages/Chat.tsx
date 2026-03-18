import { useState, useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  Send,
  MessageCircle,
  Users,
  Search,
  Clock,
  Check,
  CheckCheck,
  Shield,
} from 'lucide-react';
import { chatAPI } from '@/lib/api';
import { useAuthStore, UserRole } from '@/stores/authStore';

export default function Chat() {
  const { user } = useAuthStore();
  const isMasterAdmin = user?.role === UserRole.MASTER_ADMIN;
  const isSuperAdmin = user?.role === UserRole.SUPER_ADMIN;
  const isAdminUser = isMasterAdmin || isSuperAdmin;
  
  // Admin users only have direct messages, no branch chat
  const [activeTab, setActiveTab] = useState<'branch' | 'direct'>(isAdminUser ? 'direct' : 'branch');
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [message, setMessage] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();

  // Get branch messages (disabled for admin users)
  const { data: branchMessages = [], isLoading: loadingBranch } = useQuery({
    queryKey: ['chat-branch'],
    queryFn: async () => {
      const response = await chatAPI.getBranchMessages(100);
      return response.data;
    },
    refetchInterval: 5000,
    enabled: activeTab === 'branch' && !isAdminUser,
  });

  // Get direct messages with selected user
  const { data: directMessages = [], isLoading: loadingDirect } = useQuery({
    queryKey: ['chat-direct', selectedUser?.id],
    queryFn: async () => {
      const response = await chatAPI.getDirectMessages(selectedUser.id, 100);
      return response.data;
    },
    refetchInterval: 5000,
    enabled: (activeTab === 'direct' || isAdminUser) && !!selectedUser,
  });

  // Get users for direct messaging (filtered by role on backend)
  const { data: users = [] } = useQuery({
    queryKey: ['messagable-users'],
    queryFn: async () => {
      const response = await chatAPI.getMessagableUsers();
      return response.data;
    },
  });

  // Mark messages as read mutation
  const markAsReadMutation = useMutation({
    mutationFn: (messageIds: string[]) => chatAPI.markAsRead(messageIds),
    onSuccess: () => {
      // Refresh unread count in header after marking messages as read
      queryClient.invalidateQueries({ queryKey: ['chat-unread-count'] });
    },
  });

  // Mark messages as read when viewing a conversation
  useEffect(() => {
    const messagesToMark = activeTab === 'branch' ? branchMessages : directMessages;
    if (messagesToMark.length > 0) {
      const unreadMessageIds = messagesToMark
        .filter((msg: any) => msg.senderId !== user?.id && (!msg.readBy || !msg.readBy.includes(user?.id)))
        .map((msg: any) => msg.id);
      
      if (unreadMessageIds.length > 0) {
        markAsReadMutation.mutate(unreadMessageIds);
      }
    }
  }, [branchMessages, directMessages, activeTab, user?.id]);

  // Send branch message
  const sendBranchMutation = useMutation({
    mutationFn: (msg: string) => chatAPI.sendBranchMessage(msg),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['chat-branch'] });
      setMessage('');
    },
  });

  // Send direct message
  const sendDirectMutation = useMutation({
    mutationFn: ({ userId, msg }: { userId: string; msg: string }) =>
      chatAPI.sendDirectMessage(userId, msg),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['chat-direct', selectedUser?.id] });
      setMessage('');
    },
  });

  // Scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [branchMessages, directMessages]);

  const handleSend = () => {
    if (!message.trim()) return;
    
    if (activeTab === 'branch' && !isAdminUser) {
      sendBranchMutation.mutate(message);
    } else if (selectedUser) {
      sendDirectMutation.mutate({ userId: selectedUser.id, msg: message });
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const messages = activeTab === 'branch' ? branchMessages : directMessages;
  const isLoading = activeTab === 'branch' ? loadingBranch : loadingDirect;

  // Separate users into branch members and super admins for better organization
  const branchMembers = users.filter((u: any) => 
    u.role !== 'super_admin' && u.role !== 'master_admin' &&
    u.name?.toLowerCase().includes(searchTerm.toLowerCase())
  );
  const superAdmins = users.filter((u: any) => 
    u.role === 'super_admin' &&
    u.name?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // For admin users, show all filtered users
  const filteredUsers = isAdminUser 
    ? users.filter((u: any) => u.name?.toLowerCase().includes(searchTerm.toLowerCase()))
    : [...branchMembers, ...superAdmins];

  const formatTime = (date: string) => {
    const d = new Date(date);
    const now = new Date();
    const isToday = d.toDateString() === now.toDateString();
    
    if (isToday) {
      return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    }
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className="h-[calc(100vh-120px)] flex flex-col">
      <div className="mb-4">
        <h1 className="text-2xl font-bold text-dark-900">
          {isMasterAdmin ? 'Admin Communication' : 'Team Chat'}
        </h1>
        <p className="text-dark-600 mt-1">
          {isMasterAdmin 
            ? 'Direct communication with Super Admins' 
            : isSuperAdmin 
            ? 'Communicate with Master Admin and branch team members'
            : 'Chat with your branch team or contact Super Admin for approvals'}
        </p>
      </div>

      <div className="flex-1 flex bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        {/* Sidebar */}
        <div className="w-80 border-r border-gray-200 flex flex-col">
          {/* Tabs - Hide branch tab for admin users */}
          {!isAdminUser ? (
            <div className="flex border-b border-gray-200">
              <button
                onClick={() => setActiveTab('branch')}
                className={`flex-1 px-4 py-3 text-sm font-medium transition-colors ${
                  activeTab === 'branch'
                    ? 'text-primary-600 border-b-2 border-primary-600 bg-primary-50'
                    : 'text-dark-600 hover:bg-gray-50'
                }`}
              >
                <Users className="w-4 h-4 inline-block mr-2" />
                Branch Chat
              </button>
              <button
                onClick={() => setActiveTab('direct')}
                className={`flex-1 px-4 py-3 text-sm font-medium transition-colors ${
                  activeTab === 'direct'
                    ? 'text-primary-600 border-b-2 border-primary-600 bg-primary-50'
                    : 'text-dark-600 hover:bg-gray-50'
                }`}
              >
                <MessageCircle className="w-4 h-4 inline-block mr-2" />
                Direct Messages
              </button>
            </div>
          ) : (
            <div className="px-4 py-3 border-b border-gray-200 bg-gray-50">
              <div className="flex items-center gap-2 text-sm font-medium text-dark-700">
                <Shield className="w-4 h-4 text-primary-600" />
                {isMasterAdmin ? 'Super Admin Contacts' : 'Direct Messages'}
              </div>
            </div>
          )}

          {/* User List for Direct Messages */}
          {(activeTab === 'direct' || isAdminUser) && (
            <div className="flex-1 flex flex-col">
              <div className="p-3 border-b border-gray-200">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-dark-400" />
                  <input
                    type="text"
                    placeholder="Search users..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="input pl-9 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="flex-1 overflow-y-auto">
                {/* For branch-level users: show branch members first, then Super Admins */}
                {!isAdminUser && branchMembers.length > 0 && (
                  <>
                    <div className="px-4 py-2 bg-gray-50 border-b border-gray-100">
                      <p className="text-xs font-semibold text-dark-500 uppercase tracking-wide">
                        Branch Members
                      </p>
                    </div>
                    {branchMembers.map((u: any) => (
                      <button
                        key={u.id}
                        onClick={() => setSelectedUser(u)}
                        className={`w-full flex items-center gap-3 px-4 py-3 hover:bg-gray-50 transition-colors ${
                          selectedUser?.id === u.id ? 'bg-primary-50' : ''
                        }`}
                      >
                        <div className="w-10 h-10 bg-primary-100 rounded-full flex items-center justify-center">
                          <span className="text-sm font-semibold text-primary-700">
                            {u.name?.charAt(0)}
                          </span>
                        </div>
                        <div className="flex-1 text-left">
                          <p className="text-sm font-medium text-dark-900">{u.name}</p>
                          <p className="text-xs text-dark-500 capitalize">{u.role?.replace('_', ' ')}</p>
                        </div>
                      </button>
                    ))}
                  </>
                )}
                
                {/* Super Admins section for branch-level users */}
                {!isAdminUser && superAdmins.length > 0 && (
                  <>
                    <div className="px-4 py-2 bg-blue-50 border-b border-blue-100 border-t border-gray-200">
                      <div className="flex items-center gap-1.5">
                        <Shield className="w-3 h-3 text-blue-600" />
                        <p className="text-xs font-semibold text-blue-700 uppercase tracking-wide">
                          Super Admin (For Approvals)
                        </p>
                      </div>
                    </div>
                    {superAdmins.map((u: any) => (
                      <button
                        key={u.id}
                        onClick={() => setSelectedUser(u)}
                        className={`w-full flex items-center gap-3 px-4 py-3 hover:bg-blue-50 transition-colors ${
                          selectedUser?.id === u.id ? 'bg-blue-100' : ''
                        }`}
                      >
                        <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                          <Shield className="w-5 h-5 text-blue-600" />
                        </div>
                        <div className="flex-1 text-left">
                          <p className="text-sm font-medium text-dark-900">{u.name}</p>
                          <p className="text-xs text-blue-600">Super Admin</p>
                        </div>
                      </button>
                    ))}
                  </>
                )}

                {/* For admin users: show all users in a single list */}
                {isAdminUser && filteredUsers.map((u: any) => (
                  <button
                    key={u.id}
                    onClick={() => setSelectedUser(u)}
                    className={`w-full flex items-center gap-3 px-4 py-3 hover:bg-gray-50 transition-colors ${
                      selectedUser?.id === u.id ? 'bg-primary-50' : ''
                    }`}
                  >
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                      u.role === 'master_admin' ? 'bg-purple-100' : 
                      u.role === 'super_admin' ? 'bg-blue-100' : 'bg-primary-100'
                    }`}>
                      {u.role === 'master_admin' || u.role === 'super_admin' ? (
                        <Shield className={`w-5 h-5 ${u.role === 'master_admin' ? 'text-purple-600' : 'text-blue-600'}`} />
                      ) : (
                        <span className="text-sm font-semibold text-primary-700">
                          {u.name?.charAt(0)}
                        </span>
                      )}
                    </div>
                    <div className="flex-1 text-left">
                      <p className="text-sm font-medium text-dark-900">{u.name}</p>
                      <p className="text-xs text-dark-500 capitalize">{u.role?.replace('_', ' ')}</p>
                    </div>
                  </button>
                ))}

                {/* Empty state */}
                {filteredUsers.length === 0 && (
                  <div className="p-6 text-center text-dark-500">
                    <p className="text-sm">No users found</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Branch Chat Info - Only for non-admin users */}
          {activeTab === 'branch' && !isAdminUser && (
            <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
              <div className="w-16 h-16 bg-primary-100 rounded-full flex items-center justify-center mb-4">
                <Users className="w-8 h-8 text-primary-600" />
              </div>
              <h3 className="font-semibold text-dark-900 mb-2">Branch Team Chat</h3>
              <p className="text-sm text-dark-500">
                All messages here are visible to everyone in your branch. Use this for team announcements, updates, and general discussions.
              </p>
            </div>
          )}
        </div>

        {/* Chat Area */}
        <div className="flex-1 flex flex-col">
          {/* Chat Header */}
          <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
            {activeTab === 'branch' && !isAdminUser ? (
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-primary-100 rounded-full flex items-center justify-center">
                  <Users className="w-5 h-5 text-primary-600" />
                </div>
                <div>
                  <h3 className="font-semibold text-dark-900">Branch Team</h3>
                  <p className="text-xs text-dark-500">{users.length + 1} members</p>
                </div>
              </div>
            ) : selectedUser ? (
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-primary-100 rounded-full flex items-center justify-center">
                  <span className="text-sm font-semibold text-primary-700">
                    {selectedUser.name?.charAt(0)}
                  </span>
                </div>
                <div>
                  <h3 className="font-semibold text-dark-900">{selectedUser.name}</h3>
                  <p className="text-xs text-dark-500">{selectedUser.role}</p>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                {isAdminUser && <Shield className="w-5 h-5 text-primary-600" />}
                <p className="text-dark-500">
                  {isMasterAdmin 
                    ? 'Select a Super Admin to start chatting'
                    : 'Select a user to start chatting'}
                </p>
              </div>
            )}
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {isLoading ? (
              <div className="flex items-center justify-center h-full">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500"></div>
              </div>
            ) : messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-center">
                <MessageCircle className="w-12 h-12 text-gray-300 mb-3" />
                <p className="text-dark-500">No messages yet</p>
                <p className="text-sm text-dark-400">Start the conversation!</p>
              </div>
            ) : (
              <>
                {messages.map((msg: any, index: number) => {
                  const isOwn = msg.senderId === user?.id;
                  const showAvatar = index === 0 || messages[index - 1]?.senderId !== msg.senderId;
                  
                  return (
                    <motion.div
                      key={msg.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className={`flex ${isOwn ? 'justify-end' : 'justify-start'}`}
                    >
                      <div className={`flex items-end gap-2 max-w-[70%] ${isOwn ? 'flex-row-reverse' : ''}`}>
                        {showAvatar && !isOwn && (
                          <div className="w-8 h-8 bg-primary-100 rounded-full flex items-center justify-center flex-shrink-0">
                            <span className="text-xs font-semibold text-primary-700">
                              {msg.sender?.name?.charAt(0) || '?'}
                            </span>
                          </div>
                        )}
                        {!showAvatar && !isOwn && <div className="w-8" />}
                        <div
                          className={`rounded-2xl px-4 py-2 ${
                            isOwn
                              ? 'bg-primary-600 text-white'
                              : 'bg-gray-100 text-dark-900'
                          }`}
                        >
                          {showAvatar && !isOwn && (
                            <p className="text-xs font-medium mb-1 opacity-70">
                              {msg.sender?.name || 'Unknown'}
                            </p>
                          )}
                          <p className="text-sm whitespace-pre-wrap break-words">{msg.message}</p>
                          <div className={`flex items-center gap-1 mt-1 text-xs ${isOwn ? 'text-white/70 justify-end' : 'text-dark-400'}`}>
                            <Clock className="w-3 h-3" />
                            {formatTime(msg.createdAt)}
                            {isOwn && (
                              msg.readBy?.length > 1 ? (
                                <CheckCheck className="w-3 h-3 ml-1" />
                              ) : (
                                <Check className="w-3 h-3 ml-1" />
                              )
                            )}
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
                <div ref={messagesEndRef} />
              </>
            )}
          </div>

          {/* Message Input */}
          {(activeTab === 'branch' || selectedUser) && (
            <div className="p-4 border-t border-gray-200 bg-white">
              <div className="flex items-end gap-3">
                <textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  onKeyDown={handleKeyPress}
                  placeholder="Type your message..."
                  rows={1}
                  className="input flex-1 resize-none min-h-[44px] max-h-32 py-3"
                  style={{ height: 'auto' }}
                />
                <button
                  onClick={handleSend}
                  disabled={!message.trim() || sendBranchMutation.isPending || sendDirectMutation.isPending}
                  className="btn-primary p-3 rounded-xl disabled:opacity-50"
                >
                  <Send className="w-5 h-5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
