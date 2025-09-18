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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/components/ui/use-toast";
import { Loader2 } from "lucide-react";
import backend from "~backend/client";
import type { Classroom } from "~backend/classroom/types";

interface CreateClassroomDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onClassroomCreated: (classroom: Classroom) => void;
}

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

export function CreateClassroomDialog({ open, onOpenChange, onClassroomCreated }: CreateClassroomDialogProps) {
  const [name, setName] = useState("");
  const [gradeLevel, setGradeLevel] = useState<number | null>(null);
  const [subject, setSubject] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!name.trim() || !gradeLevel || !subject) {
      toast({
        title: "Missing information",
        description: "Please fill in all required fields.",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);
    try {
      const classroom = await backend.classroom.createClassroom({
        name: name.trim(),
        gradeLevel,
        subject,
      });

      onClassroomCreated(classroom);
      
      // Reset form
      setName("");
      setGradeLevel(null);
      setSubject("");
    } catch (error) {
      console.error("Failed to create classroom:", error);
      toast({
        title: "Failed to create classroom",
        description: "Could not create the classroom. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Create New Classroom</DialogTitle>
          <DialogDescription>
            Set up a new classroom to manage students and assignments.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="grid gap-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="name">
                Classroom Name <span className="text-red-500">*</span>
              </Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Math 101, English Literature"
                required
              />
            </div>
            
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
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  Creating...
                </>
              ) : (
                "Create Classroom"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
