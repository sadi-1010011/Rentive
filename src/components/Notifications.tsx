import React, { useState } from 'react';
import { 
  Bell, 
  CheckCircle2, 
  AlertTriangle, 
  Info, 
  Package, 
  Clock, 
  Check, 
  ChevronLeft
} from 'lucide-react';

interface Notification {
  id: string;
  title: string;
  message: string;
  timestamp: string;
  isRead: boolean;
  type: 'info' | 'success' | 'warning' | 'alert';
}

const MOCK_NOTIFICATIONS: Notification[] = [
  {
    id: 'notif-1',
    title: 'Booking Confirmed',
    message: 'Marcus Chen has confirmed booking for PlayStation 5 Console.',
    timestamp: '2 mins ago',
    isRead: false,
    type: 'success'
  },
  {
    id: 'notif-2',
    title: 'Low Stock Alert',
    message: 'Gaming Monitor inventory is running low (2 left).',
    timestamp: '1 hour ago',
    isRead: false,
    type: 'warning'
  },
  {
    id: 'notif-3',
    title: 'Overdue Return',
    message: 'Elena Rodriguez has an overdue return for DualSense Controller.',
    timestamp: '3 hours ago',
    isRead: false,
    type: 'alert'
  },
  {
    id: 'notif-4',
    title: 'System Update',
    message: 'Rentive platform successfully updated to version 2.4.1.',
    timestamp: 'Yesterday',
    isRead: true,
    type: 'info'
  },
  {
    id: 'notif-5',
    title: 'Payment Received',
    message: '₹4,500 payment received from David Wilson.',
    timestamp: 'Yesterday',
    isRead: true,
    type: 'success'
  }
];

export default function Notifications({ onBack }: { onBack: () => void }) {
  const [notifications, setNotifications] = useState<Notification[]>(MOCK_NOTIFICATIONS);
  const [filter, setFilter] = useState<'All' | 'Unread'>('All');

  const unreadCount = notifications.filter(n => !n.isRead).length;

  const handleMarkAllAsRead = () => {
    setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
  };

  const handleNotificationClick = (id: string) => {
    setNotifications(prev => prev.map(n => 
      n.id === id ? { ...n, isRead: true } : n
    ));
  };

  const filteredNotifications = notifications.filter(n => {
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

  return (
    <div className="space-y-6 pb-24 md:pb-6 animate-fadeIn">
      {/* Header section */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button 
            onClick={onBack}
            className="md:hidden p-2 -ml-2 rounded-full hover:bg-[#efeeeb] transition-colors"
          >
            <ChevronLeft className="w-6 h-6 text-[#1a1c1a]" />
          </button>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-[#1a1c1a]">Notifications</h1>
              {unreadCount > 0 && (
                <span className="px-2.5 py-0.5 bg-red-100 text-red-600 rounded-full text-xs font-bold shadow-sm">
                  {unreadCount} New
                </span>
              )}
            </div>
            <p className="text-sm text-[#5f5e5e] mt-1">Stay updated with your latest business activity.</p>
          </div>
        </div>
        
        <div className="flex items-center justify-between md:justify-end gap-3">
          {/* Filters */}
          <div className="flex bg-[#efeeeb] p-1 rounded-xl">
            {['All', 'Unread'].map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f as any)}
                className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${
                  filter === f
                    ? 'bg-white text-[#735c00] shadow-sm'
                    : 'text-[#5f5e5e] hover:text-[#1a1c1a]'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
          
          <button 
            onClick={handleMarkAllAsRead}
            disabled={unreadCount === 0}
            className={`p-2 rounded-xl border transition-all flex items-center justify-center gap-2 ${
              unreadCount > 0 
                ? 'border-[#d0c5af] text-[#735c00] hover:bg-[#fff8e7] bg-white shadow-sm' 
                : 'border-transparent text-gray-400 bg-gray-50 cursor-not-allowed'
            }`}
            title="Mark all as read"
          >
            <Check className="w-5 h-5" />
            <span className="hidden md:inline text-sm font-bold pr-2">Mark all read</span>
          </button>
        </div>
      </div>

      {/* Notifications List */}
      <div className="bg-white rounded-2xl border border-[#efeeeb] shadow-sm overflow-hidden min-h-[400px]">
        {filteredNotifications.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-[400px] text-center px-4">
            <div className="w-16 h-16 bg-[#faf9f6] rounded-full flex items-center justify-center mb-4 border border-[#efeeeb]">
              <Bell className="w-8 h-8 text-gray-300" />
            </div>
            <h3 className="text-lg font-bold text-[#1a1c1a]">All Caught Up!</h3>
            <p className="text-sm text-[#5f5e5e] mt-2 max-w-xs">You have no {filter.toLowerCase()} notifications at the moment.</p>
          </div>
        ) : (
          <div className="divide-y divide-[#efeeeb]">
            {filteredNotifications.map((notif) => (
              <div 
                key={notif.id} 
                onClick={() => handleNotificationClick(notif.id)}
                className={`p-5 flex gap-4 transition-colors cursor-pointer relative ${
                  notif.isRead ? 'hover:bg-gray-50' : 'bg-[#fff8e7]/30 hover:bg-[#fff8e7]/60'
                }`}
              >
                {!notif.isRead && (
                  <div className="absolute left-0 top-0 bottom-0 w-1 bg-[#735c00]" />
                )}
                
                <div className={`w-12 h-12 rounded-full flex items-center justify-center shrink-0 ${getBgColor(notif.type)}`}>
                  {getIcon(notif.type)}
                </div>
                
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <h4 className={`text-sm font-bold truncate ${notif.isRead ? 'text-[#1a1c1a]' : 'text-[#735c00]'}`}>
                      {notif.title}
                    </h4>
                    <span className="text-[10px] uppercase font-bold tracking-wider text-gray-400 whitespace-nowrap flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {notif.timestamp}
                    </span>
                  </div>
                  <p className="text-sm text-[#5f5e5e] leading-relaxed pr-4">
                    {notif.message}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
