"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Trophy, Activity, Users, Sparkles, Plus } from "lucide-react";

const links = [
  { href: "/", label: "Rankings", icon: Trophy },
  { href: "/matches", label: "Matches", icon: Activity },
  { href: "/players", label: "Players", icon: Users },
  { href: "/insights", label: "Insights", icon: Sparkles },
];

export default function Nav() {
  const path = usePathname();

  return (
    <>
      {/* Desktop top nav */}
      <header className="hidden md:flex items-center justify-between border-b border-gray-200 bg-white px-8 py-3 sticky top-0 z-40">
        <Link href="/" className="flex items-center gap-2 font-bold text-lg text-gray-900">
          🏓 ATPLista
        </Link>
        <nav className="flex items-center gap-6">
          {links.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              className={`text-sm font-medium transition-colors ${
                path === href ? "text-green-600" : "text-gray-600 hover:text-gray-900"
              }`}
            >
              {label}
            </Link>
          ))}
        </nav>
        <Link
          href="/matches/new"
          className="flex items-center gap-1.5 bg-green-600 hover:bg-green-700 text-white text-sm font-semibold px-4 py-2 rounded-lg transition-colors"
        >
          <Plus size={16} />
          Add Match
        </Link>
      </header>

      {/* Mobile top bar */}
      <header className="md:hidden flex items-center justify-between bg-white border-b border-gray-200 px-4 py-3 sticky top-0 z-40">
        <Link href="/" className="font-bold text-base text-gray-900">
          🏓 ATPLista
        </Link>
        <Link
          href="/matches/new"
          className="flex items-center gap-1 bg-green-600 text-white text-xs font-semibold px-3 py-1.5 rounded-lg"
        >
          <Plus size={14} />
          Add Match
        </Link>
      </header>

      {/* Mobile bottom tab bar */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 flex items-center justify-around z-40 safe-bottom">
        {links.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className={`flex flex-col items-center gap-0.5 py-2 px-4 text-xs font-medium transition-colors ${
              path === href ? "text-green-600" : "text-gray-500"
            }`}
          >
            <Icon size={20} />
            {label}
          </Link>
        ))}
      </nav>
    </>
  );
}
