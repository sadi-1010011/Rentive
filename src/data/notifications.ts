export interface Notification {
  id: string;
  title: string;
  message: string;
  timestamp: string;
  isRead: boolean;
  type: 'info' | 'success' | 'warning' | 'alert';
}

export const MOCK_NOTIFICATIONS: Notification[] = [
  {
    id: 'notif-1',
    title: 'Booking Confirmed',
    message: 'Marcus Chen has confirmed booking for PlayStation 5 Console.',
    timestamp: '2 mins ago',
    isRead: false,
    type: 'success',
  },
  {
    id: 'notif-2',
    title: 'Low Stock Alert',
    message: 'Gaming Monitor inventory is running low (2 left).',
    timestamp: '1 hour ago',
    isRead: false,
    type: 'warning',
  },
  {
    id: 'notif-3',
    title: 'Overdue Return',
    message: 'Elena Rodriguez has an overdue return for DualSense Controller.',
    timestamp: '3 hours ago',
    isRead: false,
    type: 'alert',
  },
  {
    id: 'notif-4',
    title: 'System Update',
    message: 'Rentive platform successfully updated to version 2.4.1.',
    timestamp: 'Yesterday',
    isRead: true,
    type: 'info',
  },
  {
    id: 'notif-5',
    title: 'Payment Received',
    message: '₹4,500 payment received from David Wilson.',
    timestamp: 'Yesterday',
    isRead: true,
    type: 'success',
  },
];
