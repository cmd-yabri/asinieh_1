import { Menu, ShieldCheck, ShieldUser, Sparkles } from "lucide-react";
import { NavLink, useLocation } from "react-router-dom";
import logoCream from "../assets/logo-cream.png";
import { useAuth } from "../AuthContext.jsx";
import { Badge } from "@/components/ui/badge.jsx";
import { Button } from "@/components/ui/button.jsx";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu.jsx";
import { Separator } from "@/components/ui/separator.jsx";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet.jsx";
import { NAV_LINKS, getPageMeta } from "@/lib/navigation.js";
import { cn } from "@/lib/utils.js";

function NavItems({ isAdmin, onNavigate }) {
  return NAV_LINKS.filter((link) => !link.adminOnly || isAdmin).map((link) => {
    const Icon = link.icon;
    return (
      <NavLink
        key={link.to}
        to={link.to}
        end={link.to === "/"}
        onClick={onNavigate}
        className={({ isActive }) =>
          cn(
            "group flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold text-white/72 transition-all hover:bg-white/10 hover:text-white",
            isActive && "bg-white text-foreground shadow-sm",
          )
        }
      >
        {({ isActive }) => (
          <>
            <span
              className={cn(
                "rounded-xl p-2",
                isActive
                  ? "bg-accent text-accent-foreground"
                  : "bg-white/8 text-white/80",
              )}
            >
              <Icon className="h-4 w-4" />
            </span>
            <span>{link.label}</span>
          </>
        )}
      </NavLink>
    );
  });
}

function Sidebar({ user, isAdmin, logout, onNavigate }) {
  return (
    <div className="flex h-full min-h-0 flex-col gap-6">
      <div className="rounded-[2rem] border border-white/10 bg-white/8 p-5">
        <img className="mx-auto h-auto w-32" src={logoCream} alt="A SINIEH" />
      </div>

      <nav className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pr-2 scroll-fade">
        <p className="sticky top-0 z-10 bg-[#163c33] px-4 pb-2 text-xs font-semibold uppercase tracking-[0.22em] text-white/44">
          Navigation
        </p>
        <div className="flex flex-col gap-2 pb-1">
          <NavItems isAdmin={isAdmin} onNavigate={onNavigate} />
        </div>
      </nav>

      <div className="rounded-[2rem] border border-white/10 bg-white/8 p-4 text-white/84">
        <Button
          variant="secondary"
          className="w-full bg-white/92 text-foreground hover:bg-white "
          onClick={logout}
        >
          Sign out
        </Button>
      </div>
    </div>
  );
}

export default function Layout({ children }) {
  const { user, isAdmin, logout } = useAuth();
  const location = useLocation();
  const pageMeta = getPageMeta(location.pathname);

  return (
    <div className="min-h-screen">
      <div className="mx-auto flex min-h-screen max-w-[1720px] gap-0 xl:p-4">
        <aside className="hidden w-[290px] shrink-0 xl:block">
          <div className="sticky top-4 h-[calc(100vh-2rem)] overflow-hidden rounded-[2.2rem] bg-[#163c33] p-4 shadow-2xl">
            <Sidebar user={user} isAdmin={isAdmin} logout={logout} />
          </div>
        </aside>

        <div className="flex min-h-screen flex-1 flex-col">
          <header className="sticky top-0 z-30 border-b border-border/80 bg-background/85 backdrop-blur-xl xl:rounded-[2rem] xl:border xl:shadow-sm">
            <div className="flex items-center gap-3 px-4 py-4 sm:px-6 xl:px-8">
              <Sheet>
                <SheetTrigger asChild>
                  <Button variant="outline" size="icon" className="xl:hidden">
                    <Menu className="h-5 w-5" />
                    <span className="sr-only">Open navigation</span>
                  </Button>
                </SheetTrigger>
                <SheetContent
                  side="left"
                  className="overflow-y-auto bg-[#163c33] text-white"
                >
                  <SheetHeader>
                    <SheetTitle className="text-white">
                      Clinic navigation
                    </SheetTitle>
                    <SheetDescription className="text-white/65">
                      Jump between patient care, finance, and inventory
                      workflows.
                    </SheetDescription>
                  </SheetHeader>
                  <Sidebar user={user} isAdmin={isAdmin} logout={logout} />
                </SheetContent>
              </Sheet>

              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-primary">
                  {pageMeta.title}
                </p>
                <p className="mt-1 truncate text-sm text-muted-foreground">
                  {pageMeta.description}
                </p>
              </div>

              <div className="hidden items-center gap-2 md:flex">
                <Badge variant="outline" className="bg-white/70">
                  <Sparkles className="h-3.5 w-3.5" />
                  Dual-currency safe
                </Badge>
                <Badge variant="secondary">
                  {isAdmin ? (
                    <ShieldCheck className="h-3.5 w-3.5" />
                  ) : (
                    <ShieldUser className="h-3.5 w-3.5" />
                  )}
                  {isAdmin ? "Admin view" : "Reception desk"}
                </Badge>
              </div>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="outline"
                    className="gap-3 rounded-full bg-white/85 px-3"
                  >
                    <span className="hidden text-left sm:block">
                      <span className="block text-sm font-semibold text-foreground">
                        {user.username}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {user.role === "ADMIN" ? "Admin" : "Receptionist"}
                      </span>
                    </span>
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-accent text-accent-foreground">
                      {user.username.slice(0, 1).toUpperCase()}
                    </span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuLabel>
                    Signed in as {user.username}
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={logout}>Sign out</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </header>

          <main className="flex-1 px-4 py-6 sm:px-6 xl:px-8 xl:py-8">
            <div className="mx-auto w-full max-w-[1400px]">{children}</div>
          </main>
        </div>
      </div>
    </div>
  );
}
