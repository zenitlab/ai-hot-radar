import { metaFor } from '@/lib/page-meta';

export const generateMetadata = metaFor('/changelog', {
  zh: { title: "更新日志", description: "AI 热点雷达 功能更新、问题修复与性能优化记录。追踪产品迭代历史，了解最新版本改进。", share: "AI 热点雷达 功能更新、问题修复与性能优化记录" },
  en: { title: "Changelog", description: "What changed in AI Hot Radar: new features, fixes and improvements, version by version.", share: "New features, fixes and improvements in AI Hot Radar" },
});

export default function ChangelogLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
