import { useState } from "react";
import { Languages, Menu, ShieldCheck, ShieldUser, Sparkles } from "lucide-react";
import { useTranslation } from "react-i18next";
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
  const { t } = useTranslation();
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
            <span>{t(link.labelKey)}</span>
          </>
        )}
      </NavLink>
    );
  });
}

function Sidebar({ user, isAdmin, logout, onNavigate }) {
  const { t } = useTranslation();
  return (
    <div className="flex h-full min-h-0 flex-col gap-6">
      <div className="rounded-[2rem] border border-white/10 bg-white/8 p-5">
        <img className="mx-auto h-auto w-32" src={logoCream} alt="A SINIEH" />
      </div>

      <nav className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pr-2 scroll-fade">
        <p className="sticky top-0 z-10 bg-[#163c33] px-4 pb-2 text-xs font-semibold uppercase tracking-[0.22em] text-white/44">
          {t("nav.navigation")}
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
          {t("nav.signOut")}
        </Button>
      </div>
    </div>
  );
}

function LanguageSwitcher() {
  const { t, i18n } = useTranslation();
  const nextLang = i18n.language === "ar" ? "en" : "ar";
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="icon" title={t("layout.language")}>
          <Languages className="h-4 w-4" />
          <span className="sr-only">{t("layout.language")}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>{t("layout.language")}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => i18n.changeLanguage("en")}>
          {t("layout.english")}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => i18n.changeLanguage("ar")}>
          {t("layout.arabic")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export default function Layout({ children }) {
  const { user, isAdmin, logout } = useAuth();
  const { t } = useTranslation();
  const location = useLocation();
  const pageMeta = getPageMeta(location.pathname, t);
  const [navOpen, setNavOpen] = useState(false);

  return (
    <div className="min-h-screen">
      <div className="mx-auto flex min-h-screen max-w-[1720px] gap-0 xl:p-4">
        <aside className="hidden w-[290px] shrink-0 xl:block">
          <div className="sticky top-4 h-[calc(100vh-2rem)] overflow-hidden rounded-[2.2rem] bg-[#163c33] p-4 shadow-2xl">
            <Sidebar user={user} isAdmin={isAdmin} logout={logout} />
          </div>
        </aside>

        {/* min-w-0 is load-bearing: a flex item defaults to min-width:auto,
            so this column refused to shrink below the intrinsic width of its
            widest child and pushed the page to ~672px on a 390px phone. The
            result was a sideways-scrolling layout — most obvious in Arabic,
            where the overflow runs off the reading edge and the page looks
            like it has slipped out of position. */}
        <div className="flex min-h-screen min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 border-b border-border/80 bg-background/85 backdrop-blur-xl xl:rounded-[2rem] xl:border xl:shadow-sm">
            <div className="flex items-center gap-3 px-4 py-4 sm:px-6 xl:px-8">
              {/* Controlled so tapping a destination closes the drawer.
                  Uncontrolled, the panel stayed open on top of the page
                  you had just navigated to, which looked like the menu
                  was doing nothing at all. */}
              <Sheet open={navOpen} onOpenChange={setNavOpen}>
                <SheetTrigger asChild>
                  <Button variant="outline" size="icon" className="xl:hidden">
                    <Menu className="h-5 w-5" />
                    <span className="sr-only">{t("layout.openNavigation")}</span>
                  </Button>
                </SheetTrigger>
                <SheetContent
                  side="start"
                  className="flex flex-col overflow-y-auto bg-[#163c33] text-white"
                >
                  <SheetHeader>
                    <SheetTitle className="text-white">
                      {t("layout.clinicNavigation")}
                    </SheetTitle>
                    <SheetDescription className="text-white/65">
                      {t("layout.navDrawerDesc")}
                    </SheetDescription>
                  </SheetHeader>
                  <div className="min-h-0 flex-1">
                    <Sidebar
                      user={user}
                      isAdmin={isAdmin}
                      logout={logout}
                      onNavigate={() => setNavOpen(false)}
                    />
                  </div>
                </SheetContent>
              </Sheet>

              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-primary">
                  {pageMeta.title}
                </p>
                <p className="mt-1 hidden truncate text-sm text-muted-foreground sm:block">
                  {pageMeta.description}
                </p>
              </div>

              <div className="hidden items-center gap-2 md:flex">
                <Badge variant="outline" className="bg-white/70">
                  <Sparkles className="h-3.5 w-3.5" />
                  {t("layout.dualCurrencySafe")}
                </Badge>
                <Badge variant="secondary">
                  {isAdmin ? (
                    <ShieldCheck className="h-3.5 w-3.5" />
                  ) : (
                    <ShieldUser className="h-3.5 w-3.5" />
                  )}
                  {isAdmin ? t("layout.adminView") : t("layout.receptionDesk")}
                </Badge>
              </div>

              <LanguageSwitcher />

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="outline"
                    className="gap-3 rounded-full bg-white/85 px-3"
                  >
                    <span className="hidden text-start sm:block">
                      <span className="block text-sm font-semibold text-foreground">
                        {user.username}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {user.role === "ADMIN" ? t("layout.admin") : t("layout.receptionist")}
                      </span>
                    </span>
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-accent text-accent-foreground">
                      {user.username.slice(0, 1).toUpperCase()}
                    </span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuLabel>
                    {t("layout.signedInAs", { name: user.username })}
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={logout}>{t("nav.signOut")}</DropdownMenuItem>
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
