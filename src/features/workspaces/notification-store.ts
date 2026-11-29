"use client";

import { useCallback, useEffect, useState } from "react";
import { projectApi } from "@/features/projects/project-api";

export type WorkspaceNotification = {
  id: string;
  kind: "mention" | "assigned" | "status" | "cycle";
  title: string;
  description: string;
  time: string;
  isRead: boolean;
};

type ApiNotification = {
  id: string;
  type?: string;
  issue_id?: string | null;
  entity_id?: string | null;
  is_read?: boolean;
  created_at?: string;
  actor?: { display_name?: string; email?: string };
};

const changeEvent = "thread:notifications-changed";

function relativeTime(value?: string) {
  if (!value) return "";
  const timestamp = new Date(value).getTime();
  if (!Number.isFinite(timestamp)) return "";
  const seconds = Math.round((timestamp - Date.now()) / 1000);
  const abs = Math.abs(seconds);
  const unit: Intl.RelativeTimeFormatUnit = abs < 60 ? "second" : abs < 3600 ? "minute" : abs < 86400 ? "hour" : "day";
  const amount = unit === "second" ? seconds : unit === "minute" ? Math.round(seconds / 60) : unit === "hour" ? Math.round(seconds / 3600) : Math.round(seconds / 86400);
  return new Intl.RelativeTimeFormat("en", { numeric: "auto" }).format(amount, unit);
}

function normalize(notification: ApiNotification): WorkspaceNotification {
  const actor = notification.actor?.display_name || notification.actor?.email || "A teammate";
  const type = notification.type || "update";
  const kind = type === "issue_assigned" ? "assigned" : type === "mentioned" ? "mention" : "status";
  const title = type === "issue_assigned"
    ? "Task assigned to you"
    : type === "mentioned"
      ? "You were mentioned"
      : "New task comment";
  const issue = notification.issue_id || notification.entity_id;
  const description = `${actor}${issue ? ` · Issue ${issue}` : " updated your workspace"}`;
  return {
    id: notification.id,
    kind,
    title,
    description,
    time: relativeTime(notification.created_at),
    isRead: Boolean(notification.is_read),
  };
}

function notificationList(result: any): ApiNotification[] {
  const payload = result?.data ?? result?.items ?? result;
  const rows = Array.isArray(payload) ? payload : Array.isArray(payload?.data) ? payload.data : [];
  return rows as ApiNotification[];
}

export function useWorkspaceNotifications(slug: string) {
  const [notifications, setNotifications] = useState<WorkspaceNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    try {
      const result = await projectApi(`/workspaces/${encodeURIComponent(slug)}/notifications/?limit=50`);
      const rows = notificationList(result);
      setNotifications(rows.map(normalize));
      setUnreadCount(Number(result?.unread_count ?? result?.data?.unread_count ?? rows.filter((row) => !row.is_read).length));
      setError("");
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load notifications.");
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    void refresh();
    const interval = window.setInterval(() => void refresh(), 30_000);
    const onChanged = (event: Event) => {
      const detail = (event as CustomEvent<{ slug: string }>).detail;
      if (detail?.slug === slug) void refresh();
    };
    window.addEventListener(changeEvent, onChanged);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener(changeEvent, onChanged);
    };
  }, [refresh, slug]);

  const markRead = useCallback(async (id: string) => {
    await projectApi(`/workspaces/${encodeURIComponent(slug)}/notifications/${encodeURIComponent(id)}/read`, { method: "POST" });
    setNotifications((current) => current.map((notification) => notification.id === id ? { ...notification, isRead: true } : notification));
    setUnreadCount((current) => Math.max(0, current - 1));
    window.dispatchEvent(new CustomEvent(changeEvent, { detail: { slug } }));
  }, [slug]);

  const markAllRead = useCallback(async () => {
    await projectApi(`/workspaces/${encodeURIComponent(slug)}/notifications/read-all`, { method: "POST" });
    setNotifications((current) => current.map((notification) => ({ ...notification, isRead: true })));
    setUnreadCount(0);
    window.dispatchEvent(new CustomEvent(changeEvent, { detail: { slug } }));
  }, [slug]);

  return { notifications, unreadCount, loading, error, markRead, markAllRead };
}
