import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/components/ui/use-toast";
import { Loader2, Download, FileText, Users, BarChart3, AlertTriangle, Database } from "lucide-react";
import backend from "~backend/client";

interface ClassReportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  assignmentId: number;
  assignmentName: string;
  classroomName: string;
}

export function ClassReportDialog({ 
  open, 
  onOpenChange, 
  assignmentId, 
  assignmentName, 
  classroomName 
}: ClassReportDialogProps) {
  const [includeClassAverage, setIncludeClassAverage] = useState(false);
  const [includeIndividualMarks, setIncludeIndividualMarks] = useState(false);
  const [includeDistribution, setIncludeDistribution] = useState(false);
  const [includeMisconceptions, setIncludeMisconceptions] = useState(false);
  const [format, setFormat] = useState<'pdf' | 'docx' | 'txt' | 'json' | ''>("");
  const [isGenerating, setIsGenerating] = useState(false);
  const { toast } = useToast();

  const hasSelectedContent = includeClassAverage || includeIndividualMarks || includeDistribution || includeMisconceptions;
  const canGenerate = (hasSelectedContent || format === 'json') && format !== "";

  const handleGenerate = async () => {
    if (!canGenerate) return;

    setIsGenerating(true);
    try {
      console.log("Generating class report with params:", {
        assignmentId,
        includeClassAverage,
        includeIndividualMarks,
        includeDistribution,
        includeMisconceptions,
        format,
      });

      const response = await backend.evaluation.generateClassReport({
        assignmentId,
        includeClassAverage,
        includeIndividualMarks,
        includeDistribution,
        includeMisconceptions,
        format: format as 'pdf' | 'docx' | 'txt' | 'json',
      });

      console.log("Received response:", response);

      // Create and download the file
      const binaryData = atob(response.reportData);
      const bytes = new Uint8Array(binaryData.length);
      for (let i = 0; i < binaryData.length; i++) {
        bytes[i] = binaryData.charCodeAt(i);
      }
      
      const blob = new Blob([bytes], { type: response.contentType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = response.filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      const reportType = format === 'json' ? 'master data file' : 'class report';
      toast({
        title: "Report generated",
        description: `${reportType} for "${assignmentName}" has been downloaded successfully.`,
      });

      onOpenChange(false);
    } catch (error) {
      console.error("Failed to generate report:", error);
      toast({
        title: "Generation failed",
        description: "Could not generate the class report. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleClose = () => {
    if (!isGenerating) {
      onOpenChange(false);
    }
  };

  const isJsonFormat = format === 'json';

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Generate Class Assessment Report</DialogTitle>
          <DialogDescription>
            Create a comprehensive overview report for the entire class's performance on this assignment, or download the raw master data.
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-6 py-4">
          {/* Assignment Info */}
          <div className="bg-gray-50 rounded-lg p-3">
            <div className="text-sm">
              <div><strong>Assignment:</strong> {assignmentName}</div>
              <div><strong>Classroom:</strong> {classroomName}</div>
            </div>
          </div>

          {/* Format Selection */}
          <div className="space-y-2">
            <Label htmlFor="format" className="text-base font-medium">
              Output Format <span className="text-red-500">*</span>
            </Label>
            <Select
              value={format}
              onValueChange={(value: 'pdf' | 'docx' | 'txt' | 'json') => setFormat(value)}
              required
            >
              <SelectTrigger>
                <SelectValue placeholder="Select file format" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="txt">
                  <div className="flex items-center gap-2">
                    <FileText className="h-4 w-4" />
                    Text Report (.txt)
                  </div>
                </SelectItem>
                <SelectItem value="pdf">
                  <div className="flex items-center gap-2">
                    <FileText className="h-4 w-4" />
                    Text Report (.pdf - coming soon)
                  </div>
                </SelectItem>
                <SelectItem value="docx">
                  <div className="flex items-center gap-2">
                    <FileText className="h-4 w-4" />
                    Text Report (.docx - coming soon)
                  </div>
                </SelectItem>
                <SelectItem value="json">
                  <div className="flex items-center gap-2">
                    <Database className="h-4 w-4" />
                    Raw Master Data (.json)
                  </div>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Content Selection - Only show for non-JSON formats */}
          {!isJsonFormat && (
            <div className="space-y-4">
              <Label className="text-base font-medium">Select content to include:</Label>
              
              <div className="space-y-3">
                <div className="flex items-start space-x-3">
                  <Checkbox
                    id="classAverage"
                    checked={includeClassAverage}
                    onCheckedChange={(checked) => setIncludeClassAverage(checked as boolean)}
                  />
                  <div className="space-y-1">
                    <Label htmlFor="classAverage" className="flex items-center gap-2 cursor-pointer">
                      <BarChart3 className="h-4 w-4" />
                      Class Average
                    </Label>
                    <p className="text-sm text-gray-600">
                      Include the calculated average score (as a fraction and percentage) for the entire class.
                    </p>
                  </div>
                </div>

                <div className="flex items-start space-x-3">
                  <Checkbox
                    id="individualMarks"
                    checked={includeIndividualMarks}
                    onCheckedChange={(checked) => setIncludeIndividualMarks(checked as boolean)}
                  />
                  <div className="space-y-1">
                    <Label htmlFor="individualMarks" className="flex items-center gap-2 cursor-pointer">
                      <Users className="h-4 w-4" />
                      Individual Student Marks
                    </Label>
                    <p className="text-sm text-gray-600">
                      Include a detailed list of all students with their names, student numbers, and final scores.
                    </p>
                  </div>
                </div>

                <div className="flex items-start space-x-3">
                  <Checkbox
                    id="distribution"
                    checked={includeDistribution}
                    onCheckedChange={(checked) => setIncludeDistribution(checked as boolean)}
                  />
                  <div className="space-y-1">
                    <Label htmlFor="distribution" className="flex items-center gap-2 cursor-pointer">
                      <BarChart3 className="h-4 w-4" />
                      Performance Distribution Graph
                    </Label>
                    <p className="text-sm text-gray-600">
                      Include a bar chart showing the distribution of grades across different score ranges.
                    </p>
                  </div>
                </div>

                <div className="flex items-start space-x-3">
                  <Checkbox
                    id="misconceptions"
                    checked={includeMisconceptions}
                    onCheckedChange={(checked) => setIncludeMisconceptions(checked as boolean)}
                  />
                  <div className="space-y-1">
                    <Label htmlFor="misconceptions" className="flex items-center gap-2 cursor-pointer">
                      <AlertTriangle className="h-4 w-4" />
                      Common Misconceptions Summary
                    </Label>
                    <p className="text-sm text-gray-600">
                      Include a summary of the most common errors and lowest-scoring questions across the class.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* JSON Format Info */}
          {isJsonFormat && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
              <div className="flex items-start gap-2">
                <Database className="h-5 w-5 text-blue-600 mt-0.5" />
                <div>
                  <h4 className="font-medium text-blue-900">Raw Master Data</h4>
                  <p className="text-sm text-blue-800 mt-1">
                    This will download the complete master aggregation data file in JSON format, containing all calculated statistics, individual scores, and analysis data.
                  </p>
                </div>
              </div>
            </div>
          )}

          {!isJsonFormat && !hasSelectedContent && (
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
              <p className="text-sm text-yellow-800">
                Please select at least one content section to include in the report.
              </p>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button 
            type="button" 
            variant="outline" 
            onClick={handleClose}
            disabled={isGenerating}
          >
            Cancel
          </Button>
          <Button 
            onClick={handleGenerate} 
            disabled={!canGenerate || isGenerating}
            className="flex items-center gap-2"
          >
            {isGenerating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Generating...
              </>
            ) : (
              <>
                <Download className="h-4 w-4" />
                Download {isJsonFormat ? 'Data' : 'Report'}
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
