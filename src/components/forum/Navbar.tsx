"use client";

import { MegaNavbar } from "@/components/MegaNavbar";
import type { SessionUser } from "@/lib/auth";

export interface NavbarProps {
  user?: SessionUser | null;
  initialUser?: SessionUser | null;
}

export function Navbar({ user, initialUser }: NavbarProps) {
  return <MegaNavbar initialUser={user !== undefined ? user : initialUser} />;
}

export default Navbar;
