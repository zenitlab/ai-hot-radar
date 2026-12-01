/**
 * Site language. Chinese lives at the bare paths (/hot), English under /en
 * (/en/hot), the same layout agihunt.info uses. proxy.ts strips the prefix,
 * so both render from the same app/ routes and read the language from the
 * `x-aihot-locale` request header (lib/locale-server.ts) or, in client
 * components, from <LocaleProvider> (providers/LocaleProvider.tsx).
 *
 * Only the site's own wording is translated here. Item titles and summaries
 * have English versions written by server/src/hotspots/translate-en.job.ts
 * (titleEn, summaryEn); story overviews and digests are Chinese only.
 */
export type Locale = 'zh' | 'en';

export const LOCALES: Locale[] = ['zh', 'en'];
export const DEFAULT_LOCALE: Locale = 'zh';
export const EN_PREFIX = '/en';
/** Request header proxy.ts sets on every page request. */
export const LOCALE_HEADER = 'x-aihot-locale';
/** Remembers the choice so links without the prefix stay in English. */
export const LOCALE_COOKIE = 'aihot-lang';

/** `/en/hot` → `/hot`; bare paths come back unchanged. */
export function stripLocale(pathname: string): string {
  if (pathname === EN_PREFIX) return '/';
  if (pathname.startsWith(`${EN_PREFIX}/`)) return pathname.slice(EN_PREFIX.length);
  return pathname;
}

/** A site path in the given language: `/hot` → `/en/hot` for English. */
export function localizePath(href: string, locale: Locale): string {
  if (locale !== 'en' || !href.startsWith('/') || href.startsWith('//')) return href;
  if (href.startsWith('/api/') || href === EN_PREFIX || href.startsWith(`${EN_PREFIX}/`) || href.startsWith(`${EN_PREFIX}?`)) return href;
  return href === '/' ? EN_PREFIX : `${EN_PREFIX}${href}`;
}

const zh = {
  'site.name': 'AI 热点雷达',

  'nav.curated': '精选',
  'nav.hot': '热点榜',
  'nav.digest': '日报',
  'nav.topics': '主题',
  'nav.all': '全部动态',
  'nav.agent': 'Agent 接入',
  'nav.changelog': '更新日志',
  'nav.about': '关于',
  'nav.more': '更多',
  'nav.follows': '我的关注',
  'nav.content': '内容',
  'nav.site': '站点',
  'nav.allPages': '全部页面',
  'nav.main': '主要页面',
  'nav.openMenu': '打开菜单',
  'nav.closeMenu': '关闭菜单',
  'nav.account': '账号',
  'nav.unread': '我的关注，{n} 条未读',

  'tab.curated': '精选',
  'tab.hot': '热点',
  'tab.digest': '日报',
  'tab.topics': '主题',
  'tab.follows': '关注',

  'rss.title': 'RSS 订阅',
  'rss.curated': '精选资讯',
  'rss.curatedNote': '最新 50 条精选',
  'rss.all': '全部资讯',
  'rss.allNote': '最新 100 条，不筛选',
  'rss.digest': 'AI 日报',
  'rss.digestNote': '每天早上一期',

  'theme.toLight': '切换到浅色',
  'theme.toDark': '切换到深色',

  'lang.switchLabel': '界面语言',
  'lang.toEn': 'Switch to English',
  'lang.toZh': '切换到中文',


  'account.signIn': '登录',
  'account.label': '账号 {email}',
  'account.follows': '我的关注',
  'account.settings': '账号与密码',
  'account.admin': '管理后台',
  'account.signOut': '退出登录',

  'update.notYet': '尚未更新',
  'update.justNow': '刚刚更新',
  'update.minutesAgo': '{n} 分钟前更新',
  'update.hoursAgo': '{n} 小时前更新',
  'update.daysAgo': '{n} 天前更新',
  'update.status': '更新状态',
  'update.updating': '正在更新',
  'update.last': '上次更新',
  'update.none': '暂无记录',
  'update.next': '下次自动更新',
  'update.inProgress': '正在进行',
  'update.nextAt': '约 {time}（{n} 分钟后）',
  'update.schedule': '白天每 30 分钟、夜间每小时抓取一次全部信源。',
  'update.refresh': '刷新页面',
  'update.scan': '立即扫描',
  'update.scanning': '扫描中',
  'update.cooldown': '刚扫描过，{time} 后可以再扫',
  'update.alreadyRunning': '已经在扫描了',
  'update.scanFailed': '没能开始扫描',

  'hot.metaTitle': 'AI 热点榜：今日 AI 圈热门事件排行',
  'hot.metaDescription': '过去 48 小时 AI 圈讨论最多的事件排行：按多少家来源在报道、讨论有多新计算热度，附事件概览与涨跌走势，每 30 分钟更新。',
  'hot.title': 'AI 热点榜',
  'hot.subtitle': '过去 48 小时，多家来源同时在报道的 {n} 件事',
  'hot.subtitleOne': '过去 48 小时，多家来源同时在报道的 1 件事',
  'hot.updatedAt': '，{time} 更新',
  'hot.legendLow': '热度低',
  'hot.legendHigh': '高',
  'hot.empty': '过去 48 小时还没有被两家以上来源同时报道的事件。可以先看',
  'hot.emptyLink': '精选',
  'hot.heat': '热度',
  'hot.badgeSurge': '爆',
  'hot.badgeNew': '新',
  'hot.badgeRising': '发酵中',
  'hot.firstTime': '首次上榜',
  'hot.flat': '和 6 小时前持平',
  'hot.change': '6 小时 {pct}%',
  'hot.coverage': '{n} 家来源',
  'hot.participants': '，{n} 位参与者',
  'hot.listSep': '、',
  'hot.etc': ' 等',
  'hot.howTitle': '热度是怎么算的',
  'hot.how1': '热度看的是有多少家来源在讨论同一件事：同一家来源重复发只算一次；每家来源最多计 10 分，距离它最近一次报道每过 24 小时减半。它反映讨论有多热闹，不代表报道质量。',
  'hot.how2': '榜单只看过去 48 小时、至少两家独立来源报道过的事件。涨跌和 6 小时前的热度比较；没人继续报道的事件，热度会自然回落。颜色按热度分五档：10 以下、10–19、20–39、40–69、70 以上。',
  'hot.howSurge': '6 小时内热度涨了一半以上',
  'hot.howNew': '首报在 6 小时内',
  'hot.howRising': '讨论仍在增加',
} as const;

export type MessageKey = keyof typeof zh;
type Messages = Record<MessageKey, string>;

const en: Messages = {
  'site.name': 'AI Hot Radar',

  'nav.curated': 'Picks',
  'nav.hot': 'Trending',
  'nav.digest': 'Daily',
  'nav.topics': 'Topics',
  'nav.all': 'All news',
  'nav.agent': 'For agents',
  'nav.changelog': 'Changelog',
  'nav.about': 'About',
  'nav.more': 'More',
  'nav.follows': 'Following',
  'nav.content': 'Content',
  'nav.site': 'Site',
  'nav.allPages': 'All pages',
  'nav.main': 'Main pages',
  'nav.openMenu': 'Open menu',
  'nav.closeMenu': 'Close menu',
  'nav.account': 'Account',
  'nav.unread': 'Following, {n} unread',

  'tab.curated': 'Picks',
  'tab.hot': 'Trending',
  'tab.digest': 'Daily',
  'tab.topics': 'Topics',
  'tab.follows': 'Following',

  'rss.title': 'RSS feeds',
  'rss.curated': 'Picks',
  'rss.curatedNote': 'Latest 50 picks',
  'rss.all': 'All news',
  'rss.allNote': 'Latest 100, unfiltered',
  'rss.digest': 'AI Daily',
  'rss.digestNote': 'One issue every morning',

  'theme.toLight': 'Switch to light',
  'theme.toDark': 'Switch to dark',

  'lang.switchLabel': 'Language',
  'lang.toEn': 'Switch to English',
  'lang.toZh': '切换到中文',


  'account.signIn': 'Sign in',
  'account.label': 'Account {email}',
  'account.follows': 'Following',
  'account.settings': 'Account & password',
  'account.admin': 'Admin',
  'account.signOut': 'Sign out',

  'update.notYet': 'Not updated yet',
  'update.justNow': 'Updated just now',
  'update.minutesAgo': 'Updated {n} min ago',
  'update.hoursAgo': 'Updated {n} h ago',
  'update.daysAgo': 'Updated {n} d ago',
  'update.status': 'Update status',
  'update.updating': 'Updating',
  'update.last': 'Last update',
  'update.none': 'None yet',
  'update.next': 'Next update',
  'update.inProgress': 'In progress',
  'update.nextAt': 'about {time} (in {n} min)',
  'update.schedule': 'All sources are fetched every 30 minutes by day and hourly at night (Beijing time).',
  'update.refresh': 'Reload',
  'update.scan': 'Scan now',
  'update.scanning': 'Scanning',
  'update.cooldown': 'Just scanned; you can scan again after {time}',
  'update.alreadyRunning': 'A scan is already running',
  'update.scanFailed': 'Could not start a scan',

  'hot.metaTitle': 'AI Trending: the most-discussed AI stories today',
  'hot.metaDescription': 'The AI stories most sources covered in the last 48 hours, ranked by how many outlets report them and how recent the coverage is. Updated every 30 minutes.',
  'hot.title': 'AI Trending',
  'hot.subtitle': '{n} stories several sources covered in the last 48 hours',
  'hot.subtitleOne': '1 story several sources covered in the last 48 hours',
  'hot.updatedAt': ', updated {time}',
  'hot.legendLow': 'Low',
  'hot.legendHigh': 'High',
  'hot.empty': 'No story has been covered by two or more sources in the last 48 hours. Try the',
  'hot.emptyLink': 'Picks',
  'hot.heat': 'Heat',
  'hot.badgeSurge': 'Surging',
  'hot.badgeNew': 'New',
  'hot.badgeRising': 'Rising',
  'hot.firstTime': 'New on the board',
  'hot.flat': 'Flat vs 6 h ago',
  'hot.change': '{pct}% in 6 h',
  'hot.coverage': '{n} sources',
  'hot.participants': ', {n} participants',
  'hot.listSep': ', ',
  'hot.etc': ' and more',
  'hot.howTitle': 'How heat is calculated',
  'hot.how1': 'Heat counts how many sources discuss the same story. Repeat posts from one source count once; each source adds at most 10 points, halving every 24 hours after its latest report. It measures how busy the discussion is, not how good the coverage is.',
  'hot.how2': 'The board only includes stories from the last 48 hours reported by at least two independent sources. Change is compared with heat six hours ago; stories nobody keeps covering cool down on their own. Colors mark five bands: under 10, 10–19, 20–39, 40–69, 70 and above.',
  'hot.howSurge': 'Heat rose by half or more within 6 hours',
  'hot.howNew': 'First reported within 6 hours',
  'hot.howRising': 'Discussion still growing',
};

const MESSAGES: Record<Locale, Messages> = { zh, en };

export type Translate = (key: MessageKey, vars?: Record<string, string | number>) => string;

/** `t('hot.subtitle', { n: 10 })`: looks up the string and fills `{n}`. */
export function translator(locale: Locale): Translate {
  const dict = MESSAGES[locale] ?? MESSAGES[DEFAULT_LOCALE];
  return (key, vars) => {
    const text = dict[key] ?? MESSAGES[DEFAULT_LOCALE][key] ?? key;
    return vars ? text.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : text;
  };
}

/**
 * Inline pair for page-specific wording: `tr('热点榜', 'Trending')`. Shared
 * strings (navigation, buttons) go in the dictionary above; one-off sentences
 * stay next to the markup that uses them, both languages side by side.
 */
export type Pick2 = <T>(zh: T, en: T) => T;
export const picker = (locale: Locale): Pick2 => (zh, en) => (locale === 'en' ? en : zh);

/** BCP 47 tag for <html lang> and Intl formatting. */
export const htmlLang = (locale: Locale) => (locale === 'en' ? 'en' : 'zh-CN');
