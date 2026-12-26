"use client";

import type { Announcement } from "./types";

/** Stored separately from kadam.v1 and kadam.community.v1. Demo data only. */
export const ANNOUNCEMENTS_STORAGE_KEY = "kadam.announcements.v1";

/**
 * Illustrative synthetic demo announcements.
 * These are fixtures for local UX testing only and do NOT reflect real Mayura output.
 */
function buildInitialDemoAnnouncements(now = new Date()): Announcement[] {
  const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000).toISOString();
  const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();

  return [
    {
      id: "demo-ann-walk-1",
      groupId: "demo-morning-walk",
      authorId: "demo-org-ramesh",
      authorName: "Ramesh (Demo)",
      originalText: "कल सुबह 6 बजे पार्क में मिलते हैं।",
      sourceLanguage: "hi",
      translations: {
        kn: "ನಾಳೆ ಬೆಳಿಗ್ಗೆ 6 ಗಂಟೆಗೆ ಉದ್ಯಾನವನದಲ್ಲಿ ಭೇಟಿಯಾಗೋಣ.",
      },
      createdAt: oneHourAgo,
      translationStatus: "translated",
      isDemo: true,
    },
    {
      id: "demo-ann-yoga-1",
      groupId: "demo-group-yoga",
      authorId: "demo-org-lakshmi",
      authorName: "Lakshmi (Demo)",
      originalText: "ನಾಳೆ ಬೆಳಿಗ್ಗೆ 6 ಗಂಟೆಗೆ ಉದ್ಯಾನವನದಲ್ಲಿ ಭೇಟಿಯಾಗೋಣ.",
      sourceLanguage: "kn",
      translations: {
        hi: "कल सुबह 6 बजे पार्क में मिलते हैं।",
      },
      createdAt: oneDayAgo,
      translationStatus: "translated",
      isDemo: true,
    },
  ];
}

export class MockAnnouncementRepository {
  private memory: Announcement[] | null = null;

  private canUseStorage(): boolean {
    return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
  }

  private persist(items: Announcement[]): Announcement[] {
    this.memory = items;
    if (this.canUseStorage()) {
      try {
        window.localStorage.setItem(ANNOUNCEMENTS_STORAGE_KEY, JSON.stringify(items));
      } catch {
        // Keep working in memory if storage is blocked or full.
      }
    }
    return items;
  }

  loadAll(): Announcement[] {
    if (this.canUseStorage()) {
      try {
        const raw = window.localStorage.getItem(ANNOUNCEMENTS_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            this.memory = parsed as Announcement[];
            return this.memory;
          }
        }
      } catch {
        // Corrupted data falls back safely to synthetic demo fixtures.
      }
    }
    if (this.memory) return this.memory;
    return this.persist(buildInitialDemoAnnouncements());
  }

  listForGroup(groupId: string): Announcement[] {
    return this.loadAll()
      .filter((item) => item.groupId === groupId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  add(announcement: Announcement): Announcement[] {
    const current = this.loadAll();
    return this.persist([announcement, ...current]);
  }
}

export const defaultMockAnnouncementRepository = new MockAnnouncementRepository();
