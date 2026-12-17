"use client";
// Categories and Taxonomy Management

import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MeasurementsTable } from "@/components/Categoriescomponents/measurements-table";
import { TaxTable } from "@/components/Categoriescomponents/tax-table";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Categoriestable } from "@/components/Categoriescomponents/Categoriestable";
import { Subcategorytable } from "@/components/Categoriescomponents/Subcategorytable";
import LocationTable from "@/components/Categoriescomponents/LocationTable";

export default function TableTabs() {
  const [activeTab, setActiveTab] = useState("Category");

  return (
    <ScrollArea className="px-3 sm:px-4 py-2.5 h-[calc(100vh-44px)] pb-4 bg-[#F8FAFC] dark:bg-[#0F172A] text-slate-900 dark:text-slate-100 transition-colors">
      <div className="max-w-[1600px] mx-auto">
      <Tabs
        value={activeTab}
        onValueChange={setActiveTab}
        className="w-full"
      >
        <TabsList className="grid w-full max-w-[320px] grid-cols-2 gap-1.5 mb-2.5 bg-transparent p-0">
          <TabsTrigger
            value="Category"
            onClick={() => setActiveTab("Category")}
            className={`text-xs font-semibold cursor-pointer rounded-lg px-4 py-1.5 transition-colors ${
              activeTab === "Category"
                ? "!bg-[#1E293B] !text-white dark:!bg-[#334155] dark:!text-white border border-transparent dark:border-slate-600"
                : "bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            Category
          </TabsTrigger>
          <TabsTrigger
            value="location"
            onClick={() => setActiveTab("location")}
            className={`text-xs font-semibold cursor-pointer rounded-lg px-4 py-1.5 transition-colors ${
              activeTab === "location"
                ? "!bg-[#1E293B] !text-white dark:!bg-[#334155] dark:!text-white border border-transparent dark:border-slate-600"
                : "bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            Location
          </TabsTrigger>
        </TabsList>

        <TabsContent value="Category" className="mt-0">
          <Categoriestable />
        </TabsContent>
        <TabsContent value="location" className="mt-0">
          <LocationTable/>
        </TabsContent>
      </Tabs>
      </div>
    </ScrollArea>
  );
}
