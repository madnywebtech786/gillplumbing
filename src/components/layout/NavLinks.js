import { ROLES } from "@/constants/roles";

export const ADMIN_NAV_LINKS = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/today", label: "Today's Work" },
  { href: "/inquiries", label: "Inquiries" },
  { href: "/bookings", label: "Bookings" },
  { href: "/daily-reports", label: "Job Reports" },
  { href: "/ledger", label: "Balance Sheet" },
  { href: "/employees", label: "Employees" },
  { href: "/reports", label: "Reports" },
  { href: "/audit", label: "Audit Log" },
];

export const EMPLOYEE_NAV_LINKS = [
  { href: "/dashboard", label: "My Dashboard" },
  { href: "/today", label: "Today's Work" },
  { href: "/inquiries", label: "Inquiries" },
  { href: "/bookings", label: "Bookings" },
  { href: "/daily-reports", label: "My Daily Reports" },
];

export function getNavLinksForRole(role) {
  return role === ROLES.ADMIN ? ADMIN_NAV_LINKS : EMPLOYEE_NAV_LINKS;
}
