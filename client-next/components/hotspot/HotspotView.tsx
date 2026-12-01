'use client';
import { useState, useCallback, useEffect, useRef } from "react";
import { useIsAdmin } from "@/lib/admin";
import {
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Search,
  X,
} from "lucide-react";
import {
  hotspotsApi,
  triggerHotspotCheck,
  getScanStatus,
  keywordsApi,
} from "../../services/api";
import {
  onNewHotspot,
  onNotification,
  onScanStatus,
  onScanProgress,
  subscribeToKeywords,
} from "../../services/socket";
import FilterSortBar, {
  defaultFilterState,
  type FilterState,
} from "../FilterSortBar";
import { HotspotCard } from "./HotspotCard";
import { HotspotTabs } from "./HotspotTabs";
import { TrendingStrip } from "./TrendingStrip";
import { BackToTop } from "../common/BackToTop";
import { PageLoader } from "../common/Loader";
import { EmptyState } from "../common/EmptyState";
import { cn } from "../../lib/utils";
import type { Hotspot, HotspotTab } from "../../types";
import type { Keyword, TrendingEvent } from "../../services/api";
import { useLocale } from "@/providers/LocaleProvider";

/**
 * `initialHotspots` / `initialTotal` / `initialTotalPages` are prefetched on
 * the server by `app/hotspot/page.tsx` so the unfiltered first page is present
 * in the initial HTML — AI crawlers don't run JS, so anything fetched only in
 * an effect is invisible to them. All are optional: without them the component
 * keeps its original fetch-on-mount behaviour.
 */
export function HotspotView({
  initialHotspots = [],
  initialTotal = 0,
  initialTotalPages = 1,
  initialTrending,
}: {
  initialHotspots?: Hotspot[];
  initialTotal?: number;
  initialTotalPages?: number;
  initialTrending?: TrendingEvent[];
} = {}) {
  const isAdmin = useIsAdmin();
  const { locale, tr } = useLocale();
  const [hotspots, setHotspots] = useState<Hotspot[]>(initialHotspots);
  const [keywords, setKeywords] = useState<Keyword[]>([]);
  const [stats, setStats] = useState<{ total: number } | null>(
    initialHotspots.length > 0 ? { total: initialTotal } : null,
  );
  const [isLoading, setIsLoading] = useState(false);
  // Guards the load effect from re-requesting data the server already sent.
  // Only armed when server data exists, so the empty-state path still fetches.
  const skipInitialLoad = useRef(initialHotspots.length > 0);
  const [isChecking, setIsChecking] = useState(false);
  const [scanProgress, setScanProgress] = useState<string>("");
  const [lastCheckTime, setLastCheckTime] = useState<Date | null>(null);
  const [filters, setFilters] = useState<FilterState>({
    ...defaultFilterState,
  });
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(initialTotalPages);
  const [activeTab, setActiveTab] = useState<HotspotTab>("all");
  // Bumped on every successful load so the list container re-keys and plays one
  // quick fade+slide — clear "refreshed" feedback on tab/sort switches (even when
  // the top card is unchanged) without the old per-card flashing.

  // expand/collapse state — each card decides for itself; no "expand all" toggle.
  const [expandedReasons, setExpandedReasons] = useState<Set<string>>(
    new Set(),
  );
  const [expandedContents, setExpandedContents] = useState<Set<string>>(
    new Set(),
  );

  // Search
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const filterParams: Record<string, string | number> = {
        limit: 20,
        page: currentPage,
      };
      if (filters.source) filterParams.source = filters.source;
      if (filters.importance) filterParams.importance = filters.importance;
      if (filters.keywordId) filterParams.keywordId = filters.keywordId;
      if (filters.timeRange) filterParams.timeRange = filters.timeRange;
      if (filters.isReal) filterParams.isReal = filters.isReal;
      if (filters.sortBy) filterParams.sortBy = filters.sortBy;
      if (filters.sortOrder) filterParams.sortOrder = filters.sortOrder;
      if (appliedSearch) filterParams.search = appliedSearch;

      // Tab-based filtering
      if (activeTab === "domestic" || activeTab === "international") {
        filterParams.region = activeTab;
      } else if (activeTab !== "all") {
        filterParams.category = activeTab;
      }

      const [hotspotsData, statsData, keywordsData] = await Promise.all([
        hotspotsApi.getAll(
          filterParams as Parameters<typeof hotspotsApi.getAll>[0],
        ),
        hotspotsApi.getStats(),
        keywordsApi.getAll(),
      ]);
      setHotspots(hotspotsData.data as unknown as Hotspot[]);
      setTotalPages(hotspotsData.pagination.totalPages);
      // Show count for the current tab/filter, not global total
      setStats({ total: hotspotsData.pagination.total });
      void statsData; // global stats kept for potential future use
      setKeywords(keywordsData as unknown as Keyword[]);

      const activeKeywords = (keywordsData as unknown as Keyword[]).reduce<string[]>(
        (acc, k) => { if (k.isActive) acc.push(k.text); return acc; },
        [],
      );
      if (activeKeywords.length > 0) subscribeToKeywords(activeKeywords);
    } catch (err) {
      console.error("Failed to load hotspots:", err);
    } finally {
      setIsLoading(false);
    }
  }, [filters, currentPage, activeTab, appliedSearch]);

  useEffect(() => {
    // First run with server-provided data: it already matches the default
    // filters, so refetching would duplicate the request. Disarm and let every
    // subsequent filter/page/tab change load normally.
    if (skipInitialLoad.current) {
      skipInitialLoad.current = false;
      // Keywords aren't part of the server payload, so still fetch those —
      // they gate the WebSocket subscription for live updates.
      keywordsApi
        .getAll()
        .then((kws) => {
          const list = kws as unknown as Keyword[];
          setKeywords(list);
          const active = list.reduce<string[]>((acc, k) => {
            if (k.isActive) acc.push(k.text);
            return acc;
          }, []);
          if (active.length > 0) subscribeToKeywords(active);
        })
        .catch((err) => console.error('Failed to load keywords:', err));
      return;
    }

    loadData();
  }, [loadData]);

  // WebSocket
  useEffect(() => {
    const unsubHotspot = onNewHotspot((hotspot) => {
      setHotspots((prev) => [
        hotspot as unknown as Hotspot,
        ...prev.slice(0, 19),
      ]);
    });
    const unsubNotif = onNotification(() => {});
    const unsubScan = onScanStatus((status) => {
      setIsChecking(status.isScanning);
      if (!status.isScanning) {
        setScanProgress("");
        setLastCheckTime(new Date());
        loadData();
      }
    });
    const unsubProgress = onScanProgress((p) => {
      // Translate raw pipeline phases into reader-friendly status text.
      // Avoid leaking internal counters like "0/N" into the UI.
      switch (p.phase) {
        case "sources_start":
          setScanProgress(tr("正在收集最新资讯…", "Collecting the latest news…"));
          break;
        case "sources_done":
          setScanProgress(tr("正在分析内容质量…", "Scoring content…"));
          break;
        case "keywords_skipped":
          setScanProgress(tr("整理结果…", "Wrapping up…"));
          break;
        case "keywords_start":
          setScanProgress(tr("为你筛选相关热点…", "Matching your keywords…"));
          break;
        case "keyword_done":
          setScanProgress(tr("为你筛选相关热点…", "Matching your keywords…"));
          break;
        case "keywords_done":
          setScanProgress(tr("即将完成…", "Almost done…"));
          break;
      }
    });
    return () => {
      unsubHotspot();
      unsubNotif();
      unsubScan();
      unsubProgress();
    };
  }, [loadData, tr]);

  // Initial scan status (in case a scan is already running when we mount)
  useEffect(() => {
    getScanStatus()
      .then((s) => {
        setIsChecking(s.isScanning);
        if (s.lastScanFinishedAt)
          setLastCheckTime(new Date(s.lastScanFinishedAt));
      })
      .catch(() => {});
  }, []);

  const handleSearch = () => {
    setAppliedSearch(searchInput.trim());
    setCurrentPage(1);
  };

  const handleClearSearch = () => {
    setSearchInput("");
    setAppliedSearch("");
    setCurrentPage(1);
    searchRef.current?.focus();
  };

  const handleManualCheck = async () => {
    setIsChecking(true);
    try {
      await triggerHotspotCheck();
      // Scan now runs in the background; UI will update via onScanStatus.
    } catch {
      setIsChecking(false);
    }
  };

  const toggleReason = (id: string) => {
    setExpandedReasons((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleContent = (id: string) => {
    setExpandedContents((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div className="mx-auto max-w-[860px] px-4 pb-12 pt-6 sm:px-6 lg:pt-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">{tr("全部动态", "All news")}</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {tr("所有信源抓到的 AI 资讯，不做精选筛选，带重要度和热度标记", "Every AI story the sources picked up, unfiltered, marked with importance and heat")}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {lastCheckTime && !isChecking && (
            <span className="text-xs text-[var(--text-muted)]">
              {tr("上次", "Last")}{" "}
              {lastCheckTime.toLocaleTimeString(locale === "en" ? "en" : "zh-CN", {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
          )}
          {isAdmin && (
          <button
            type="button"
            onClick={handleManualCheck}
            disabled={isChecking}
            className={cn(
              "flex items-center gap-2 px-5 py-2 rounded-xl text-sm font-medium transition-opacity",
              isChecking
                ? "bg-[var(--accent-blue)]/40 text-[var(--on-accent)] cursor-wait"
                : "bg-[var(--accent-blue)]/85 text-[var(--on-accent)] hover:bg-[var(--accent-blue)] shadow-sm",
            )}
          >
            <RefreshCw
              className={cn("w-4 h-4", isChecking && "animate-spin")}
            />
            {isChecking ? scanProgress || tr("正在扫描…", "Scanning…") : tr("立即扫描", "Scan now")}
          </button>
          )}
        </div>
      </div>

      {/* Stats */}
      {stats && (
        <p className="text-xs text-[var(--text-muted)] mb-4">
          {tr(`共 ${stats.total} 条资讯`, `${stats.total} items`)}
        </p>
      )}

      <TrendingStrip initialEvents={initialTrending} />

      {/* Tabs + Search row — stacked on mobile, side-by-side on lg+ */}
      <div className="flex flex-col lg:flex-row lg:items-center gap-2 lg:gap-3 mb-4">
        <div className="flex-1 min-w-0">
          <HotspotTabs
            activeTab={activeTab}
            onChange={(tab) => {
              setActiveTab(tab);
              setCurrentPage(1);
            }}
          />
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="relative flex-1 lg:flex-initial">
            <label htmlFor="hotspot-search" className="sr-only">
              {tr("搜索热点", "Search news")}
            </label>
            <input
              id="hotspot-search"
              ref={searchRef}
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSearch()}
              placeholder={tr("搜索标题/摘要…", "Search titles…")}
              className="w-full lg:w-44 pl-3 pr-7 py-1.5 rounded-xl text-sm bg-[var(--input-bg)] border border-[var(--input-border)] text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--border-active)] transition-colors"
            />
            {searchInput && (
              <button
                type="button"
                aria-label={tr("清除搜索", "Clear search")}
                onClick={handleClearSearch}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={handleSearch}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm bg-[var(--card-bg)] border border-[var(--input-border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--card-border-hover)] transition-colors shrink-0"
          >
            <Search className="w-3.5 h-3.5" />
            {tr("搜索", "Search")}
          </button>
        </div>
      </div>

      {/* Applied search hint */}
      {appliedSearch && (
        <div className="flex items-center gap-2 mb-3 text-xs text-[var(--text-secondary)]">
          <span>
            {tr("搜索：", "Search: ")}
            <span className="text-[var(--accent-blue)] font-medium">
              “{appliedSearch}”
            </span>
          </span>
          <button
            type="button"
            onClick={handleClearSearch}
            className="text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors underline"
          >
            {tr("清空", "Clear")}
          </button>
        </div>
      )}

      {/* Filter & Sort Bar */}
      <div className="mb-5">
        <FilterSortBar
          filters={filters}
          onChange={(f) => {
            setFilters(f);
            setCurrentPage(1);
          }}
          keywords={keywords}
        />
      </div>

      {isLoading && hotspots.length === 0 ? (
        <PageLoader />
      ) : hotspots.length === 0 ? (
        <EmptyState
          variant="radar"
          title={tr("尚未发现热点", "Nothing here yet")}
          description={
            appliedSearch
              ? tr(`没有匹配 "${appliedSearch}" 的内容，换个关键词试试`, `Nothing matches "${appliedSearch}". Try another word.`)
              : tr("系统正在抓取最新资讯，几分钟后回来看看；或者添加监控关键词开始追踪。", "Sources are being collected right now. Check back in a few minutes.")
          }
        />
      ) : (
        <div className="space-y-3">
          {hotspots.map((hotspot, index) => (
            <HotspotCard
              key={hotspot.id}
              hotspot={hotspot}
              index={index}
              expandedReasons={expandedReasons}
              expandedContents={expandedContents}
              onToggleReason={toggleReason}
              onToggleContent={toggleContent}
            />
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && hotspots.length > 0 && (
        <div className="flex items-center justify-center gap-3 mt-6">
          <button
            type="button"
            aria-label={tr("上一页", "Previous page")}
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            disabled={currentPage <= 1}
            className="p-2 rounded-xl bg-[var(--input-bg)] border border-[var(--input-border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--card-border-hover)] transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <div className="flex items-center gap-1.5">
            {Array.from({ length: Math.min(totalPages, 7) }, (_, i) => {
              let page: number;
              if (totalPages <= 7) {
                page = i + 1;
              } else if (currentPage <= 4) {
                page = i + 1;
              } else if (currentPage >= totalPages - 3) {
                page = totalPages - 6 + i;
              } else {
                page = currentPage - 3 + i;
              }
              return (
                <button
                  key={page}
                  type="button"
                  aria-label={tr(`第 ${page} 页`, `Page ${page}`)}
                  aria-current={currentPage === page ? "page" : undefined}
                  onClick={() => setCurrentPage(page)}
                  className={cn(
                    "w-8 h-8 rounded-lg text-xs font-medium transition-colors",
                    currentPage === page
                      ? "bg-[var(--tab-active-bg)] text-[var(--tab-active-text)] border border-[var(--tab-active-border)]"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--tab-hover-bg)]",
                  )}
                >
                  {page}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            aria-label={tr("下一页", "Next page")}
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            disabled={currentPage >= totalPages}
            className="p-2 rounded-xl bg-[var(--input-bg)] border border-[var(--input-border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--card-border-hover)] transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <span className="text-xs text-[var(--text-muted)] ml-2">
            {tr(`共 ${stats?.total || 0} 条`, `${stats?.total || 0} total`)}
          </span>
        </div>
      )}

      <BackToTop />
    </div>
  );
}
