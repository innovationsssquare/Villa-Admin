"use client";

import Nav from "@/components/Navbarcomponents/Nav";
import Sidenav from "@/components/Navbarcomponents/Sidenav";
import { ScrollArea } from "@/components/ui/scroll-area";
import { HeroUIProvider } from "@heroui/react";
import { ThemeProvider as NextThemesProvider } from "next-themes";
import { usePathname } from "next/navigation";

export function NextuiProviderWrapper({ children }) {
  const pathname = usePathname();

  return (
    <HeroUIProvider>
      <NextThemesProvider
        attribute="class"
        defaultTheme="dark"
        enableSystem={false}
      >
        <section className="bg-background text-foreground transition-colors duration-300">
          {pathname !== "/Signin" ? (
            <main className="grid grid-cols-1 md:grid-cols-[auto_minmax(0,1fr)] w-full h-screen overflow-hidden bg-background text-foreground">
              <div className="hidden md:block shrink-0">
                <Sidenav />
              </div>

              <section className="flex flex-col w-full min-w-0 h-screen overflow-hidden bg-[#FAFAFA] dark:bg-[#09090B] transition-colors duration-300">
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
