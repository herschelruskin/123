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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/components/ui/use-toast";
import { Loader2, Upload, FileText, Key, X, Wand2, CheckCircle, ArrowLeft, Image, File, Eye, Trash2 } from "lucide-react";
import backend from "~backend/client";
import type { Assignment } from "~backend/classroom/types";
import type { AnswerKey, Rubric } from "~backend/generation/types";
import { Document, Page, pdfjs } from 'react-pdf';
import 'react-pdf/dist/esm/Page/AnnotationLayer.css';
import 'react-pdf/dist/esm/Page/TextLayer.css';

pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.js`;

interface CreateAssignmentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  classroomId: number;
  onAssignmentCreated: (assignment: Assignment) => void;
}

type Step = 'details' | 'preview' | 'review' | 'submitting';
type Mode = 'uploadRubric' | 'uploadAnswerKey' | 'generateRubric' | 'generateAnswerKey';

interface UploadedFile {
  file: File;
  url: string;
  preview?: string;
  type: 'pdf' | 'doc' | 'docx' | 'txt' | 'image';
}

export function CreateAssignmentDialog({ open, onOpenChange, classroomId, onAssignmentCreated }: CreateAssignmentDialogProps) {
  const [step, setStep] = useState<Step>('details');
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [mode, setMode] = useState<Mode | ''>('');
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [generatedContent, setGeneratedContent] = useState<AnswerKey | Rubric | null>(null);
  const [editedContent, setEditedContent] = useState('');
  const [documentUrl, setDocumentUrl] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const resetState = () => {
    setStep('details');
    setName('');
    setDescription('');
    setMode('');
    setUploadedFiles([]);
    setIsLoading(false);
    setGeneratedContent(null);
    setEditedContent('');
    setDocumentUrl(null);
    setIsUploading(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleClose = (isOpen: boolean) => {
    if (!isOpen) {
      resetState();
    }
    onOpenChange(isOpen);
  };

  const getFileType = (file: File): 'pdf' | 'doc' | 'docx' | 'txt' | 'image' => {
    if (file.type === 'application/pdf') return 'pdf';
    if (file.type === 'application/msword') return 'doc';
    if (file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') return 'docx';
    if (file.type === 'text/plain') return 'txt';
    if (file.type.startsWith('image/')) return 'image';
    
    const ext = file.name.toLowerCase().split('.').pop();
    if (ext === 'pdf') return 'pdf';
    if (ext === 'doc') return 'doc';
    if (ext === 'docx') return 'docx';
    if (ext === 'txt') return 'txt';
    if (['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext || '')) return 'image';
    
    return 'pdf'; // default
  };

  const handleFileSelect = async (files: FileList) => {
    setIsUploading(true);
    try {
      const fileArray = Array.from(files);
      const newUploadedFiles: UploadedFile[] = [];

      for (const file of fileArray) {
        const allowedTypes = [
          'application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'text/plain', 'image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'
        ];
        const allowedExtensions = ['.pdf', '.doc', '.docx', '.txt', '.jpg', '.jpeg', '.png', '.gif', '.webp'];
        const hasValidType = allowedTypes.includes(file.type);
        const hasValidExtension = allowedExtensions.some(ext => file.name.toLowerCase().endsWith(ext));
        
        if (!hasValidType && !hasValidExtension) {
          toast({ title: "Invalid file type", description: `Skipping ${file.name}.`, variant: "destructive" });
          continue;
        }

        const fileType = getFileType(file);
        const base64 = await fileToBase64(file);
        const response = await backend.classroom.uploadDocument({ document: base64.split(",")[1], filename: file.name });

        let preview: string | undefined;
        if (fileType === 'image') {
          preview = URL.createObjectURL(file);
        }

        newUploadedFiles.push({ file, url: response.url, preview, type: fileType });
      }

      setUploadedFiles(prev => [...prev, ...newUploadedFiles]);
      
      if (newUploadedFiles.length > 0) {
        toast({ title: "Files uploaded", description: `${newUploadedFiles.length} file(s) uploaded successfully.` });
      }
    } catch (error) {
      console.error("Upload error:", error);
      toast({ title: "Upload failed", description: "Failed to upload files. Please try again.", variant: "destructive" });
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

  const removeFile = (index: number) => {
    const newFiles = [...uploadedFiles];
    const fileToRemove = newFiles[index];
    if (fileToRemove.preview) {
      URL.revokeObjectURL(fileToRemove.preview);
    }
    newFiles.splice(index, 1);
    setUploadedFiles(newFiles);
  };

  const handleProceedToReview = async () => {
    if (!name.trim() || !mode) {
      toast({ title: "Missing Information", description: "Please fill all required fields.", variant: "destructive" });
      return;
    }
    if (uploadedFiles.length === 0) {
      toast({ title: "No files uploaded", description: "Please upload at least one document.", variant: "destructive" });
      return;
    }

    setIsLoading(true);
    try {
      const classroom = (await backend.classroom.getClassroom({ id: classroomId })).classroom;

      if (mode === 'uploadRubric' || mode === 'uploadAnswerKey') {
        if (uploadedFiles.length > 1) {
          toast({ 
              title: "Multiple files uploaded", 
              description: "Only the first file will be used as the primary document for the assignment.", 
              variant: "default" 
          });
        }
        setDocumentUrl(uploadedFiles[0].url);
      } else { // Generation modes
        const sourceFile = uploadedFiles[0];
        const base64 = await fileToBase64(sourceFile.file);
        
        const requestPayload = {
          gradeLevel: classroom.gradeLevel,
          subject: classroom.subject,
          document: base64.split(",")[1],
          filename: sourceFile.file.name,
        };
        
        if (mode === 'generateRubric') {
          const res = await backend.generation.createRubric(requestPayload);
          setGeneratedContent(res.rubric);
          setEditedContent(JSON.stringify(res.rubric, null, 2));
          setDocumentUrl(res.sourceDocumentUrl);
        } else { // generateAnswerKey
          const res = await backend.generation.createAnswerKey(requestPayload);
          setGeneratedContent(res.answerKey);
          setEditedContent(JSON.stringify(res.answerKey, null, 2));
          setDocumentUrl(res.sourceDocumentUrl);
        }
      }
      setStep('review');
    } catch (error) {
      console.error("Processing error:", error);
      toast({ title: "Processing Failed", description: error instanceof Error ? error.message : "An error occurred.", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateAssignment = async () => {
    if (!documentUrl) return;

    let finalContent: any = null;
    if (mode.startsWith('generate')) {
      try {
        finalContent = JSON.parse(editedContent);
      } catch (e) {
        toast({ title: "Invalid JSON", description: "The edited content is not valid JSON.", variant: "destructive" });
        return;
      }
    }

    setIsLoading(true);
    try {
      const newAssignment = await backend.classroom.createAssignment({
        classroomId,
        name: name.trim(),
        description: description.trim() || undefined,
        documentUrl,
        documentType: mode.includes('Rubric') ? 'rubric' : 'answer_key',
        documentContent: finalContent,
      });
      onAssignmentCreated(newAssignment);
      handleClose(false);
      toast({ title: "Assignment Created", description: `${newAssignment.name} has been created successfully.` });
    } catch (error) {
      console.error("Failed to create assignment:", error);
      toast({ title: "Creation Failed", description: "Could not create the assignment.", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  const getModeDetails = () => {
    switch (mode) {
      case 'uploadRubric': return { title: 'Upload Rubric', icon: <FileText className="h-6 w-6" /> };
      case 'uploadAnswerKey': return { title: 'Upload Answer Key', icon: <Key className="h-6 w-6" /> };
      case 'generateRubric': return { title: 'Generate Rubric from Outline', icon: <Wand2 className="h-6 w-6" /> };
      case 'generateAnswerKey': return { title: 'Generate Answer Key from Test', icon: <Wand2 className="h-6 w-6" /> };
      default: return { title: 'Attach Document', icon: <Upload className="h-6 w-6" /> };
    }
  };

  const getFileIcon = (file: File) => {
    const type = getFileType(file);
    switch (type) {
      case 'image': return <Image className="h-4 w-4" />;
      case 'pdf': return <FileText className="h-4 w-4" />;
      case 'doc':
      case 'docx': return <File className="h-4 w-4" />;
      case 'txt': return <FileText className="h-4 w-4" />;
      default: return <FileText className="h-4 w-4" />;
    }
  };

  const renderFilePreview = (file: UploadedFile) => {
    if (file.type === 'image' && file.preview) {
      return (
        <div className="w-full aspect-video border rounded-lg overflow-hidden bg-gray-100 flex items-center justify-center">
          <a href={file.url} target="_blank" rel="noopener noreferrer" title="Click to view full size">
            <img 
              src={file.preview} 
              alt={file.file.name}
              className="max-w-full max-h-full object-contain"
            />
          </a>
        </div>
      );
    }
    if (file.type === 'pdf') {
      return (
        <div className="w-full aspect-[1/1.41] border rounded-lg overflow-hidden bg-gray-100 flex items-center justify-center">
          <Document file={file.url} loading={<Loader2 className="h-8 w-8 animate-spin" />} error="Failed to load PDF.">
            <Page pageNumber={1} width={500} />
          </Document>
        </div>
      );
    }
    
    return (
      <div className="w-full h-64 border rounded-lg bg-gray-50 flex flex-col items-center justify-center p-4">
        {getFileIcon(file.file)}
        <h3 className="font-medium mt-2 text-center">{file.file.name}</h3>
        <p className="text-sm text-gray-600 mt-1">
          {file.type.toUpperCase()} • {(file.file.size / 1024 / 1024).toFixed(2)} MB
        </p>
        <p className="text-sm text-gray-500 mt-2 text-center">
          Preview not available for this file type.
        </p>
      </div>
    );
  };

  const renderDetailsStep = () => (
    <>
      <DialogHeader>
        <DialogTitle>Create New Assignment</DialogTitle>
        <DialogDescription>
          All assignments require a rubric or an answer key. You can upload one or generate one with AI.
        </DialogDescription>
      </DialogHeader>
      <div className="grid gap-4 py-4">
        <div className="space-y-2">
          <Label htmlFor="name">Assignment Name <span className="text-red-500">*</span></Label>
          <Input id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g., Unit 5 History Essay" required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="description">Description</Label>
          <Textarea id="description" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Optional description..." />
        </div>
        <div className="space-y-2">
          <Label htmlFor="mode">Method <span className="text-red-500">*</span></Label>
          <Select value={mode} onValueChange={(v) => setMode(v as Mode)}>
            <SelectTrigger><SelectValue placeholder="Select a method..." /></SelectTrigger>
            <SelectContent>
              <SelectItem value="uploadRubric">Upload Rubric</SelectItem>
              <SelectItem value="uploadAnswerKey">Upload Answer Key</SelectItem>
              <SelectItem value="generateRubric">Generate Rubric</SelectItem>
              <SelectItem value="generateAnswerKey">Generate Answer Key</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {mode && (
          <div className="space-y-2">
            <Label>{getModeDetails().title}</Label>
            <div>
              <Button 
                type="button" 
                variant="outline" 
                className="w-full h-20 flex-col border-dashed" 
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
              >
                {isUploading ? (
                  <>
                    <Loader2 className="h-6 w-6 animate-spin" />
                    <span>Uploading...</span>
                  </>
                ) : (
                  <>
                    {getModeDetails().icon}
                    <span>Click to upload document(s) or image(s)</span>
                  </>
                )}
              </Button>
              <p className="text-xs text-gray-500 mt-2">
                Supported formats: PDF, Word, Text, Images. Multiple files allowed.
              </p>
            </div>
            
            {uploadedFiles.length > 0 && (
              <div className="space-y-2">
                <Label>Uploaded Files ({uploadedFiles.length})</Label>
                <div className="grid gap-2">
                  {uploadedFiles.map((file, index) => (
                    <div key={index} className="border rounded-lg p-3 bg-gray-50">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 flex-1">
                          {getFileIcon(file.file)}
                          <div className="flex-1 min-w-0">
                            <span className="font-medium truncate block">{file.file.name}</span>
                            <p className="text-xs text-gray-600">
                              {file.type.toUpperCase()} • {(file.file.size / 1024 / 1024).toFixed(2)} MB
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setStep('preview')}
                            className="h-8 w-8 p-0"
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          <Button 
                            type="button" 
                            variant="ghost" 
                            size="sm" 
                            onClick={() => removeFile(index)} 
                            className="h-8 w-8 p-0 text-red-500 hover:text-red-700"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setStep('preview')}
                  className="w-full flex items-center gap-2"
                >
                  <Eye className="h-4 w-4" />
                  Preview All Files
                </Button>
              </div>
            )}
            
            <input 
              ref={fileInputRef} 
              type="file" 
              accept=".pdf,.doc,.docx,.txt,.jpg,.jpeg,.png,.gif,.webp,image/*" 
              multiple
              className="hidden" 
              onChange={(e) => e.target.files && handleFileSelect(e.target.files)} 
            />
          </div>
        )}
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={() => handleClose(false)}>Cancel</Button>
        <Button type="button" onClick={handleProceedToReview} disabled={isLoading || !name || !mode || uploadedFiles.length === 0}>
          {isLoading ? <><Loader2 className="h-4 w-4 animate-spin mr-2" /> Processing...</> : 'Next'}
        </Button>
      </DialogFooter>
    </>
  );

  const renderPreviewStep = () => (
    <>
      <DialogHeader>
        <DialogTitle>Preview Uploaded Files</DialogTitle>
        <DialogDescription>
          Review your uploaded files before proceeding. You can remove files or go back to add more.
        </DialogDescription>
      </DialogHeader>
      <div className="py-4 max-h-[70vh] overflow-y-auto">
        {uploadedFiles.length === 0 ? (
          <div className="text-center py-8">
            <FileText className="h-8 w-8 mx-auto text-gray-400 mb-2" />
            <p className="text-gray-600">No files uploaded yet.</p>
          </div>
        ) : (
          <div className="space-y-6">
            {uploadedFiles.map((file, index) => (
              <div key={index} className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-medium">File {index + 1}: {file.file.name}</h3>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => removeFile(index)}
                    className="text-red-500 hover:text-red-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
                {renderFilePreview(file)}
              </div>
            ))}
          </div>
        )}
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={() => setStep('details')}>
          <ArrowLeft className="h-4 w-4 mr-2" /> Back
        </Button>
        <Button type="button" onClick={handleProceedToReview} disabled={uploadedFiles.length === 0}>
          Continue
        </Button>
      </DialogFooter>
    </>
  );

  const renderReviewStep = () => (
    <>
      <DialogHeader>
        <DialogTitle>Review and Approve</DialogTitle>
        <DialogDescription>
          {mode.startsWith('upload') ? 'Confirm the uploaded documents.' : 'Review and edit the AI-generated content.'}
        </DialogDescription>
      </DialogHeader>
      <div className="py-4 space-y-4 max-h-[60vh] overflow-y-auto pr-4">
        {mode.startsWith('upload') ? (
          <div className="bg-green-50 border border-green-200 rounded-lg p-4 flex items-center gap-3">
            <CheckCircle className="h-6 w-6 text-green-600" />
            <div className="flex-1">
              <h4 className="font-medium text-green-900">Documents Ready</h4>
              <p className="text-sm text-green-800">
                {uploadedFiles.length} file{uploadedFiles.length !== 1 ? 's' : ''} will be associated with this assignment.
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            <Label htmlFor="generatedContent">Generated {mode.includes('Rubric') ? 'Rubric' : 'Answer Key'}</Label>
            <Textarea id="generatedContent" value={editedContent} onChange={(e) => setEditedContent(e.target.value)} rows={25} className="font-mono text-xs" />
          </div>
        )}
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={() => setStep('preview')} disabled={isLoading}>
          <ArrowLeft className="h-4 w-4 mr-2" /> Back
        </Button>
        <Button type="button" onClick={handleCreateAssignment} disabled={isLoading}>
          {isLoading ? <><Loader2 className="h-4 w-4 animate-spin mr-2" /> Creating...</> : 'Approve & Create Assignment'}
        </Button>
      </DialogFooter>
    </>
  );

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[600px]">
        {step === 'details' && renderDetailsStep()}
        {step === 'preview' && renderPreviewStep()}
        {step === 'review' && renderReviewStep()}
      </DialogContent>
    </Dialog>
  );
}
