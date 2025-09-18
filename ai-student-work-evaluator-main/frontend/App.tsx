import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ClassroomTab } from "./components/ClassroomTab";
import { UploadTab } from "./components/UploadTab";
import { ReportsTab } from "./components/ReportsTab";
import { AdminTab } from "./components/AdminTab";
import { Toaster } from "@/components/ui/toaster";

export default function App() {
  const [activeTab, setActiveTab] = useState("classroom");

  const handleEvaluationComplete = () => {
    setActiveTab("reports");
  };

  const handleEvaluationDeleted = () => {
    // Refresh reports tab when an evaluation is deleted
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50">
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-6xl mx-auto">
          <h1 className="text-3xl font-bold text-gray-900 mb-8 text-center">
            AI Student Work Evaluator
          </h1>
          
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="classroom">Classroom</TabsTrigger>
              <TabsTrigger value="upload">Upload</TabsTrigger>
              <TabsTrigger value="reports">Reports</TabsTrigger>
              <TabsTrigger value="admin">Admin</TabsTrigger>
            </TabsList>
            
            <TabsContent value="classroom" className="mt-6">
              <ClassroomTab />
            </TabsContent>
            
            <TabsContent value="upload" className="mt-6">
              <UploadTab onComplete={handleEvaluationComplete} />
            </TabsContent>
            
            <TabsContent value="reports" className="mt-6">
              <ReportsTab onEvaluationDeleted={handleEvaluationDeleted} />
            </TabsContent>
            
            <TabsContent value="admin" className="mt-6">
              <AdminTab />
            </TabsContent>
          </Tabs>
        </div>
      </div>
      <Toaster />
    </div>
  );
}
