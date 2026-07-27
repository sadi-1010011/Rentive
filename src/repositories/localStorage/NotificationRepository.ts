import type { AppNotification } from '@/types';
import type { INotificationRepository } from '@/repositories/interfaces';
import { LocalStorageBase } from './BaseRepository';
import { STORAGE_KEYS } from '@/constants';

export class NotificationRepository
  extends LocalStorageBase<AppNotification>
  implements INotificationRepository
{
  constructor() {
    super(STORAGE_KEYS.NOTIFICATIONS);
  }

  markAsRead(id: string): void {
    this.update(id, { read: true });
  }

  markAllAsRead(): void {
    const all = this.readAll().map((n) => ({ ...n, read: true }));
    this.writeAll(all);
  }

  getUnreadCount(): number {
    return this.readAll().filter((n) => !n.read).length;
  }
}
