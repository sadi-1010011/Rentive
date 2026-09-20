import React from 'react';
import { 
  Bell, 
  CheckCircle2, 
  AlertTriangle, 
  Info, 
  Package, 
  Check, 
  ChevronLeft,
  ArrowLeft
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';

export default function Notifications() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [filter, setFilter] = React.useState<'All' | 'Unread'>('All');

  const { data: notifications = [], isLoading } = useQuery({
    queryKey: ['notifications'],
    queryFn: async () => {
      const { data } = await api.get('/notifications');
      return data.map((n: any) => ({
        id: n.id,
        title: n.title,
        message: n.message,
        type: n.type,
        time: new Date(n.created_at).toLocaleString(),
        isRead: n.is_read,
        link: n.link
      }));
    }
  });

  const markAsReadMutation = useMutation({
    mutationFn: (id: string) => api.put(`/notifications/${id}/read`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] })
  });

  const unreadCount = notifications.filter((n: any) => !n.isRead).length;

  const handleMarkAllAsRead = () => {
    markAsReadMutation.mutate('all');
  };

  const handleNotificationClick = (id: string, link?: string) => {
    markAsReadMutation.mutate(id);
    if (link) {
      navigate(link);
    }
  };

  const filteredNotifications = notifications.filter((n: any) => {
    if (filter === 'Unread') return !n.isRead;
    return true;
  });

  const getIcon = (type: string) => {
    switch (type) {
      case 'success': return <CheckCircle2 className="w-5 h-5 text-green-600" />;
      case 'warning': return <Package className="w-5 h-5 text-orange-500" />;
      case 'alert': return <AlertTriangle className="w-5 h-5 text-red-500" />;
      case 'info':
      default: return <Info className="w-5 h-5 text-blue-500" />;
    }
  };

  const getBgColor = (type: string) => {
    switch (type) {
      case 'success': return 'bg-green-50';
      case 'warning': return 'bg-orange-50';
      case 'alert': return 'bg-red-50';
      case 'info':
      default: return 'bg-blue-50';
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center p-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#735c00]"></div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6 pb-24 md:pb-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      
      <div className="flex items-center justify-between border-b border-[#f4f3f1] pb-4">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate(-1)} className="p-2 -ml-2 rounded-full hover:bg-gray-100 transition-colors text-gray-500 md:hidden cursor-pointer">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-2xl md:text-3xl font-black text-[#1a1c1a] tracking-tight flex items-center gap-2">
              <Bell className="w-7 h-7 text-[#735c00]" />
              Notifications
            </h1>
            <p className="text-[#a39d91] font-medium text-sm md:text-base">Stay updated with your workspace activities</p>
          </div>
        </div>
        
        {unreadCount > 0 && (
          <button 
            onClick={handleMarkAllAsRead}
            className="text-sm font-bold text-[#735c00] hover:text-[#5a4500] flex items-center gap-1 bg-[#fff8e7] px-3 py-1.5 rounded-full transition-colors cursor-pointer"
          >
            <Check className="w-4 h-4" /> 
            <span className="hidden sm:inline">Mark all read</span>
          </button>
        )}
      </div>

      <div className="flex gap-2 mb-4">
        <button 
          onClick={() => setFilter('All')}
          className={`px-4 py-2 rounded-full text-sm font-bold transition-colors cursor-pointer ${filter === 'All' ? 'bg-[#1a1c1a] text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
        >
          All
        </button>
        <button 
          onClick={() => setFilter('Unread')}
          className={`px-4 py-2 rounded-full text-sm font-bold transition-colors flex items-center gap-2 cursor-pointer ${filter === 'Unread' ? 'bg-[#1a1c1a] text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
        >
          Unread
          {unreadCount > 0 && (
            <span className={`px-1.5 py-0.5 rounded-full text-[10px] ${filter === 'Unread' ? 'bg-[#735c00] text-white' : 'bg-[#735c00] text-white'}`}>
              {unreadCount}
            </span>
          )}
        </button>
      </div>

      <div className="space-y-3">
        {filteredNotifications.length === 0 ? (
          <div className="text-center py-12 bg-gray-50 rounded-2xl border border-dashed border-gray-200">
            <Bell className="w-12 h-12 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-500 font-medium">You're all caught up!</p>
            <p className="text-sm text-gray-400">No new notifications at this time.</p>
          </div>
        ) : (
          filteredNotifications.map((notification: any) => (
            <div 
              key={notification.id}
              onClick={() => handleNotificationClick(notification.id, notification.link)}
              className={`p-4 rounded-xl border transition-all cursor-pointer flex gap-4 ${
                notification.isRead 
                  ? 'bg-white border-gray-100 hover:border-gray-200 opacity-70' 
                  : 'bg-white border-[#d0c5af] hover:border-[#735c00] shadow-sm'
              }`}
            >
              <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${getBgColor(notification.type)}`}>
                {getIcon(notification.type)}
              </div>
              
              <div className="flex-1">
                <div className="flex justify-between items-start mb-1">
                  <h3 className={`text-sm font-bold ${notification.isRead ? 'text-gray-700' : 'text-[#1a1c1a]'}`}>
                    {notification.title}
                  </h3>
                  <span className="text-xs text-gray-400 whitespace-nowrap ml-2">
                    {notification.time}
                  </span>
                </div>
                <p className={`text-sm ${notification.isRead ? 'text-gray-500' : 'text-[#4d4635]'}`}>
                  {notification.message}
                </p>
              </div>
              
              {!notification.isRead && (
                <div className="w-2.5 h-2.5 rounded-full bg-[#735c00] mt-2 shrink-0"></div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
