import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/components/ui/use-toast";
import { Upload, Camera, X, Loader2, Users, BookOpen, Play, ArrowRight, SkipForward, FileText, Key, ArrowLeft, CheckCircle } from "lucide-react";
import { CameraCapture } from "./CameraCapture";
import backend from "~backend/client";
import type { Classroom, Assignment, Student } from "~backend/classroom/types";

interface UploadTabProps {
  onComplete: () => void;
}

interface UploadedFile {
  url: string;
  file: File;
  preview: string;
  type: 'image' | 'pdf';
}

interface StudentEvaluationData {
  studentId: number;
  studentName: string;
  imageUrls?: string[];
  pdfUrl?: string;
}

type UploadState = 'setup' | 'uploading' | 'review' | 'evaluating';

export function UploadTab({ onComplete }: UploadTabProps) {
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [selectedClassroomId, setSelectedClassroomId] = useState<number | null>(null);
  const [selectedAssignmentId, setSelectedAssignmentId] = useState<number | null>(null);
  const [selectedAssignment, setSelectedAssignment] = useState<Assignment | null>(null);
  const [uploadState, setUploadState] = useState<UploadState>('setup');
  const [currentStudentIndex, setCurrentStudentIndex] = useState(0);
  const [currentFiles, setCurrentFiles] = useState<UploadedFile[]>([]);
  const [completedStudentData, setCompletedStudentData] = useState<StudentEvaluationData[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [showCamera, setShowCamera] = useState(false);
  const [isLoadingClassrooms, setIsLoadingClassrooms] = useState(true);
  const [isLoadingAssignments, setIsLoadingAssignments] = useState(false);
  const [isLoadingStudents, setIsLoadingStudents] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  useEffect(() => {
    loadClassrooms();
  }, []);

  useEffect(() => {
    if (selectedClassroomId) {
      loadAssignments();
      loadStudents();
    } else {
      setAssignments([]);
      setStudents([]);
      setSelectedAssignmentId(null);
      setSelectedAssignment(null);
      resetUploadState();
    }
  }, [selectedClassroomId]);

  useEffect(() => {
    if (selectedAssignmentId) {
      const assignment = assignments.find(a => a.id === selectedAssignmentId);
      setSelectedAssignment(assignment || null);
      resetUploadState();
    } else {
      setSelectedAssignment(null);
      resetUploadState();
    }
  }, [selectedAssignmentId, assignments]);

  const resetUploadState = () => {
    setUploadState('setup');
    setCurrentStudentIndex(0);
    setCurrentFiles([]);
    setCompletedStudentData([]);
  };

  const loadClassrooms = async () => {
    try {
      const response = await backend.classroom.listClassrooms();
      setClassrooms(response.classrooms);
    } catch (error) {
      console.error("Failed to load classrooms:", error);
      toast({
        title: "Failed to load classrooms",
        description: "Could not load classrooms. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoadingClassrooms(false);
    }
  };

  const loadAssignments = async () => {
    if (!selectedClassroomId) return;

    setIsLoadingAssignments(true);
    try {
      const response = await backend.classroom.getClassroom({ id: selectedClassroomId });
      setAssignments(response.assignments);
    } catch (error) {
      console.error("Failed to load assignments:", error);
      toast({
        title: "Failed to load assignments",
        description: "Could not load assignments for this classroom.",
        variant: "destructive",
      });
    } finally {
      setIsLoadingAssignments(false);
    }
  };

  const loadStudents = async () => {
    if (!selectedClassroomId) return;

    setIsLoadingStudents(true);
    try {
      const response = await backend.classroom.getClassroom({ id: selectedClassroomId });
      setStudents(response.students);
    } catch (error) {
      console.error("Failed to load students:", error);
      toast({
        title: "Failed to load students",
        description: "Could not load students for this classroom.",
        variant: "destructive",
      });
    } finally {
      setIsLoadingStudents(false);
    }
  };

  const handleFileUpload = async (files: FileList) => {
    setIsUploading(true);
    try {
      const fileArray = Array.from(files);
      const pdfFile = fileArray.find(f => f.type === 'application/pdf');
      const imageFiles = fileArray.filter(f => f.type.startsWith('image/'));

      if (pdfFile) {
        if (fileArray.length > 1 || currentFiles.length > 0) {
          toast({ title: "Upload Error", description: "A PDF must be uploaded alone. Please clear other files first.", variant: "destructive" });
          return;
        }
        const base64 = await fileToBase64(pdfFile);
        const response = await backend.classroom.uploadDocument({ document: base64.split(",")[1], filename: pdfFile.name });
        setCurrentFiles([{
          url: response.url,
          file: pdfFile,
          preview: '/pdf-icon.svg',
          type: 'pdf'
        }]);
        toast({ title: "PDF uploaded", description: `${pdfFile.name} uploaded successfully.` });
      } else if (imageFiles.length > 0) {
        if (currentFiles.some(f => f.type === 'pdf')) {
          toast({ title: "Upload Error", description: "Cannot add images when a PDF is uploaded. Please remove the PDF first.", variant: "destructive" });
          return;
        }
        if (currentFiles.length + imageFiles.length > 10) {
          toast({ title: "Too many images", description: "Maximum 10 images allowed.", variant: "destructive" });
          return;
        }
        const newFiles: UploadedFile[] = [];
        for (const file of imageFiles) {
          const preview = URL.createObjectURL(file);
          const base64 = await fileToBase64(file);
          const response = await backend.evaluation.uploadImage({ image: base64.split(",")[1], filename: file.name });
          newFiles.push({ url: response.url, file, preview, type: 'image' });
        }
        setCurrentFiles(prev => [...prev, ...newFiles]);
        if (newFiles.length > 0) {
          toast({ title: "Images uploaded", description: `${newFiles.length} image(s) added.` });
        }
      }
    } catch (error) {
      console.error("Upload error:", error);
      toast({
        title: "Upload failed",
        description: "Failed to upload files. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsUploading(false);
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

  const handleCameraCapture = async (imageBlob: Blob) => {
    if (currentFiles.some(f => f.type === 'pdf')) {
      toast({ title: "Upload Error", description: "Cannot add images when a PDF is uploaded. Please remove the PDF first.", variant: "destructive" });
      return;
    }
    if (currentFiles.length >= 10) {
      toast({ title: "Too many images", description: "Maximum 10 images allowed per student.", variant: "destructive" });
      return;
    }

    setIsUploading(true);
    try {
      const timestamp = Date.now();
      const file = new File([imageBlob], `camera-capture-${timestamp}.jpg`, { type: "image/jpeg" });
      const preview = URL.createObjectURL(imageBlob);
      const base64 = await fileToBase64(file);
      const response = await backend.evaluation.uploadImage({ image: base64.split(",")[1], filename: file.name });

      setCurrentFiles(prev => [...prev, { url: response.url, file, preview, type: 'image' }]);
      toast({ title: "Photo captured", description: "Photo captured and uploaded successfully." });
    } catch (error) {
      console.error("Camera capture error:", error);
      toast({ title: "Capture failed", description: "Failed to process captured photo.", variant: "destructive" });
    } finally {
      setIsUploading(false);
    }
  };

  const removeFile = (fileIndex: number) => {
    const newFiles = [...currentFiles];
    const fileToRemove = newFiles[fileIndex];
    if (fileToRemove.type === 'image') {
      URL.revokeObjectURL(fileToRemove.preview);
    }
    newFiles.splice(fileIndex, 1);
    setCurrentFiles(newFiles);
  };

  const handleSkipStudent = () => {
    currentFiles.forEach(f => { if (f.type === 'image') URL.revokeObjectURL(f.preview) });
    setCurrentFiles([]);
    
    if (currentStudentIndex < students.length - 1) {
      setCurrentStudentIndex(prev => prev + 1);
    } else {
      setUploadState('review');
    }
  };

  const handleNextStudent = () => {
    if (currentFiles.length === 0) {
      toast({ title: "No files uploaded", description: "Please upload at least one image or a PDF for this student, or skip them.", variant: "destructive" });
      return;
    }

    const currentStudent = students[currentStudentIndex];
    const pdfFile = currentFiles.find(f => f.type === 'pdf');
    const studentData: StudentEvaluationData = {
      studentId: currentStudent.id,
      studentName: currentStudent.fullName,
      imageUrls: pdfFile ? undefined : currentFiles.map(f => f.url),
      pdfUrl: pdfFile ? pdfFile.url : undefined,
    };
    
    setCompletedStudentData(prev => [...prev, studentData]);
    currentFiles.forEach(f => { if (f.type === 'image') URL.revokeObjectURL(f.preview) });
    setCurrentFiles([]);

    if (currentStudentIndex < students.length - 1) {
      setCurrentStudentIndex(prev => prev + 1);
    } else {
      setUploadState('review');
    }
  };

  const handleFinishAndReview = () => {
    if (currentFiles.length > 0) {
      const currentStudent = students[currentStudentIndex];
      const pdfFile = currentFiles.find(f => f.type === 'pdf');
      const studentData: StudentEvaluationData = {
        studentId: currentStudent.id,
        studentName: currentStudent.fullName,
        imageUrls: pdfFile ? undefined : currentFiles.map(f => f.url),
        pdfUrl: pdfFile ? pdfFile.url : undefined,
      };
      setCompletedStudentData(prev => [...prev, studentData]);
      currentFiles.forEach(f => { if (f.type === 'image') URL.revokeObjectURL(f.preview) });
      setCurrentFiles([]);
    }
    setUploadState('review');
  };

  const handleStartUploading = () => {
    setUploadState('uploading');
    setCurrentStudentIndex(0);
    setCurrentFiles([]);
    setCompletedStudentData([]);
  };

  const handleBackToUploading = () => {
    setUploadState('uploading');
    setCurrentStudentIndex(students.length - 1);
  };

  const handleStartEvaluation = async () => {
    if (completedStudentData.length === 0) {
      toast({ title: "No student work uploaded", description: "Please upload work for at least one student before evaluating.", variant: "destructive" });
      return;
    }
    if (!selectedAssignmentId) return;

    setUploadState('evaluating');
    setIsEvaluating(true);
    try {
      const studentEvaluations = completedStudentData.map(data => ({
        studentId: data.studentId,
        imageUrls: data.imageUrls,
        pdfUrl: data.pdfUrl,
      }));

      await backend.evaluation.createBatchEvaluation({
        assignmentId: selectedAssignmentId,
        studentEvaluations,
      });

      toast({ title: "Evaluation complete", description: `The AI has finished analyzing work for ${completedStudentData.length} student(s) and generated master aggregation data.` });
      onComplete();
    } catch (error) {
      console.error("Evaluation error:", error);
      toast({ title: "Evaluation failed", description: "Failed to evaluate the student work. Please try again.", variant: "destructive" });
      setUploadState('review');
    } finally {
      setIsEvaluating(false);
    }
  };

  const removeStudentData = (studentIndex: number) => {
    const newData = [...completedStudentData];
    newData.splice(studentIndex, 1);
    setCompletedStudentData(newData);
  };

  const getCurrentStudent = () => students[currentStudentIndex];
  const getProgress = () => students.length === 0 ? 0 : uploadState === 'review' ? 100 : ((currentStudentIndex + 1) / students.length) * 100;
  const canStartUpload = selectedClassroomId && selectedAssignmentId && students.length > 0;
  const currentStudent = getCurrentStudent();
  const isLastStudent = currentStudentIndex === students.length - 1;

  if (showCamera) {
    return (
      <div className="space-y-6">
        <CameraCapture onCapture={handleCameraCapture} onClose={() => setShowCamera(false)} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {uploadState === 'setup' && (
        <Card>
          <CardHeader>
            <CardTitle>Batch Upload Setup</CardTitle>
            <CardDescription>Select a classroom and assignment to begin uploading student work for evaluation.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700">Select Classroom <span className="text-red-500">*</span></label>
                <Select value={selectedClassroomId?.toString() || ""} onValueChange={(value) => setSelectedClassroomId(parseInt(value))} disabled={isLoadingClassrooms}>
                  <SelectTrigger><SelectValue placeholder={isLoadingClassrooms ? "Loading classrooms..." : "Choose a classroom"} /></SelectTrigger>
                  <SelectContent>
                    {classrooms.map((classroom) => (
                      <SelectItem key={classroom.id} value={classroom.id.toString()}>
                        <div className="flex items-center gap-2">
                          <span>{classroom.name}</span>
                          <Badge variant="secondary" className="text-xs">Grade {classroom.gradeLevel}</Badge>
                          <Badge variant="outline" className="text-xs">{classroom.subject}</Badge>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700">Select Assignment <span className="text-red-500">*</span></label>
                <Select value={selectedAssignmentId?.toString() || ""} onValueChange={(value) => setSelectedAssignmentId(parseInt(value))} disabled={!selectedClassroomId || isLoadingAssignments}>
                  <SelectTrigger><SelectValue placeholder={!selectedClassroomId ? "Select a classroom first" : isLoadingAssignments ? "Loading assignments..." : "Choose an assignment"} /></SelectTrigger>
                  <SelectContent>
                    {assignments.map((assignment) => (
                      <SelectItem key={assignment.id} value={assignment.id.toString()}>
                        <div className="flex items-center gap-2">
                          <span>{assignment.name}</span>
                          {assignment.documentType && (
                            <Badge variant="outline" className="text-xs">
                              {assignment.documentType === 'rubric' ? <><FileText className="h-3 w-3 mr-1" />Rubric</> : <><Key className="h-3 w-3 mr-1" />Answer Key</>}
                            </Badge>
                          )}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            {selectedClassroomId && selectedAssignmentId && (
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <h3 className="font-medium text-blue-900 mb-2">Ready to Upload</h3>
                <div className="space-y-1 text-sm text-blue-800">
                  <p>Classroom: {classrooms.find(c => c.id === selectedClassroomId)?.name}</p>
                  <p>Assignment: {selectedAssignment?.name}</p>
                  <p>Students: {students.length}</p>
                  {selectedAssignment?.description && <p>Description: {selectedAssignment.description}</p>}
                </div>
                <Button onClick={handleStartUploading} className="mt-4 flex items-center gap-2" disabled={!canStartUpload}>
                  <Upload className="h-4 w-4" /> Start Uploading
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {uploadState === 'uploading' && canStartUpload && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Upload Student Work</CardTitle>
                <CardDescription>Upload work for each student. You can upload images or a single PDF per student.</CardDescription>
              </div>
              <div className="text-right">
                <div className="text-sm text-gray-600">Student {currentStudentIndex + 1} of {students.length}</div>
                <div className="text-sm text-gray-600">Completed: {completedStudentData.length}</div>
              </div>
            </div>
            <Progress value={getProgress()} className="w-full" />
          </CardHeader>
          <CardContent className="space-y-6">
            {currentStudent && (
              <>
                <div className="bg-gray-50 border rounded-lg p-4">
                  <h3 className="text-lg font-medium mb-2">
                    Current Student: {currentStudent.fullName}
                    {isLastStudent && <Badge variant="secondary" className="ml-2">Final Student</Badge>}
                  </h3>
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    {currentStudent.studentNumber && <span>#{currentStudent.studentNumber}</span>}
                    {currentStudent.gradeLevel && <span>Grade {currentStudent.gradeLevel}</span>}
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Button variant="outline" className="h-32 flex flex-col items-center justify-center gap-2 border-dashed" onClick={() => fileInputRef.current?.click()} disabled={isUploading || currentFiles.length >= 10}>
                    {isUploading ? <Loader2 className="h-8 w-8 animate-spin" /> : <Upload className="h-8 w-8" />}
                    <span>Upload from Device</span>
                    <span className="text-xs text-gray-500">Images or a PDF</span>
                  </Button>
                  <Button variant="outline" className="h-32 flex flex-col items-center justify-center gap-2 border-dashed" onClick={() => setShowCamera(true)} disabled={isUploading || currentFiles.length >= 10 || currentFiles.some(f => f.type === 'pdf')}>
                    <Camera className="h-8 w-8" />
                    <span>Use Camera</span>
                    <span className="text-xs text-gray-500">Take Photos</span>
                  </Button>
                </div>
                <input ref={fileInputRef} type="file" accept="image/*,.pdf" multiple className="hidden" onChange={(e) => e.target.files && handleFileUpload(e.target.files)} />
                {currentFiles.length > 0 && (
                  <div className="space-y-4">
                    <h3 className="text-lg font-medium">Files for {currentStudent.fullName} ({currentFiles.length}/10)</h3>
                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                      {currentFiles.map((file, index) => (
                        <div key={index} className="relative group">
                          <img src={file.preview} alt={file.file.name} className={`w-full h-32 object-cover rounded-lg border ${file.type === 'pdf' ? 'object-contain p-4' : ''}`} />
                          {file.type === 'pdf' && (
                            <div className="absolute bottom-2 left-2 right-2 bg-black bg-opacity-50 text-white text-xs px-2 py-1 rounded truncate">{file.file.name}</div>
                          )}
                          <Button variant="destructive" size="sm" className="absolute top-2 right-2 h-6 w-6 p-0 opacity-0 group-hover:opacity-100 transition-opacity" onClick={() => removeFile(index)}>
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                <div className="flex justify-between pt-4 border-t">
                  <Button variant="outline" onClick={handleSkipStudent} className="flex items-center gap-2"><SkipForward className="h-4 w-4" /> Skip Student</Button>
                  {isLastStudent ? (
                    <Button onClick={handleFinishAndReview} className="flex items-center gap-2"><CheckCircle className="h-4 w-4" /> Finish & Review Batch</Button>
                  ) : (
                    <Button onClick={handleNextStudent} disabled={currentFiles.length === 0} className="flex items-center gap-2">Next Student <ArrowRight className="h-4 w-4" /></Button>
                  )}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}

      {uploadState === 'review' && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Review Submissions</CardTitle>
                <CardDescription>Review all uploaded student work before sending for AI evaluation and master data aggregation.</CardDescription>
              </div>
              <div className="text-sm text-gray-600">{completedStudentData.length} student{completedStudentData.length !== 1 ? 's' : ''} ready for evaluation</div>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {completedStudentData.length === 0 ? (
              <div className="text-center py-8">
                <Users className="h-8 w-8 mx-auto text-gray-400 mb-2" />
                <p className="text-gray-600 mb-4">No student work uploaded yet.</p>
                <Button variant="outline" onClick={handleBackToUploading} className="flex items-center gap-2"><ArrowLeft className="h-4 w-4" /> Back to Upload</Button>
              </div>
            ) : (
              <>
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <h3 className="font-medium text-blue-900 mb-2">Assignment Summary</h3>
                  <div className="space-y-1 text-sm text-blue-800">
                    <p>Classroom: {classrooms.find(c => c.id === selectedClassroomId)?.name}</p>
                    <p>Assignment: {selectedAssignment?.name}</p>
                    <p>Students with work: {completedStudentData.length} of {students.length}</p>
                  </div>
                </div>
                <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                  <h3 className="font-medium text-green-900 mb-2">Batch Evaluation Process</h3>
                  <div className="space-y-1 text-sm text-green-800">
                    <p>• Individual AI evaluation will be performed for each student</p>
                    <p>• Master aggregation data will be generated for class overview reports</p>
                    <p>• This enables the "Download Overview" feature for this assignment</p>
                  </div>
                </div>
                <div className="space-y-4">
                  <h3 className="text-lg font-medium">Student Submissions</h3>
                  <div className="space-y-4">
                    {completedStudentData.map((studentData, index) => (
                      <div key={studentData.studentId} className="border rounded-lg p-4">
                        <div className="flex items-center justify-between mb-3">
                          <h4 className="font-medium">{studentData.studentName}</h4>
                          <div className="flex items-center gap-2">
                            <Badge variant="secondary">{(studentData.imageUrls?.length || 1)} file{studentData.imageUrls?.length !== 1 ? 's' : ''}</Badge>
                            <Button variant="ghost" size="sm" onClick={() => removeStudentData(index)} className="h-6 w-6 p-0 text-red-500 hover:text-red-700"><X className="h-3 w-3" /></Button>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-2">
                          {(studentData.imageUrls || [studentData.pdfUrl!]).map((url, imageIndex) => (
                            <img key={imageIndex} src={studentData.pdfUrl ? '/pdf-icon.svg' : url} alt={`${studentData.studentName} - File ${imageIndex + 1}`} className={`w-full h-20 object-cover rounded border ${studentData.pdfUrl ? 'object-contain p-2' : ''}`} />
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="flex justify-between pt-4 border-t">
                  <Button variant="outline" onClick={handleBackToUploading} className="flex items-center gap-2"><ArrowLeft className="h-4 w-4" /> Back to Upload</Button>
                  <Button onClick={handleStartEvaluation} disabled={completedStudentData.length === 0} className="flex items-center gap-2"><Play className="h-4 w-4" /> Start AI Evaluation & Aggregation</Button>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}

      {uploadState === 'evaluating' && (
        <Card>
          <CardContent className="text-center py-12">
            <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
            <h3 className="text-lg font-medium mb-2">Evaluating Student Work & Generating Master Data</h3>
            <p className="text-gray-600 mb-4">The AI is analyzing the uploaded work for {completedStudentData.length} student{completedStudentData.length !== 1 ? 's' : ''}...</p>
            <div className="space-y-2 text-sm text-gray-500">
              <p>• Step 1: Individual student evaluations</p>
              <p>• Step 2: Master data aggregation for class overview</p>
              <p>This process may take a few minutes...</p>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
