import { ScrollArea } from "@/components/ui/scroll-area";
import { PlusCircle } from "lucide-react";

export default function AddPropertyPage() {
  return (
    <ScrollArea className="h-[calc(100vh-44px)] pb-14 bg-slate-50 dark:bg-[#0F172A] text-slate-900 dark:text-slate-100 transition-colors">
      <div className="max-w-4xl mx-auto p-8 text-center flex flex-col items-center justify-center min-h-[60vh]">
        <div className="w-16 h-16 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-[#1E293B] dark:text-slate-100 mb-4 shadow-sm">
          <PlusCircle className="h-8 w-8" />
        </div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-neutral-100 mb-2">Add New Property</h1>
        <p className="text-gray-500 dark:text-neutral-400 max-w-md">
          Property listing creation workflow is managed under the Property Management section.
        </p>
      </div>
    </ScrollArea>
  );
}
