import Link from "next/link";

const navItems = [
  // { href: "/", label: "OCR Extraction" },
  // { href: "/about", label: "About" },
  // { href: "/interaction", label: "Interaction" },
  // { href: "/dashboard", label: "Dashboard" },
];

export default function Header() {
  return (
    <header className="border-b border-zinc-200 bg-white/80 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 md:flex-nowrap md:px-6">
        <span className="text-base font-semibold tracking-tight text-zinc-900 md:text-lg">
          Assessment Portal
        </span>
        <nav className="flex flex-wrap gap-2 text-xs font-medium text-zinc-600 md:gap-4 md:text-sm">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-full px-3 py-1 transition hover:bg-zinc-100 hover:text-zinc-900"
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}


