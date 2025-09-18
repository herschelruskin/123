import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/use-toast";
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
import { Plus, Users, BookOpen, ChevronRight, Loader2, Trash2 } from "lucide-react";
import { CreateClassroomDialog } from "./CreateClassroomDialog";
import { ClassroomDetailView } from "./ClassroomDetailView";
import backend from "~backend/client";
import type { Classroom } from "~backend/classroom/types";

export function ClassroomTab() {
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [selectedClassroom, setSelectedClassroom] = useState<Classroom | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [deletingClassroomId, setDeletingClassroomId] = useState<number | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [classroomToDelete, setClassroomToDelete] = useState<Classroom | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    loadClassrooms();
  }, []);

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
      setIsLoading(false);
    }
  };

  const handleClassroomCreated = (classroom: Classroom) => {
    setClassrooms(prev => [classroom, ...prev]);
    setShowCreateDialog(false);
    toast({
      title: "Classroom created",
      description: `${classroom.name} has been created successfully.`,
    });
  };

  const handleBackToList = () => {
    setSelectedClassroom(null);
  };

  const handleDeleteClick = (classroom: Classroom, event: React.MouseEvent) => {
    event.stopPropagation();
    setClassroomToDelete(classroom);
    setDeleteDialogOpen(true);
  };

  const confirmDelete = async () => {
    if (!classroomToDelete) return;

    setDeletingClassroomId(classroomToDelete.id);
    try {
      await backend.classroom.deleteClassroom({ id: classroomToDelete.id });
      
      setClassrooms(prev => prev.filter(c => c.id !== classroomToDelete.id));
      
      // If we're currently viewing the deleted classroom, go back to list
      if (selectedClassroom?.id === classroomToDelete.id) {
        setSelectedClassroom(null);
      }
      
      toast({
        title: "Classroom deleted",
        description: `${classroomToDelete.name} has been deleted successfully.`,
      });
    } catch (error) {
      console.error("Failed to delete classroom:", error);
      toast({
        title: "Delete failed",
        description: "Could not delete the classroom. Please try again.",
        variant: "destructive",
      });
    } finally {
      setDeletingClassroomId(null);
      setDeleteDialogOpen(false);
      setClassroomToDelete(null);
    }
  };

  if (selectedClassroom) {
    return (
      <ClassroomDetailView
        classroom={selectedClassroom}
        onBack={handleBackToList}
        onClassroomUpdated={(updatedClassroom) => {
          setSelectedClassroom(updatedClassroom);
          setClassrooms(prev => prev.map(c => c.id === updatedClassroom.id ? updatedClassroom : c));
        }}
      />
    );
  }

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
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5" />
                Classrooms
              </CardTitle>
              <CardDescription>
                Manage your classrooms, students, and assignments.
              </CardDescription>
            </div>
            <Button onClick={() => setShowCreateDialog(true)} className="flex items-center gap-2">
              <Plus className="h-4 w-4" />
              New Classroom
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {classrooms.length === 0 ? (
            <div className="text-center py-12">
              <Users className="h-12 w-12 mx-auto text-gray-400 mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No classrooms yet</h3>
              <p className="text-gray-600 mb-4">
                Create your first classroom to start managing students and assignments.
              </p>
              <Button onClick={() => setShowCreateDialog(true)} className="flex items-center gap-2">
                <Plus className="h-4 w-4" />
                Create Classroom
              </Button>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {classrooms.map((classroom) => (
                <Card key={classroom.id} className="cursor-pointer hover:shadow-md transition-shadow">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <Button
                        variant="ghost"
                        className="flex-1 h-auto p-0 justify-start"
                        onClick={() => setSelectedClassroom(classroom)}
                      >
                        <div className="flex items-center justify-between w-full">
                          <div className="text-left">
                            <h3 className="font-medium text-lg">{classroom.name}</h3>
                            <div className="flex items-center gap-2 mt-1">
                              <Badge variant="secondary">Grade {classroom.gradeLevel}</Badge>
                              <Badge variant="outline">{classroom.subject}</Badge>
                            </div>
                            <p className="text-sm text-gray-500 mt-2">
                              Created {classroom.createdAt.toLocaleDateString()}
                            </p>
                          </div>
                          <ChevronRight className="h-5 w-5 text-gray-400" />
                        </div>
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 w-8 p-0 text-red-500 hover:text-red-700 hover:bg-red-50 ml-2"
                        onClick={(e) => handleDeleteClick(classroom, e)}
                        disabled={deletingClassroomId === classroom.id}
                      >
                        {deletingClassroomId === classroom.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Trash2 className="h-4 w-4" />
                        )}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <CreateClassroomDialog
        open={showCreateDialog}
        onOpenChange={setShowCreateDialog}
        onClassroomCreated={handleClassroomCreated}
      />

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Classroom</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this classroom? This action cannot be undone and will permanently delete:
              {classroomToDelete && (
                <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded text-sm">
                  <div className="font-medium text-red-900 mb-2">
                    Classroom: {classroomToDelete.name}
                  </div>
                  <ul className="text-red-800 space-y-1">
                    <li>• All students in this classroom</li>
                    <li>• All assignments for this classroom</li>
                    <li>• All evaluation reports for this classroom</li>
                  </ul>
                </div>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              className="bg-red-600 hover:bg-red-700"
            >
              Delete Classroom
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
