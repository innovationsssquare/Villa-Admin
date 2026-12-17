import Ownerstats from "@/components/Productsellercomponents/Ownerstat";
import Statcard from "@/components/Productsellercomponents/Statcard";
import SellersManagement from "@/components/Productsellercomponents/sellers-management";
import { ScrollArea } from "@/components/ui/scroll-area";
import React from "react";

const page = () => {
  return (
    <ScrollArea className="pb-4 bg-[#F8FAFC] dark:bg-[#0F172A] h-[calc(100vh-44px)] text-slate-900 dark:text-slate-100 transition-colors">
     <section className="max-w-[1600px] mx-auto px-3 sm:px-4 py-2.5 space-y-2.5">
      <Ownerstats/>

      <SellersManagement />
     </section>
    </ScrollArea>
  );
};

export default page;
