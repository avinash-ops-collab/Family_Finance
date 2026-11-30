import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { LocalNotifications } from '@capacitor/local-notifications';
import { StatusBar, Style } from '@capacitor/status-bar';
import type { Reminder } from '../types/finance';

export function isNativeAndroid(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export function getApiUrl(path: string): string {
  const base = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/+$/, '') || '';
  if (base) return `${base}${path}`;
  return path;
}

let shellInitialized = false;

export async function initNativeAndroidShell(onBackPress?: () => boolean): Promise<void> {
  if (shellInitialized || !Capacitor.isNativePlatform()) return;
  shellInitialized = true;

  try {
    await StatusBar.setOverlaysWebView({ overlay: false });
    await StatusBar.setBackgroundColor({ color: '#0A1E3F' });
    await StatusBar.setStyle({ style: Style.Dark });
  } catch {
    // StatusBar plugin unavailable in browser preview
  }

  try {
    await CapApp.addListener('backButton', ({ canGoBack }) => {
      if (onBackPress && onBackPress()) {
        return;
      }
      if (canGoBack) {
        window.history.back();
      } else {
        void CapApp.minimizeApp();
      }
    });
  } catch {
    // Ignore outside native shell
  }
}

export async function requestNativeOrWebNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (Capacitor.isNativePlatform()) {
    try {
      const perm = await LocalNotifications.requestPermissions();
      return perm.display === 'granted' ? 'granted' : 'denied';
    } catch {
      return 'denied';
    }
  }
  if (typeof window !== 'undefined' && 'Notification' in window) {
    return Notification.requestPermission();
  }
  return 'unsupported';
}

function hashIdToInt(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) {
    h = (Math.imul(31, h) + id.charCodeAt(i)) | 0;
  }
  return Math.abs(h % 2147483000) + 1;
}

function computeTriggerDate(rem: Reminder): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(rem.date)) return null;
  const [y, m, d] = rem.date.split('-').map(Number);
  const [hh, mm] = (rem.time && /^\d{2}:\d{2}$/.test(rem.time) ? rem.time : '09:00').split(':').map(Number);
  const target = new Date(y, m - 1, d, hh, mm, 0);

  if (rem.notifyOffset === '15m before') target.setMinutes(target.getMinutes() - 15);
  else if (rem.notifyOffset === '1h before') target.setHours(target.getHours() - 1);
  else if (rem.notifyOffset === '1d before') target.setDate(target.getDate() - 1);
  else if (rem.notifyOffset === '3d before') target.setDate(target.getDate() - 3);

  return target.getTime() > Date.now() ? target : null;
}

export async function syncNativeReminderNotifications(reminders: Reminder[]): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    const status = await LocalNotifications.checkPermissions();
    if (status.display !== 'granted') return;

    const pendingResult = await LocalNotifications.getPending();
    if (pendingResult.notifications.length > 0) {
      await LocalNotifications.cancel({
        notifications: pendingResult.notifications.map((n) => ({ id: n.id })),
      });
    }

    const toSchedule = reminders
      .filter((r) => r.status === 'pending')
      .map((r) => {
        const at = computeTriggerDate(r);
        if (!at) return null;
        return {
          id: hashIdToInt(r.id),
          title: `Family Finance: ${r.title}`,
          body: `${r.category} · ${r.assignedToName}${r.description ? ` — ${r.description}` : ''}`,
          schedule: { at, allowWhileIdle: true },
          smallIcon: 'ic_stat_icon_config_sample',
          iconColor: '#0A1E3F',
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null)
      .slice(0, 40);

    if (toSchedule.length > 0) {
      await LocalNotifications.schedule({ notifications: toSchedule });
    }
  } catch {
    // Fail silently if native plugin not present
  }
}
