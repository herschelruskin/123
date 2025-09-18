import { useState, useRef } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/use-toast";
import { Upload, FileText, Loader2, CheckCircle, BookOpen, GraduationCap } from "lucide-react";
import backend from "~backend/client";
import type { Curriculum } from "~backend/curriculum/types";

const GRADE_LEVELS = Array.from({ length: 12 }, (_, i) => i + 1);

const SUBJECTS = [
  "Math",
  "English",
  "Science",
  "Chemistry",
  "Biology",
  "Physics",
  "History",
  "Geography",
  "Art",
  "Music",
  "Physical Education",
  "Computer Science",
];

const JURISDICTIONS = [
  "Ontario",
  "British Columbia",
  "Alberta",
  "Saskatchewan",
  "Manitoba",
  "Quebec",
  "New Brunswick",
  "Nova Scotia",
  "Prince Edward Island",
  "Newfoundland and Labrador",
  "Northwest Territories",
  "Nunavut",
  "Yukon",
];

export function AdminTab() {
  const [curriculums, setCurriculums] = useState<Curriculum[]>([]);
  const [isLoadingCurriculums, setIsLoadingCurriculums] = useState(false);
  const [name, setName] = useState("");
  const [jurisdiction, setJurisdiction] = useState("");
  const [gradeLevel, setGradeLevel] = useState<number | null>(null);
  const [subject, setSubject] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const loadCurriculums = async () => {
    setIsLoadingCurriculums(true);
    try {
      const response = await backend.curriculum.listCurriculums();
      setCurriculums(response.curriculums);
    } catch (error) {
      console.error("Failed to load curriculums:", error);
      toast({
        title: "Failed to load curriculums",
        description: "Could not load existing curriculums. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoadingCurriculums(false);
    }
  };

  const handleFileSelect = (file: File) => {
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      toast({
        title: "Invalid file type",
        description: "Please select a PDF file.",
        variant: "destructive",
      });
      return;
    }

    setSelectedFile(file);
    setUploadSuccess(false);
  };

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = error => reject(error);
    });
  };

  const handleUpload = async () => {
    if (!selectedFile || !name.trim() || !jurisdiction || !gradeLevel || !subject) {
      toast({
        title: "Missing information",
        description: "Please fill in all required fields and select a PDF file.",
        variant: "destructive",
      });
      return;
    }

    setIsUploading(true);
    try {
      // Convert file to base64
      const base64 = await fileToBase64(selectedFile);
      const base64Data = base64.split(",")[1]; // Remove data:application/pdf;base64, prefix

      // Upload curriculum
      const curriculum = await backend.curriculum.uploadCurriculum({
        name: name.trim(),
        jurisdiction,
        gradeLevel,
        subject,
        document: base64Data,
        filename: selectedFile.name,
      });

      toast({
        title: "Curriculum uploaded successfully",
        description: `${curriculum.expectations.length} curriculum expectations extracted from the document.`,
      });

      // Reset form
      setName("");
      setJurisdiction("");
      setGradeLevel(null);
      setSubject("");
      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      setUploadSuccess(true);

      // Refresh curriculum list
      await loadCurriculums();

    } catch (error) {
      console.error("Upload error:", error);
      toast({
        title: "Upload failed",
        description: error instanceof Error ? error.message : "Failed to upload curriculum document. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsUploading(false);
    }
  };

  const removeFile = () => {
    setSelectedFile(null);
    setUploadSuccess(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  return (
    <div className="space-y-6">
      {/* Upload Curriculum Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <GraduationCap className="h-5 w-5" />
            Upload Curriculum Document
          </CardTitle>
          <CardDescription>
            Upload a PDF curriculum document to extract and structure curriculum expectations for evaluation mapping.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            {/* Curriculum Name */}
            <div className="space-y-2">
              <Label htmlFor="name">
                Curriculum Name <span className="text-red-500">*</span>
              </Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Ontario Grade 9 Science - 2024"
                required
              />
            </div>

            {/* Jurisdiction */}
            <div className="space-y-2">
              <Label htmlFor="jurisdiction">
                Jurisdiction <span className="text-red-500">*</span>
              </Label>
              <Select
                value={jurisdiction}
                onValueChange={setJurisdiction}
                required
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select jurisdiction" />
                </SelectTrigger>
                <SelectContent>
                  {JURISDICTIONS.map((jur) => (
                    <SelectItem key={jur} value={jur}>
                      {jur}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Grade Level */}
            <div className="space-y-2">
              <Label htmlFor="gradeLevel">
                Grade Level <span className="text-red-500">*</span>
              </Label>
              <Select
                value={gradeLevel?.toString() || ""}
                onValueChange={(value) => setGradeLevel(parseInt(value))}
                required
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select grade level" />
                </SelectTrigger>
                <SelectContent>
                  {GRADE_LEVELS.map((grade) => (
                    <SelectItem key={grade} value={grade.toString()}>
                      Grade {grade}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Subject */}
            <div className="space-y-2">
              <Label htmlFor="subject">
                Subject <span className="text-red-500">*</span>
              </Label>
              <Select
                value={subject}
                onValueChange={setSubject}
                required
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select subject" />
                </SelectTrigger>
                <SelectContent>
                  {SUBJECTS.map((subj) => (
                    <SelectItem key={subj} value={subj}>
                      {subj}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* File Upload */}
          <div className="space-y-4">
            <Label>
              Curriculum Document <span className="text-red-500">*</span>
            </Label>
            
            {!selectedFile ? (
              <div>
                <Button
                  type="button"
                  variant="outline"
                  className="w-full h-32 flex flex-col items-center justify-center gap-2 border-dashed"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploading}
                >
                  <Upload className="h-8 w-8" />
                  <span>Select PDF Document</span>
                </Button>
                <p className="text-xs text-gray-500 mt-2">
                  Upload a PDF file containing curriculum expectations
                </p>
              </div>
            ) : (
              <div className="border rounded-lg p-4 bg-gray-50">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <FileText className="h-5 w-5 text-gray-600" />
                    <div>
                      <p className="font-medium">{selectedFile.name}</p>
                      <p className="text-sm text-gray-600">
                        {(selectedFile.size / 1024 / 1024).toFixed(2)} MB
                      </p>
                    </div>
                  </div>
                  {uploadSuccess ? (
                    <CheckCircle className="h-5 w-5 text-green-600" />
                  ) : (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={removeFile}
                      disabled={isUploading}
                    >
                      Remove
                    </Button>
                  )}
                </div>
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf"
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.[0]) {
                  handleFileSelect(e.target.files[0]);
                }
              }}
            />
          </div>

          {/* Upload Button */}
          <div className="pt-4">
            <Button
              onClick={handleUpload}
              disabled={!selectedFile || !name.trim() || !jurisdiction || !gradeLevel || !subject || isUploading}
              className="flex items-center gap-2"
            >
              {isUploading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Processing Document...
                </>
              ) : (
                <>
                  <Upload className="h-4 w-4" />
                  Upload & Process Curriculum
                </>
              )}
            </Button>
          </div>

          {uploadSuccess && (
            <div className="bg-green-50 border border-green-200 rounded-lg p-3">
              <p className="text-sm text-green-800">
                Curriculum document uploaded and processed successfully! The expectations have been extracted and are now available for assignment evaluation mapping.
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Existing Curriculums Section */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <BookOpen className="h-5 w-5" />
                Existing Curriculums
              </CardTitle>
              <CardDescription>
                View all uploaded curriculum documents and their extracted expectations.
              </CardDescription>
            </div>
            <Button
              variant="outline"
              onClick={loadCurriculums}
              disabled={isLoadingCurriculums}
              className="flex items-center gap-2"
            >
              {isLoadingCurriculums ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <BookOpen className="h-4 w-4" />
              )}
              Refresh
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {isLoadingCurriculums ? (
            <div className="text-center py-8">
              <Loader2 className="h-8 w-8 animate-spin mx-auto mb-2" />
              <p className="text-gray-600">Loading curriculums...</p>
            </div>
          ) : curriculums.length === 0 ? (
            <div className="text-center py-8">
              <BookOpen className="h-8 w-8 mx-auto text-gray-400 mb-2" />
              <p className="text-gray-600">No curriculums uploaded yet.</p>
              <p className="text-sm text-gray-500 mt-1">
                Upload your first curriculum document above to get started.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {curriculums.map((curriculum) => (
                <div key={curriculum.id} className="border rounded-lg p-4">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <h3 className="font-medium text-lg mb-2">{curriculum.name}</h3>
                      <div className="flex items-center gap-2 mb-2">
                        <Badge variant="secondary">{curriculum.jurisdiction}</Badge>
                        <Badge variant="outline">Grade {curriculum.gradeLevel}</Badge>
                        <Badge variant="outline">{curriculum.subject}</Badge>
                        <Badge variant="default">
                          {curriculum.expectations.length} expectation{curriculum.expectations.length !== 1 ? 's' : ''}
                        </Badge>
                      </div>
                      <p className="text-sm text-gray-500">
                        Uploaded {curriculum.createdAt.toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  
                  {/* Sample expectations */}
                  {curriculum.expectations.length > 0 && (
                    <div className="mt-3 p-3 bg-gray-50 rounded">
                      <p className="text-sm font-medium text-gray-700 mb-2">Sample Expectations:</p>
                      <div className="space-y-1">
                        {curriculum.expectations.slice(0, 3).map((expectation, index) => (
                          <div key={index} className="text-sm">
                            <span className="font-mono text-blue-600">{expectation.code}:</span>{" "}
                            <span className="text-gray-700">
                              {expectation.description.length > 100
                                ? expectation.description.substring(0, 100) + "..."
                                : expectation.description}
                            </span>
                          </div>
                        ))}
                        {curriculum.expectations.length > 3 && (
                          <p className="text-xs text-gray-500 mt-2">
                            ... and {curriculum.expectations.length - 3} more expectations
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
