import { metaFor } from '@/lib/page-meta';

export const generateMetadata = metaFor('/login', {
  zh: { title: "登录" },
  en: { title: "Sign in" },
}, { noindex: true, images: false });

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
