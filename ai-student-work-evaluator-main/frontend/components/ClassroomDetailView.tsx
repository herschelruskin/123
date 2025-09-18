import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/use-toast";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  ArrowLeft, 
  Users, 
  BookOpen, 
  Plus, 
  Loader2, 
  X,
  FileText,
  Key,
  Edit,
  Upload,
  GraduationCap
} from "lucide-react";
import { CreateStudentDialog } from "./CreateStudentDialog";
import { CreateAssignmentDialog } from "./CreateAssignmentDialog";
import { EditStudentDialog } from "./EditStudentDialog";
import { EditAssignmentDialog } from "./EditAssignmentDialog";
import { ImportCsvDialog } from "./ImportCsvDialog";
import { CurriculumExpectationsTab } from "./CurriculumExpectationsTab";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import backend from "~backend/client";
import type { Classroom, Student, Assignment } from "~backend/classroom/types";

interface ClassroomDetailViewProps {
  classroom: Classroom;
  onBack: () => void;
  onClassroomUpdated: (classroom: Classroom) => void;
}

export function ClassroomDetailView({ classroom, onBack, onClassroomUpdated }: ClassroomDetailViewProps) {
  const [students, setStudents] = useState<Student[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showCreateStudentDialog, setShowCreateStudentDialog] = useState(false);
  const [showCreateAssignmentDialog, setShowCreateAssignmentDialog] = useState(false);
  const [showEditStudentDialog, setShowEditStudentDialog] = useState(false);
  const [showEditAssignmentDialog, setShowEditAssignmentDialog] = useState(false);
  const [showImportCsvDialog, setShowImportCsvDialog] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [editingAssignment, setEditingAssignment] = useState<Assignment | null>(null);
  const [deletingStudentId, setDeletingStudentId] = useState<number | null>(null);
  const [deletingAssignmentId, setDeletingAssignmentId] = useState<number | null>(null);
  const [deleteStudentDialogOpen, setDeleteStudentDialogOpen] = useState(false);
  const [deleteAssignmentDialogOpen, setDeleteAssignmentDialogOpen] = useState(false);
  const [studentToDelete, setStudentToDelete] = useState<Student | null>(null);
  const [assignmentToDelete, setAssignmentToDelete] = useState<Assignment | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    loadClassroomDetails();
  }, [classroom.id]);

  const loadClassroomDetails = async () => {
    try {
      const response = await backend.classroom.getClassroom({ id: classroom.id });
      setStudents(response.students);
      setAssignments(response.assignments);
    } catch (error) {
      console.error("Failed to load classroom details:", error);
      toast({
        title: "Failed to load classroom details",
        description: "Could not load classroom information. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleStudentCreated = (student: Student) => {
    setStudents(prev => [...prev, student]);
    setShowCreateStudentDialog(false);
    toast({
      title: "Student added",
      description: `${student.fullName} has been added to the classroom.`,
    });
  };

  const handleStudentsImported = (updatedStudents: Student[]) => {
    setStudents(updatedStudents);
    setShowImportCsvDialog(false);
  };

  const handleStudentUpdated = (updatedStudent: Student) => {
    setStudents(prev => prev.map(s => s.id === updatedStudent.id ? updatedStudent : s));
    setShowEditStudentDialog(false);
    setEditingStudent(null);
    toast({
      title: "Student updated",
      description: `${updatedStudent.fullName} has been updated successfully.`,
    });
  };

  const handleAssignmentCreated = (assignment: Assignment) => {
    setAssignments(prev => [assignment, ...prev]);
    setShowCreateAssignmentDialog(false);
    toast({
      title: "Assignment created",
      description: `${assignment.name} has been created successfully.`,
    });
  };

  const handleAssignmentUpdated = (updatedAssignment: Assignment) => {
    setAssignments(prev => prev.map(a => a.id === updatedAssignment.id ? updatedAssignment : a));
    setShowEditAssignmentDialog(false);
    setEditingAssignment(null);
    toast({
      title: "Assignment updated",
      description: `${updatedAssignment.name} has been updated successfully.`,
    });
  };

  const handleEditStudentClick = (student: Student, event: React.MouseEvent) => {
    event.stopPropagation();
    setEditingStudent(student);
    setShowEditStudentDialog(true);
  };

  const handleEditAssignmentClick = (assignment: Assignment, event: React.MouseEvent) => {
    event.stopPropagation();
    setEditingAssignment(assignment);
    setShowEditAssignmentDialog(true);
  };

  const handleDeleteStudentClick = (student: Student, event: React.MouseEvent) => {
    event.stopPropagation();
    setStudentToDelete(student);
    setDeleteStudentDialogOpen(true);
  };

  const handleDeleteAssignmentClick = (assignment: Assignment, event: React.MouseEvent) => {
    event.stopPropagation();
    setAssignmentToDelete(assignment);
    setDeleteAssignmentDialogOpen(true);
  };

  const confirmDeleteStudent = async () => {
    if (!studentToDelete) return;

    setDeletingStudentId(studentToDelete.id);
    try {
      await backend.classroom.deleteStudent({ id: studentToDelete.id });
      setStudents(prev => prev.filter(s => s.id !== studentToDelete.id));
      
      toast({
        title: "Student removed",
        description: `${studentToDelete.fullName} has been removed from the classroom.`,
      });
    } catch (error) {
      console.error("Failed to delete student:", error);
      toast({
        title: "Delete failed",
        description: "Could not remove the student. Please try again.",
        variant: "destructive",
      });
    } finally {
      setDeletingStudentId(null);
      setDeleteStudentDialogOpen(false);
      setStudentToDelete(null);
    }
  };

  const confirmDeleteAssignment = async () => {
    if (!assignmentToDelete) return;

    setDeletingAssignmentId(assignmentToDelete.id);
    try {
      await backend.classroom.deleteAssignment({ id: assignmentToDelete.id });
      setAssignments(prev => prev.filter(a => a.id !== assignmentToDelete.id));
      
      toast({
        title: "Assignment deleted",
        description: `${assignmentToDelete.name} has been deleted.`,
      });
    } catch (error) {
      console.error("Failed to delete assignment:", error);
      toast({
        title: "Delete failed",
        description: "Could not delete the assignment. Please try again.",
        variant: "destructive",
      });
    } finally {
      setDeletingAssignmentId(null);
      setDeleteAssignmentDialogOpen(false);
      setAssignmentToDelete(null);
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin" />
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <Button variant="ghost" size="sm" onClick={onBack}>
                  <ArrowLeft className="h-4 w-4" />
                </Button>
                <div>
                  <CardTitle className="text-2xl">{classroom.name}</CardTitle>
                  <CardDescription className="flex items-center gap-2 mt-1">
                    <Badge variant="secondary">Grade {classroom.gradeLevel}</Badge>
                    <Badge variant="outline">{classroom.subject}</Badge>
                    <span className="text-sm text-gray-500">
                      Created {classroom.createdAt.toLocaleDateString()}
                    </span>
                  </CardDescription>
                </div>
              </div>
              <Button 
                variant="outline"
                onClick={() => setShowImportCsvDialog(true)}
                className="flex items-center gap-2"
              >
                <Upload className="h-4 w-4" />
                Import class
              </Button>
            </div>
          </CardHeader>
        </Card>

        <Tabs defaultValue="students">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="students">Students & Assignments</TabsTrigger>
            <TabsTrigger value="curriculum">Curriculum Expectations</TabsTrigger>
          </TabsList>
          
          <TabsContent value="students" className="mt-6">
            <div className="grid gap-6 lg:grid-cols-2">
              {/* Students Section */}
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="flex items-center gap-2">
                        <Users className="h-5 w-5" />
                        Students ({students.length})
                      </CardTitle>
                      <CardDescription>
                        Manage students in this classroom.
                      </CardDescription>
                    </div>
                    <Button 
                      size="sm" 
                      onClick={() => setShowCreateStudentDialog(true)}
                      className="flex items-center gap-2"
                    >
                      <Plus className="h-4 w-4" />
                      Add Student
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  {students.length === 0 ? (
                    <div className="text-center py-8">
                      <Users className="h-8 w-8 mx-auto text-gray-400 mb-2" />
                      <p className="text-gray-600 mb-4">No students added yet.</p>
                      <div className="flex flex-col gap-2">
                        <Button 
                          size="sm" 
                          onClick={() => setShowCreateStudentDialog(true)}
                          className="flex items-center gap-2"
                        >
                          <Plus className="h-4 w-4" />
                          Add First Student
                        </Button>
                        <Button 
                          size="sm" 
                          variant="outline"
                          onClick={() => setShowImportCsvDialog(true)}
                          className="flex items-center gap-2"
                        >
                          <Upload className="h-4 w-4" />
                          Import from CSV
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-64 overflow-y-auto">
                      {students.map((student) => (
                        <div key={student.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                          <div>
                            <p className="font-medium">{student.fullName}</p>
                            <div className="flex items-center gap-2 text-sm text-gray-600">
                              {student.studentNumber && (
                                <span>#{student.studentNumber}</span>
                              )}
                              <span>Grade {student.gradeLevel}</span>
                            </div>
                          </div>
                          <div className="flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-6 w-6 p-0 text-blue-500 hover:text-blue-700 hover:bg-blue-50"
                              onClick={(e) => handleEditStudentClick(student, e)}
                            >
                              <Edit className="h-3 w-3" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-6 w-6 p-0 text-red-500 hover:text-red-700 hover:bg-red-50"
                              onClick={(e) => handleDeleteStudentClick(student, e)}
                              disabled={deletingStudentId === student.id}
                            >
                              {deletingStudentId === student.id ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <X className="h-3 w-3" />
                              )}
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Assignments Section */}
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="flex items-center gap-2">
                        <BookOpen className="h-5 w-5" />
                        Assignments ({assignments.length})
                      </CardTitle>
                      <CardDescription>
                        Create and manage assignments for evaluation.
                      </CardDescription>
                    </div>
                    <Button 
                      size="sm" 
                      onClick={() => setShowCreateAssignmentDialog(true)}
                      className="flex items-center gap-2"
                    >
                      <Plus className="h-4 w-4" />
                      New Assignment
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  {assignments.length === 0 ? (
                    <div className="text-center py-8">
                      <BookOpen className="h-8 w-8 mx-auto text-gray-400 mb-2" />
                      <p className="text-gray-600 mb-4">No assignments created yet.</p>
                      <Button 
                        size="sm" 
                        onClick={() => setShowCreateAssignmentDialog(true)}
                        className="flex items-center gap-2"
                      >
                        <Plus className="h-4 w-4" />
                        Create First Assignment
                      </Button>
                    </div>
                  ) : (
                    <div className="space-y-3 max-h-64 overflow-y-auto">
                      {assignments.map((assignment) => (
                        <div key={assignment.id} className="border rounded-lg p-3">
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-1">
                                <h4 className="font-medium">{assignment.name}</h4>
                                {assignment.documentType && (
                                  <Badge variant="outline" className="text-xs">
                                    {assignment.documentType === 'rubric' ? (
                                      <>
                                        <FileText className="h-3 w-3 mr-1" />
                                        Rubric
                                      </>
                                    ) : (
                                      <>
                                        <Key className="h-3 w-3 mr-1" />
                                        Answer Key
                                      </>
                                    )}
                                  </Badge>
                                )}
                              </div>
                              {assignment.description && (
                                <p className="text-sm text-gray-600 mb-2">{assignment.description}</p>
                              )}
                              <p className="text-xs text-gray-500">
                                Created {assignment.createdAt.toLocaleDateString()}
                              </p>
                            </div>
                            <div className="flex items-center gap-1">
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-6 w-6 p-0 text-blue-500 hover:text-blue-700 hover:bg-blue-50"
                                onClick={(e) => handleEditAssignmentClick(assignment, e)}
                              >
                                <Edit className="h-3 w-3" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-6 w-6 p-0 text-red-500 hover:text-red-700 hover:bg-red-50"
                                onClick={(e) => handleDeleteAssignmentClick(assignment, e)}
                                disabled={deletingAssignmentId === assignment.id}
                              >
                                {deletingAssignmentId === assignment.id ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  <X className="h-3 w-3" />
                                )}
                              </Button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>
          
          <TabsContent value="curriculum" className="mt-6">
            <CurriculumExpectationsTab classroomId={classroom.id} />
          </TabsContent>
        </Tabs>
      </div>

      <CreateStudentDialog
        open={showCreateStudentDialog}
        onOpenChange={setShowCreateStudentDialog}
        classroomId={classroom.id}
        classroom={classroom}
        onStudentCreated={handleStudentCreated}
      />

      <CreateAssignmentDialog
        open={showCreateAssignmentDialog}
        onOpenChange={setShowCreateAssignmentDialog}
        classroomId={classroom.id}
        onAssignmentCreated={handleAssignmentCreated}
      />

      <ImportCsvDialog
        open={showImportCsvDialog}
        onOpenChange={setShowImportCsvDialog}
        classroomId={classroom.id}
        classroomName={classroom.name}
        onStudentsImported={handleStudentsImported}
      />

      {editingStudent && (
        <EditStudentDialog
          open={showEditStudentDialog}
          onOpenChange={setShowEditStudentDialog}
          student={editingStudent}
          onStudentUpdated={handleStudentUpdated}
        />
      )}

      {editingAssignment && (
        <EditAssignmentDialog
          open={showEditAssignmentDialog}
          onOpenChange={setShowEditAssignmentDialog}
          assignment={editingAssignment}
          onAssignmentUpdated={handleAssignmentUpdated}
        />
      )}

      <AlertDialog open={deleteStudentDialogOpen} onOpenChange={setDeleteStudentDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove Student</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to remove this student from the classroom? This action cannot be undone.
              {studentToDelete && (
                <div className="mt-2 p-2 bg-gray-50 rounded text-sm">
                  <strong>Student:</strong> {studentToDelete.fullName}
                </div>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDeleteStudent}
              className="bg-red-600 hover:bg-red-700"
            >
              Remove Student
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={deleteAssignmentDialogOpen} onOpenChange={setDeleteAssignmentDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Assignment</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this assignment? This action cannot be undone and will affect any related evaluations.
              {assignmentToDelete && (
                <div className="mt-2 p-2 bg-gray-50 rounded text-sm">
                  <strong>Assignment:</strong> {assignmentToDelete.name}
                </div>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDeleteAssignment}
              className="bg-red-600 hover:bg-red-700"
            >
              Delete Assignment
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
