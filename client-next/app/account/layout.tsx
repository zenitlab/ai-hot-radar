import { metaFor } from '@/lib/page-meta';

export const generateMetadata = metaFor('/account', {
  zh: { title: "账号与密码" },
  en: { title: "Account & password" },
}, { noindex: true, images: false });

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
