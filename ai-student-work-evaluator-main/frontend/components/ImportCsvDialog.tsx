import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/components/ui/use-toast";
import { Loader2, Upload, FileText, X, CheckCircle, AlertTriangle, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import backend from "~backend/client";
import type { Student } from "~backend/classroom/types";

interface ImportCsvDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  classroomId: number;
  classroomName: string;
  onStudentsImported: (students: Student[]) => void;
}

export function ImportCsvDialog({ 
  open, 
  onOpenChange, 
  classroomId, 
  classroomName, 
  onStudentsImported 
}: ImportCsvDialogProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [importResult, setImportResult] = useState<{
    studentsCreated: number;
    duplicatesSkipped: number;
    errors: string[];
    totalRowsProcessed: number;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const handleFileSelect = (file: File) => {
    // Validate file type
    if (!file.name.toLowerCase().endsWith('.csv')) {
      toast({
        title: "Invalid file type",
        description: "File type not supported: file must be a CSV",
        variant: "destructive",
      });
      return;
    }

    setSelectedFile(file);
    setImportResult(null);
  };

  const removeFile = () => {
    setSelectedFile(null);
    setImportResult(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = error => reject(error);
    });
  };

  const handleImport = async () => {
    if (!selectedFile) return;

    setIsImporting(true);
    try {
      // Convert file to base64
      const base64 = await fileToBase64(selectedFile);
      const base64Data = base64.split(",")[1]; // Remove data:text/csv;base64, prefix

      // Call import API
      const result = await backend.classroom.importCsv({
        classroomId,
        csvData: base64Data,
        filename: selectedFile.name,
      });

      setImportResult(result);

      // Show success toast
      if (result.studentsCreated > 0) {
        toast({
          title: "Import successful",
          description: `${result.studentsCreated} student${result.studentsCreated !== 1 ? 's' : ''} imported successfully.`,
        });

        // Refresh the classroom data to show new students
        try {
          const classroomResponse = await backend.classroom.getClassroom({ id: classroomId });
          onStudentsImported(classroomResponse.students);
        } catch (error) {
          console.error("Failed to refresh classroom data:", error);
        }
      } else if (result.errors.length > 0) {
        toast({
          title: "Import completed with errors",
          description: "Some rows could not be processed. Check the results below.",
          variant: "destructive",
        });
      } else {
        toast({
          title: "No new students imported",
          description: "All students in the CSV already exist in the classroom.",
        });
      }
    } catch (error) {
      console.error("Import error:", error);
      toast({
        title: "Import failed",
        description: error instanceof Error ? error.message : "Failed to import CSV file. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsImporting(false);
    }
  };

  const handleClose = () => {
    if (!isImporting) {
      setSelectedFile(null);
      setImportResult(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      onOpenChange(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle>Import Class Roster</DialogTitle>
          <DialogDescription>
            Upload a CSV file to import students into {classroomName}. The CSV should have columns for Student Number, First Name, and Last Name.
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-6 py-4">
          {/* CSV Format Information */}
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <h4 className="font-medium text-blue-900 mb-2">Required CSV Format</h4>
            <div className="text-sm text-blue-800 space-y-1">
              <p><strong>Column 1:</strong> Student Number</p>
              <p><strong>Column 2:</strong> First Name</p>
              <p><strong>Column 3:</strong> Last Name</p>
              <p className="mt-2 text-xs">The first row should contain headers and will be ignored during import.</p>
            </div>
          </div>

          {/* File Upload Section */}
          {!selectedFile && !importResult && (
            <div>
              <Button
                type="button"
                variant="outline"
                className="w-full h-24 flex flex-col items-center justify-center gap-2 border-dashed"
                onClick={() => fileInputRef.current?.click()}
                disabled={isImporting}
              >
                <Upload className="h-8 w-8" />
                <span>Select CSV File</span>
              </Button>
              <p className="text-xs text-gray-500 mt-2 text-center">
                Only .csv files are supported
              </p>
            </div>
          )}

          {/* Selected File Display */}
          {selectedFile && !importResult && (
            <div className="border rounded-lg p-4 bg-gray-50">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FileText className="h-5 w-5 text-gray-600" />
                  <div>
                    <p className="font-medium">{selectedFile.name}</p>
                    <p className="text-sm text-gray-600">
                      {(selectedFile.size / 1024).toFixed(1)} KB
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={removeFile}
                  className="h-8 w-8 p-0 text-red-500 hover:text-red-700"
                  disabled={isImporting}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}

          {/* Import Results */}
          {importResult && (
            <div className="space-y-4">
              <h4 className="font-medium">Import Results</h4>
              
              {/* Summary */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-green-50 border border-green-200 rounded-lg p-3 text-center">
                  <div className="flex items-center justify-center mb-1">
                    <CheckCircle className="h-5 w-5 text-green-600" />
                  </div>
                  <div className="text-2xl font-bold text-green-700">{importResult.studentsCreated}</div>
                  <div className="text-xs text-green-600">Created</div>
                </div>
                
                <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 text-center">
                  <div className="flex items-center justify-center mb-1">
                    <Users className="h-5 w-5 text-yellow-600" />
                  </div>
                  <div className="text-2xl font-bold text-yellow-700">{importResult.duplicatesSkipped}</div>
                  <div className="text-xs text-yellow-600">Skipped</div>
                </div>
                
                <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-center">
                  <div className="flex items-center justify-center mb-1">
                    <AlertTriangle className="h-5 w-5 text-red-600" />
                  </div>
                  <div className="text-2xl font-bold text-red-700">{importResult.errors.length}</div>
                  <div className="text-xs text-red-600">Errors</div>
                </div>
                
                <div className="bg-gray-50 border border-gray-200 rounded-lg p-3 text-center">
                  <div className="flex items-center justify-center mb-1">
                    <FileText className="h-5 w-5 text-gray-600" />
                  </div>
                  <div className="text-2xl font-bold text-gray-700">{importResult.totalRowsProcessed}</div>
                  <div className="text-xs text-gray-600">Total Rows</div>
                </div>
              </div>

              {/* Errors */}
              {importResult.errors.length > 0 && (
                <div className="space-y-2">
                  <h5 className="font-medium text-red-700">Errors:</h5>
                  <div className="bg-red-50 border border-red-200 rounded-lg p-3 max-h-32 overflow-y-auto">
                    <ul className="text-sm text-red-800 space-y-1">
                      {importResult.errors.map((error, index) => (
                        <li key={index}>• {error}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              {/* Success Message */}
              {importResult.studentsCreated > 0 && (
                <div className="bg-green-50 border border-green-200 rounded-lg p-3">
                  <p className="text-sm text-green-800">
                    Successfully imported {importResult.studentsCreated} student{importResult.studentsCreated !== 1 ? 's' : ''} into the classroom.
                    {importResult.duplicatesSkipped > 0 && ` ${importResult.duplicatesSkipped} duplicate${importResult.duplicatesSkipped !== 1 ? 's' : ''} were skipped.`}
                  </p>
                </div>
              )}
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept=".csv"
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.[0]) {
                handleFileSelect(e.target.files[0]);
              }
            }}
          />
        </div>

        <DialogFooter>
          <Button 
            type="button" 
            variant="outline" 
            onClick={handleClose}
            disabled={isImporting}
          >
            {importResult ? 'Close' : 'Cancel'}
          </Button>
          {selectedFile && !importResult && (
            <Button 
              onClick={handleImport} 
              disabled={isImporting}
              className="flex items-center gap-2"
            >
              {isImporting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Importing...
                </>
              ) : (
                <>
                  <Upload className="h-4 w-4" />
                  Import Students
                </>
              )}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
