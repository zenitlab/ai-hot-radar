import { metaFor } from '@/lib/page-meta';

// Not linked from navigation and never indexed. Access is decided by the
// backend (AdminGuard), not by the URL being unknown.
export const generateMetadata = metaFor('/admin', {
  zh: { title: "管理后台" },
  en: { title: "Admin" },
}, { noindex: true, images: false });

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
