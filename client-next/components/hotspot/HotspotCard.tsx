'use client';
import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { m, AnimatePresence } from 'framer-motion';
import {
  AlertTriangle, Flame, Zap, TrendingUp,
  Eye, Activity, Clock, Target, MessageCircle, Repeat2, Quote, User,
  ShieldAlert, ChevronDown, ChevronUp, ThermometerSun, FileText,
  ExternalLink,
} from 'lucide-react';
import { cn, localSummary } from '../../lib/utils';
import { getSourceIcon, getSourceLabel } from '../../lib/sourceMeta';
import { relativeTime, formatDateTime } from '../../utils/relativeTime';
import { HotspotMedia } from './HotspotMedia';
import type { Hotspot } from '../../types';
import { ItemTitle } from '@/components/common/ItemTitle';
import { useLocale } from '@/providers/LocaleProvider';

/** Compute aggregate heat score (normalised 0-100) */
function calcHeatScore(h: Hotspot): number {
  const likes = h.likeCount ?? 0;
  const retweets = h.retweetCount ?? 0;
  const replies = h.replyCount ?? 0;
  const comments = h.commentCount ?? 0;
  const quotes = h.quoteCount ?? 0;
  const views = h.viewCount ?? 0;
  const raw = likes * 2 + retweets * 3 + replies * 1.5 + comments * 1.5 + quotes * 2 + views / 100;
  if (raw <= 0) return 0;
  return Math.min(100, Math.round(Math.log10(raw + 1) * 25));
}

function getHeatLevel(score: number): { label: string; en: string; color: string } {
  if (score >= 80) return { label: '爆', en: 'Viral', color: 'text-[var(--heat-5)]' };
  if (score >= 60) return { label: '热', en: 'Hot', color: 'text-[var(--heat-4)]' };
  if (score >= 40) return { label: '温', en: 'Warm', color: 'text-[var(--heat-3)]' };
  if (score >= 20) return { label: '凉', en: 'Cool', color: 'text-[var(--heat-1)]' };
  return { label: '冷', en: 'Cold', color: 'text-[var(--text-muted)]' };
}

/** Importance in the reader's words, coloured on the heat scale. */
const IMPORTANCE: Record<string, { label: string; en: string; color: string }> = {
  urgent: { label: '紧急', en: 'Urgent', color: 'var(--heat-5)' },
  high: { label: '重要', en: 'Important', color: 'var(--heat-4)' },
  medium: { label: '一般', en: 'Notable', color: 'var(--heat-3)' },
  low: { label: '较低', en: 'Minor', color: 'var(--heat-2)' },
};

function getImportanceIcon(importance: string) {
  switch (importance) {
    case 'urgent': return <AlertTriangle className="w-4 h-4" />;
    case 'high': return <Flame className="w-4 h-4" />;
    case 'medium': return <Zap className="w-4 h-4" />;
    default: return <TrendingUp className="w-4 h-4" />;
  }
}

interface HotspotCardProps {
  hotspot: Hotspot;
  index?: number;
  /** Pre-expanded reason ids set from parent */
  expandedReasons?: Set<string>;
  expandedContents?: Set<string>;
  onToggleReason?: (id: string) => void;
  onToggleContent?: (id: string) => void;
  /** Skip the mount fade-in (used on list refreshes so the list doesn't re-flash) */
  disableEntrance?: boolean;
}

export function HotspotCard({
  hotspot,
  index = 0,
  expandedReasons,
  expandedContents,
  onToggleReason,
  onToggleContent,
  disableEntrance = false,
}: HotspotCardProps) {
  const { locale, tr, href } = useLocale();
  // Local state fallback when parent doesn't manage expansion
  const [localReasonOpen, setLocalReasonOpen] = useState(false);
  const [localContentOpen, setLocalContentOpen] = useState(false);

  const reasonOpen = expandedReasons ? expandedReasons.has(hotspot.id) : localReasonOpen;
  const contentOpen = expandedContents ? expandedContents.has(hotspot.id) : localContentOpen;

  const toggleReason = () => {
    if (onToggleReason) onToggleReason(hotspot.id);
    else setLocalReasonOpen(v => !v);
  };
  const toggleContent = () => {
    if (onToggleContent) onToggleContent(hotspot.id);
    else setLocalContentOpen(v => !v);
  };

  const heatScore = calcHeatScore(hotspot);
  const heat = getHeatLevel(heatScore);

  return (
    // <article> so crawlers can tell where one story ends and the next begins —
    // the list is otherwise an undifferentiated run of <div>s.
    <m.article
      key={hotspot.id}
      initial={disableEntrance ? false : { opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: disableEntrance ? 0 : index * 0.03 }}
      className="group rounded-[14px] border border-[var(--card-border)] bg-[var(--card-bg)] p-5 hover:border-[var(--card-border-hover)]"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          {/* Row 1: Meta badges — kept lean.
              Removed: 可信 chip (the importance badge + 关键词 chip already
              encode trust), 直接提及/间接相关 chip (the presence of a 关键词
              chip already implies relevance — having a separate "this is
              relevant to your keyword" badge on a card matched by that
              keyword was redundant).
              Kept: importance · source · keyword · 可疑 (only when suspicious,
              acts as a warning) · heat. */}
          <div className="flex flex-wrap items-center gap-2 mb-3">
            {IMPORTANCE[hotspot.importance] && (
              <span
                className="flex items-center gap-1 rounded border px-1.5 py-0.5 text-xs font-semibold"
                style={{ color: IMPORTANCE[hotspot.importance].color, borderColor: IMPORTANCE[hotspot.importance].color }}
              >
                {getImportanceIcon(hotspot.importance)}
                {tr(IMPORTANCE[hotspot.importance].label, IMPORTANCE[hotspot.importance].en)}
              </span>
            )}
            <span className="flex items-center gap-1 text-xs text-[var(--text-muted)]">
              {getSourceIcon(hotspot.source)}
              {getSourceLabel(hotspot.source, locale)}
            </span>
            {hotspot.keyword && (
              <span className="rounded bg-[var(--tab-active-bg)] px-1.5 py-0.5 text-xs text-[var(--tab-active-text)]">
                {hotspot.keyword.text}
              </span>
            )}
            {!hotspot.isReal && (
              <span className="flex items-center gap-1 rounded border border-current px-1.5 py-0.5 text-xs text-[var(--accent-red)]" title={tr('AI 评分认为可疑', 'Flagged as doubtful by the AI score')}>
                <ShieldAlert className="w-3 h-3" />
                {tr('可疑', 'Doubtful')}
              </span>
            )}
            {/* Social heat only means something for posts with engagement counts; RSS items have none. */}
            {heatScore > 0 && (
              <span className={cn('flex items-center gap-1 text-xs font-medium tabular-nums', heat.color)} title={tr('按点赞、转发、评论和浏览量估算的社交热度', 'Social heat from likes, reposts, comments and views')}>
                <ThermometerSun className="w-3 h-3" />
                {tr(heat.label, heat.en)} {heatScore}
              </span>
            )}
          </div>

          {/* Title */}
          <Link
            href={href(`/items/${hotspot.id}`)}
            className="block font-semibold text-[15px] text-[var(--text-primary)] mb-2 line-clamp-2 hover:text-[var(--accent-blue)] transition-colors cursor-pointer leading-snug"
          >
            <ItemTitle item={hotspot} />
          </Link>

          {/* AI Summary — quote-style block with leading bar makes it
              clearly distinct from the title and original content */}
          {localSummary(hotspot, locale) && (
            <p className="mb-3 text-sm leading-relaxed text-[var(--text-secondary)] line-clamp-4">{localSummary(hotspot, locale)}</p>
          )}

          {hotspot.recommendReason && locale === 'zh' && (
            <p className="mb-3 text-[13px] leading-relaxed text-[var(--text-secondary)]">
              <span className="font-semibold text-[var(--text-primary)]">推荐理由：</span>
              {hotspot.recommendReason}
            </p>
          )}

          {/* Media (X/Twitter photos & videos) */}
          {hotspot.media && hotspot.media.length > 0 && (
            <HotspotMedia media={hotspot.media} />
          )}

          {/* Author */}
          {hotspot.authorName && (
            <div className="flex items-center gap-2 mb-3">
              {hotspot.authorAvatar ? (
                <Image src={hotspot.authorAvatar} alt="" width={20} height={20} className="rounded-full object-cover" />
              ) : (
                <User className="w-4 h-4 text-[var(--text-muted)]" />
              )}
              <span className="text-xs text-[var(--text-secondary)]">
                {hotspot.authorName}
                {hotspot.authorUsername && <span className="text-[var(--text-muted)] ml-1">@{hotspot.authorUsername}</span>}
              </span>
              {hotspot.authorVerified && (
                <span className="text-xs text-[var(--accent-blue)]">{tr('已认证', 'Verified')}</span>
              )}
              {hotspot.authorFollowers != null && hotspot.authorFollowers > 0 && (
                <span className="text-[10px] text-[var(--text-muted)]">{hotspot.authorFollowers.toLocaleString()} {tr('粉丝', 'followers')}</span>
              )}
            </div>
          )}

          {/* Engagement metrics */}
          <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-muted)] mb-2">
            <span className="flex items-center gap-1">
              <Target className="w-3.5 h-3.5" />
              {tr('相关性', 'Relevance')} {hotspot.relevance}%
            </span>
            {hotspot.likeCount != null && hotspot.likeCount > 0 && (
              <span className="flex items-center gap-1" title={tr('点赞', 'Likes')}>
                <Zap className="w-3.5 h-3.5" />
                {hotspot.likeCount.toLocaleString()}
              </span>
            )}
            {hotspot.retweetCount != null && hotspot.retweetCount > 0 && (
              <span className="flex items-center gap-1" title={tr('转发', 'Reposts')}>
                <Repeat2 className="w-3.5 h-3.5" />
                {hotspot.retweetCount.toLocaleString()}
              </span>
            )}
            {hotspot.replyCount != null && hotspot.replyCount > 0 && (
              <span className="flex items-center gap-1" title={tr('回复', 'Replies')}>
                <MessageCircle className="w-3.5 h-3.5" />
                {hotspot.replyCount.toLocaleString()}
              </span>
            )}
            {hotspot.commentCount != null && hotspot.commentCount > 0 && (
              <span className="flex items-center gap-1" title={tr('评论', 'Comments')}>
                <MessageCircle className="w-3.5 h-3.5" />
                {hotspot.commentCount.toLocaleString()}
              </span>
            )}
            {hotspot.quoteCount != null && hotspot.quoteCount > 0 && (
              <span className="flex items-center gap-1" title={tr('引用', 'Quotes')}>
                <Quote className="w-3.5 h-3.5" />
                {hotspot.quoteCount.toLocaleString()}
              </span>
            )}
            {hotspot.viewCount != null && hotspot.viewCount > 0 && (
              <span className="flex items-center gap-1" title={tr('浏览量', 'Views')}>
                <Eye className="w-3.5 h-3.5" />
                {hotspot.viewCount.toLocaleString()}
              </span>
            )}
            {hotspot.danmakuCount != null && hotspot.danmakuCount > 0 && (
              <span className="flex items-center gap-1" title={tr('弹幕', 'Danmaku')}>
                💬 {hotspot.danmakuCount.toLocaleString()}
              </span>
            )}
          </div>

          {/* Timestamps */}
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--text-muted)]">
            {/* datetime carries the machine-readable timestamp; the visible text
                stays relative ("3 小时前"), which crawlers can't parse alone. */}
            {hotspot.publishedAt && (
              <time
                dateTime={hotspot.publishedAt}
                className="flex items-center gap-1"
                title={tr(`发布于 ${formatDateTime(hotspot.publishedAt)}`, `Published ${formatDateTime(hotspot.publishedAt, locale)}`)}
              >
                <Clock className="w-3 h-3" />
                {tr('发布', 'Published')} {relativeTime(hotspot.publishedAt, locale)}
              </time>
            )}
            <time
              dateTime={hotspot.createdAt}
              className="flex items-center gap-1"
              title={tr(`抓取于 ${formatDateTime(hotspot.createdAt)}`, `Collected ${formatDateTime(hotspot.createdAt, locale)}`)}
            >
              <Activity className="w-3 h-3" />
              {tr('抓取', 'Collected')} {relativeTime(hotspot.createdAt, locale)}
            </time>
            <a
              href={hotspot.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 hover:text-[var(--accent-blue)]"
            >
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
              {tr('原文', 'Source')}
            </a>
          </div>

          {/* AI relevance reason — only present for keyword-matched cards.
              Each card self-decides; the page-level "expand all" was removed. */}
          {hotspot.relevanceReason && (
            <div className="mt-2">
              <button
                type="button"
                onClick={toggleReason}
                className="flex items-center gap-1 text-[11px] text-[var(--accent-blue)]/70 hover:text-[var(--accent-blue)] transition-colors"
              >
                {reasonOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                {tr('关键词关联分析', 'Why it matches the keyword')}
              </button>
              <AnimatePresence>
                {reasonOpen && (
                  <m.div
                    key="reason"
                    initial={{ opacity: 0, scaleY: 0.95 }}
                    animate={{ opacity: 1, scaleY: 1 }}
                    exit={{ opacity: 0, scaleY: 0.95 }}
                    style={{ transformOrigin: 'top' }}
                    className="overflow-hidden"
                  >
                    <p className="text-xs text-[var(--text-secondary)] mt-1 pl-4 border-l-2 border-[var(--accent-blue)]/20">
                      {hotspot.relevanceReason}
                    </p>
                  </m.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {/* Raw content - collapsible */}
          {hotspot.content && hotspot.content !== hotspot.summary && (
            <div className="mt-2">
              <button
                type="button"
                onClick={toggleContent}
                className="flex items-center gap-1 text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
              >
                {contentOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                <FileText className="w-3 h-3" />
                {tr('原始内容', 'Original text')}
              </button>
              <AnimatePresence>
                {contentOpen && (
                  <m.div
                    key="content"
                    initial={{ opacity: 0, scaleY: 0.95 }}
                    animate={{ opacity: 1, scaleY: 1 }}
                    exit={{ opacity: 0, scaleY: 0.95 }}
                    style={{ transformOrigin: 'top' }}
                    className="overflow-hidden"
                  >
                    <p className="text-xs text-[var(--text-secondary)] mt-1 pl-4 border-l-2 border-[var(--card-border-hover)] whitespace-pre-wrap break-words max-h-40 overflow-y-auto">
                      {hotspot.content}
                    </p>
                  </m.div>
                )}
              </AnimatePresence>
            </div>
          )}
        </div>

      </div>
    </m.article>
  );
}
