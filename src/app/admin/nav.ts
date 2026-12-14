import type { NavItem } from "@/components/dash-shell";

export const ADMIN_NAV: NavItem[] = [
  { href: "/admin", label: "الرئيسية" },
  { href: "/admin/users", label: "المستخدمون" },
  { href: "/admin/structure", label: "المراحل والصفوف والمواد" },
  { href: "/admin/courses", label: "الكورسات" },
  { href: "/admin/subscriptions", label: "الاشتراكات" },
  { href: "/admin/exams", label: "الامتحانات" },
  { href: "/admin/bank", label: "بنك الأسئلة" },
  { href: "/admin/announcements", label: "الإعلانات" },
  { href: "/admin/support", label: "الدعم الفني" },
  { href: "/admin/reports", label: "التقارير والمدفوعات" },
  { href: "/admin/notifications", label: "الإشعارات" },
  { href: "/admin/profile", label: "ملفي الشخصي" },
  { href: "/admin/settings", label: "إعدادات المنصة", superOnly: true },
];
export const TEACHER_NAV: NavItem[] = [
  { href: "/teacher", label: "الرئيسية" },
  { href: "/teacher/courses", label: "كورساتي" },
  { href: "/teacher/students", label: "طلابي وتقدمهم" },
  { href: "/teacher/exams", label: "الامتحانات" },
  { href: "/teacher/bank", label: "بنك الأسئلة" },
  { href: "/teacher/announcements", label: "الإعلانات" },
  { href: "/teacher/support", label: "الدعم الفني" },
  { href: "/teacher/notifications", label: "الإشعارات" },
  { href: "/teacher/profile", label: "ملفي الشخصي" },
];
