"use client";

import Nav from "@/components/Navbarcomponents/Nav";
import Sidenav from "@/components/Navbarcomponents/Sidenav";
import { ScrollArea } from "@/components/ui/scroll-area";
import { HeroUIProvider } from "@heroui/react";
import { ThemeProvider as NextThemesProvider } from "next-themes";
import { usePathname } from "next/navigation";
import ServerStatusGuard from "@/components/System/ServerStatusGuard";

export function NextuiProviderWrapper({ children }) {
  const pathname = usePathname();
  const hideShell = pathname === "/Signin" || pathname === "/server-issue";

  return (
    <HeroUIProvider>
      <NextThemesProvider
        attribute="class"
        defaultTheme="light"
        enableSystem={false}
      >
        <ServerStatusGuard />
        <section className="bg-background text-foreground transition-colors duration-300">
          {!hideShell ? (
            <main className="grid grid-cols-1 md:grid-cols-[auto_minmax(0,1fr)] w-full h-screen overflow-hidden bg-[#F8FAFC] dark:bg-[#0F172A] text-foreground">
              <Sidenav />

              <section className="flex flex-col w-full min-w-0 h-screen overflow-hidden bg-[#F8FAFC] dark:bg-[#0F172A] transition-colors duration-200">
                <Nav />
                <div className="flex-1 min-h-0 w-full min-w-0 overflow-y-auto overflow-x-hidden">
                  {children}
                </div>
              </section>
            </main>
          ) : (
            children
          )}
        </section>
      </NextThemesProvider>
    </HeroUIProvider>
  );
}
