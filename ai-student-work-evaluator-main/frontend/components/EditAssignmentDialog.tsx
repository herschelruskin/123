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
import { Loader2, Upload, FileText, Key, X, Image, File, Eye, Trash2, ArrowLeft } from "lucide-react";
import backend from "~backend/client";
import type { Assignment } from "~backend/classroom/types";
import { Document, Page, pdfjs } from 'react-pdf';
import 'react-pdf/dist/esm/Page/AnnotationLayer.css';
import 'react-pdf/dist/esm/Page/TextLayer.css';

pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.js`;

interface EditAssignmentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  assignment: Assignment;
  onAssignmentUpdated: (assignment: Assignment) => void;
}

interface UploadedFile {
  file: File;
  url: string;
  preview?: string;
  type: 'pdf' | 'doc' | 'docx' | 'txt' | 'image';
}

type Step = 'edit' | 'preview';

export function EditAssignmentDialog({ open, onOpenChange, assignment, onAssignmentUpdated }: EditAssignmentDialogProps) {
  const [step, setStep] = useState<Step>('edit');
  const [name, setName] = useState(assignment.name);
  const [description, setDescription] = useState(assignment.description || "");
  const [documentType, setDocumentType] = useState<'rubric' | 'answer_key' | ''>(assignment.documentType || "");
  const [currentDocumentUrl, setCurrentDocumentUrl] = useState<string | undefined>(assignment.documentUrl);
  const [newlyUploadedFiles, setNewlyUploadedFiles] = useState<UploadedFile[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const getFileTypeFromUrl = (url: string): 'pdf' | 'image' | 'doc' | 'docx' | 'txt' => {
    const ext = url.split('.').pop()?.toLowerCase() || '';
    if (['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext)) return 'image';
    if (ext === 'pdf') return 'pdf';
    if (ext === 'doc') return 'doc';
    if (ext === 'docx') return 'docx';
    if (ext === 'txt') return 'txt';
    return 'pdf';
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
    return 'pdf';
  };

  const handleFileUpload = async (files: FileList) => {
    setIsUploading(true);
    setCurrentDocumentUrl(undefined); // New uploads will replace the current document
    try {
      const fileArray = Array.from(files);
      const newFiles: UploadedFile[] = [];

      for (const file of fileArray) {
        const fileType = getFileType(file);
        const base64 = await fileToBase64(file);
        const response = await backend.classroom.uploadDocument({ document: base64.split(",")[1], filename: file.name });
        let preview: string | undefined;
        if (fileType === 'image') {
          preview = URL.createObjectURL(file);
        }
        newFiles.push({ file, url: response.url, preview, type: fileType });
      }
      setNewlyUploadedFiles(prev => [...prev, ...newFiles]);
      if (newFiles.length > 0) {
        toast({ title: "Files uploaded", description: `${newFiles.length} file(s) uploaded successfully.` });
      }
    } catch (error) {
      console.error("Upload error:", error);
      toast({ title: "Upload failed", description: "Failed to upload files.", variant: "destructive" });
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

  const removeNewFile = (index: number) => {
    const newFiles = [...newlyUploadedFiles];
    const fileToRemove = newFiles[index];
    if (fileToRemove.preview) {
      URL.revokeObjectURL(fileToRemove.preview);
    }
    newFiles.splice(index, 1);
    setNewlyUploadedFiles(newFiles);
  };

  const removeCurrentDocument = () => {
    setCurrentDocumentUrl(undefined);
    setDocumentType("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!name.trim()) {
      toast({ title: "Missing information", description: "Assignment name is required.", variant: "destructive" });
      return;
    }

    let finalDocumentUrl = currentDocumentUrl;
    if (newlyUploadedFiles.length > 0) {
      if (newlyUploadedFiles.length > 1) {
        toast({ 
            title: "Multiple files uploaded", 
            description: "Multiple new files were uploaded. Only the first new file will be used to replace the current document.", 
            variant: "default" 
        });
      }
      finalDocumentUrl = newlyUploadedFiles[0].url;
    }

    if (finalDocumentUrl && !documentType) {
      toast({ title: "Document type required", description: "Please specify if the document is a rubric or answer key.", variant: "destructive" });
      return;
    }

    setIsLoading(true);
    try {
      const updatedAssignment = await backend.classroom.updateAssignment({
        id: assignment.id,
        name: name.trim(),
        description: description.trim() || undefined,
        documentUrl: finalDocumentUrl,
        documentType: finalDocumentUrl ? documentType || undefined : undefined,
      });

      onAssignmentUpdated(updatedAssignment);
    } catch (error) {
      console.error("Failed to update assignment:", error);
      toast({ title: "Failed to update assignment", description: "Could not update the assignment.", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  const getFileIcon = (type: string) => {
    switch (type) {
      case 'image': return <Image className="h-4 w-4" />;
      case 'pdf': return <FileText className="h-4 w-4" />;
      case 'doc':
      case 'docx': return <File className="h-4 w-4" />;
      case 'txt': return <FileText className="h-4 w-4" />;
      default: return <FileText className="h-4 w-4" />;
    }
  };

  const renderFilePreview = (url: string, type: string) => {
    if (type === 'image') {
      return (
        <div className="w-full aspect-video border rounded-lg overflow-hidden bg-gray-100 flex items-center justify-center">
          <a href={url} target="_blank" rel="noopener noreferrer" title="Click to view full size">
            <img src={url} alt="Document preview" className="max-w-full max-h-full object-contain" />
          </a>
        </div>
      );
    }
    if (type === 'pdf') {
      return (
        <div className="w-full aspect-[1/1.41] border rounded-lg overflow-hidden bg-gray-100 flex items-center justify-center">
          <Document file={url} loading={<Loader2 className="h-8 w-8 animate-spin" />} error="Failed to load PDF.">
            <Page pageNumber={1} width={500} />
          </Document>
        </div>
      );
    }
    return (
      <div className="w-full h-64 border rounded-lg bg-gray-50 flex flex-col items-center justify-center p-4">
        {getFileIcon(type)}
        <h3 className="font-medium mt-2 text-center">Document Preview</h3>
        <p className="text-sm text-gray-500 mt-2 text-center">Preview not available for this file type.</p>
      </div>
    );
  };

  const renderEditStep = () => (
    <>
      <DialogHeader>
        <DialogTitle>Edit Assignment</DialogTitle>
        <DialogDescription>
          Update the assignment details. You can replace or remove the attached documents.
        </DialogDescription>
      </DialogHeader>
      <form onSubmit={handleSubmit}>
        <div className="grid gap-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="name">Assignment Name <span className="text-red-500">*</span></Label>
            <Input id="name" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea id="description" value={description} onChange={(e) => setDescription(e.target.value)} rows={3} />
          </div>
          <div className="space-y-3">
            <Label>Document</Label>
            {currentDocumentUrl && (
              <div className="space-y-2">
                <Label>Current Document</Label>
                <div className="border rounded-lg p-3 bg-gray-50">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {getFileIcon(getFileTypeFromUrl(currentDocumentUrl))}
                      <span className="text-sm font-medium">Current Document</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button type="button" variant="ghost" size="sm" onClick={() => setStep('preview')} className="h-8 w-8 p-0"><Eye className="h-4 w-4" /></Button>
                      <Button type="button" variant="ghost" size="sm" onClick={removeCurrentDocument} className="h-8 w-8 p-0 text-red-500 hover:text-red-700"><Trash2 className="h-4 w-4" /></Button>
                    </div>
                  </div>
                </div>
              </div>
            )}
            
            {!currentDocumentUrl && (
              <div>
                <Button type="button" variant="outline" className="w-full h-20 flex-col border-dashed" onClick={() => fileInputRef.current?.click()} disabled={isUploading}>
                  {isUploading ? <><Loader2 className="h-6 w-6 animate-spin" /><span>Uploading...</span></> : <><Upload className="h-6 w-6" /><span>Upload New Document(s)</span></>}
                </Button>
                <p className="text-xs text-gray-500 mt-1">This will replace the current document.</p>
              </div>
            )}

            {newlyUploadedFiles.length > 0 && (
              <div className="space-y-2">
                <Label>Newly Uploaded Files ({newlyUploadedFiles.length})</Label>
                {newlyUploadedFiles.map((file, index) => (
                  <div key={index} className="border rounded-lg p-3 bg-gray-50">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 flex-1">
                        {getFileIcon(file.file)}
                        <span className="font-medium truncate block text-sm">{file.file.name}</span>
                      </div>
                      <Button type="button" variant="ghost" size="sm" onClick={() => removeNewFile(index)} className="h-8 w-8 p-0 text-red-500 hover:text-red-700"><Trash2 className="h-4 w-4" /></Button>
                    </div>
                  </div>
                ))}
                <Button type="button" variant="outline" size="sm" onClick={() => setStep('preview')} className="w-full"><Eye className="h-4 w-4 mr-2" />Preview New Files</Button>
              </div>
            )}

            <input ref={fileInputRef} type="file" accept=".pdf,.doc,.docx,.txt,.jpg,.jpeg,.png,.gif,.webp,image/*" multiple className="hidden" onChange={(e) => e.target.files && handleFileUpload(e.target.files)} />

            {(currentDocumentUrl || newlyUploadedFiles.length > 0) && (
              <div className="space-y-2">
                <Label htmlFor="documentType">Document Type <span className="text-red-500">*</span></Label>
                <Select value={documentType} onValueChange={(value: 'rubric' | 'answer_key') => setDocumentType(value)} required>
                  <SelectTrigger><SelectValue placeholder="Select document type" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="rubric"><div className="flex items-center gap-2"><FileText className="h-4 w-4" />Rubric</div></SelectItem>
                    <SelectItem value="answer_key"><div className="flex items-center gap-2"><Key className="h-4 w-4" />Answer Key</div></SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="submit" disabled={isLoading || isUploading}>
            {isLoading ? <><Loader2 className="h-4 w-4 animate-spin mr-2" />Updating...</> : "Update Assignment"}
          </Button>
        </DialogFooter>
      </form>
    </>
  );

  const renderPreviewStep = () => {
    const filesToPreview = newlyUploadedFiles.length > 0 
      ? newlyUploadedFiles.map(f => ({ url: f.preview || f.url, type: f.type, name: f.file.name })) 
      : currentDocumentUrl 
        ? [{ url: currentDocumentUrl, type: getFileTypeFromUrl(currentDocumentUrl), name: "Current Document" }] 
        : [];

    return (
      <>
        <DialogHeader>
          <DialogTitle>Preview Document(s)</DialogTitle>
          <DialogDescription>Review the document(s) for this assignment.</DialogDescription>
        </DialogHeader>
        <div className="py-4 max-h-[70vh] overflow-y-auto">
          {filesToPreview.length === 0 ? (
            <div className="text-center py-8"><FileText className="h-8 w-8 mx-auto text-gray-400 mb-2" /><p className="text-gray-600">No document to preview.</p></div>
          ) : (
            <div className="space-y-6">
              {filesToPreview.map((file, index) => (
                <div key={index} className="space-y-2">
                  <h3 className="font-medium">File {index + 1}: {file.name}</h3>
                  {renderFilePreview(file.url, file.type)}
                </div>
              ))}
            </div>
          )}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => setStep('edit')}><ArrowLeft className="h-4 w-4 mr-2" /> Back to Edit</Button>
        </DialogFooter>
      </>
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px]">
        {step === 'edit' && renderEditStep()}
        {step === 'preview' && renderPreviewStep()}
      </DialogContent>
    </Dialog>
  );
}
