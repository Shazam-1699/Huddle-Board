import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

const AVATAR_COLORS = [
  "#F97362", "#4C9F70", "#4A7CF6", "#E0A93C",
  "#B368D9", "#38B6C7", "#E0637A", "#7C9E4C",
];

export function colorForIndex(i) {
  return AVATAR_COLORS[((i % AVATAR_COLORS.length) + AVATAR_COLORS.length) % AVATAR_COLORS.length];
}

export function initials(name) {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export const USER_NAME_KEY = "kanban-user-name";

export function getStoredUserName() {
  try {
    return sessionStorage.getItem(USER_NAME_KEY) || "";
  } catch {
    return "";
  }
}

export function setStoredUserName(name) {
  try {
    sessionStorage.setItem(USER_NAME_KEY, name);
  } catch {
    // non-critical persistence
  }
}

export function formatRelativeTime(timestamp) {
  const seconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (seconds < 5) return "just now";
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}
