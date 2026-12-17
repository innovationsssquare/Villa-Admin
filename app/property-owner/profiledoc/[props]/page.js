import SellerDocProfile from "@/components/Productsellercomponents/SellerDocProfile";
import { ScrollArea } from "@/components/ui/scroll-area";
import React from "react";

const page = () => {
  return (
    <ScrollArea className="pb-14 h-[calc(100vh-44px)] bg-gray-50 dark:bg-[#0F172A] text-neutral-900 dark:text-neutral-100 transition-colors">
      <SellerDocProfile/>
    </ScrollArea>
  );
};

export default page;
