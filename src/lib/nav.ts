import {
  LayoutDashboard,
  FileText,
  PlusCircle,
  DoorOpen,
  CalendarDays,
  Bell,
  UserRound,
  FolderOpen,
  ShieldCheck,
  Building2,
 ClipboardList,
  Wallet,
  ListChecks,
  Users,
  Settings,
  ScrollText,
  BarChart3,
  type LucideIcon,
} from "lucide-react";
import type { RoleCode } from "./constants";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  roles: RoleCode[]; // role yang melihat menu ini
  section: string;
};

export const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, roles: ["STUDENT", "LECTURER", "ADMIN", "FACILITY_ADMIN", "ACTIVITY_ADMIN", "LEADERSHIP", "SUPER_ADMIN"], section: "Umum" },
  { href: "/pengajuan/baru", label: "Buat Pengajuan Baru", icon: PlusCircle, roles: ["STUDENT", "LECTURER", "ADMIN", "FACILITY_ADMIN", "ACTIVITY_ADMIN", "SUPER_ADMIN"], section: "Pengajuan" },
  { href: "/pengajuan", label: "Pengajuan Saya", icon: FileText, roles: ["STUDENT", "LECTURER", "ADMIN", "FACILITY_ADMIN", "ACTIVITY_ADMIN", "SUPER_ADMIN"], section: "Pengajuan" },
  { href: "/ruangan", label: "Daftar Ruangan", icon: DoorOpen, roles: ["STUDENT", "LECTURER", "ADMIN", "FACILITY_ADMIN", "ACTIVITY_ADMIN", "LEADERSHIP", "SUPER_ADMIN"], section: "Sarana" },
  { href: "/kalender", label: "Kalender Ruangan", icon: CalendarDays, roles: ["STUDENT", "LECTURER", "ADMIN", "FACILITY_ADMIN", "ACTIVITY_ADMIN", "LEADERSHIP", "SUPER_ADMIN"], section: "Sarana" },
  { href: "/dokumen", label: "Dokumen Saya", icon: FolderOpen, roles: ["STUDENT", "LECTURER", "ADMIN", "FACILITY_ADMIN", "ACTIVITY_ADMIN", "SUPER_ADMIN"], section: "Umum" },
  { href: "/notifikasi", label: "Notifikasi", icon: Bell, roles: ["STUDENT", "LECTURER", "ADMIN", "FACILITY_ADMIN", "ACTIVITY_ADMIN", "LEADERSHIP", "SUPER_ADMIN"], section: "Umum" },
  { href: "/profil", label: "Profil", icon: UserRound, roles: ["STUDENT", "LECTURER", "ADMIN", "FACILITY_ADMIN", "ACTIVITY_ADMIN", "LEADERSHIP", "SUPER_ADMIN"], section: "Umum" },
  // Admin
  { href: "/admin/dashboard", label: "Dashboard Admin", icon: ShieldCheck, roles: ["ADMIN", "FACILITY_ADMIN", "ACTIVITY_ADMIN", "SUPER_ADMIN"], section: "Administrasi" },
  { href: "/admin/pengajuan", label: "Semua Pengajuan", icon: ClipboardList, roles: ["ADMIN", "FACILITY_ADMIN", "ACTIVITY_ADMIN", "SUPER_ADMIN"], section: "Administrasi" },
  { href: "/admin/kalender", label: "Kalender Semua Ruangan", icon: CalendarDays, roles: ["ADMIN", "FACILITY_ADMIN", "ACTIVITY_ADMIN", "SUPER_ADMIN"], section: "Administrasi" },
  { href: "/admin/gedung", label: "Master Gedung", icon: Building2, roles: ["FACILITY_ADMIN", "ADMIN", "SUPER_ADMIN"], section: "Administrasi" },
  { href: "/admin/ruangan", label: "Master Ruangan", icon: DoorOpen, roles: ["FACILITY_ADMIN", "ADMIN", "SUPER_ADMIN"], section: "Administrasi" },
  { href: "/admin/anggaran", label: "Anggaran", icon: Wallet, roles: ["ADMIN", "ACTIVITY_ADMIN", "SUPER_ADMIN"], section: "Administrasi" },
  { href: "/admin/penugasan", label: "Penugasan Internal", icon: ListChecks, roles: ["ADMIN", "ACTIVITY_ADMIN", "FACILITY_ADMIN", "SUPER_ADMIN"], section: "Administrasi" },
  { href: "/admin/laporan", label: "Laporan", icon: BarChart3, roles: ["ADMIN", "FACILITY_ADMIN", "ACTIVITY_ADMIN", "SUPER_ADMIN"], section: "Administrasi" },
  { href: "/admin/pengguna", label: "Manajemen Pengguna", icon: Users, roles: ["SUPER_ADMIN"], section: "Administrasi" },
  { href: "/admin/pengaturan", label: "Pengaturan Sistem", icon: Settings, roles: ["SUPER_ADMIN"], section: "Administrasi" },
  { href: "/admin/audit", label: "Audit Trail", icon: ScrollText, roles: ["SUPER_ADMIN"], section: "Administrasi" },
  // Pimpinan
  { href: "/pimpinan", label: "Dashboard Pimpinan", icon: BarChart3, roles: ["LEADERSHIP", "SUPER_ADMIN"], section: "Pimpinan" },
];

export function navForRoles(roles: RoleCode[]): NavItem[] {
  return NAV_ITEMS.filter((item) => item.roles.some((r) => roles.includes(r)));
}
