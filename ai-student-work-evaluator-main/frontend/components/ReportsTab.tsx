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
import { ChevronDown, ChevronRight, Download, FileSpreadsheet, Loader2, X, Users, BookOpen, ArrowLeft, FileText, GraduationCap } from "lucide-react";
import { ClassReportDialog } from "./ClassReportDialog";
import backend from "~backend/client";
import type { Evaluation } from "~backend/evaluation/types";

interface ClassroomOverview {
  classroomId: number;
  classroomName: string;
  gradeLevel: number;
  subject: string;
  assignmentCount: number;
  totalEvaluations: number;
}

interface AssignmentReport {
  assignmentId: number;
  assignmentName: string;
  studentCount: number;
  averageScore?: number;
  hasAggregation: boolean;
}

interface StudentReport {
  evaluationId: number;
  studentId: number;
  studentName: string;
  totalMarksEarned?: number;
  totalMarksPossible?: number;
  percentage?: number;
  createdAt: Date;
}

interface ReportsTabProps {
  onEvaluationDeleted: () => void;
}

type ViewState = 
  | { type: 'overview' }
  | { type: 'classroom'; classroomId: number; classroomName: string }
  | { type: 'assignment'; assignmentId: number; assignmentName: string; classroomName: string; classroomId: number; hasAggregation: boolean }
  | { type: 'evaluation'; evaluationId: number; studentName: string; assignmentName: string; classroomName: string; classroomId: number; assignmentId: number };

// Persistent cache for storing loaded data to prevent state loss on navigation
interface DataCache {
  classrooms: ClassroomOverview[];
  assignments: Map<number, AssignmentReport[]>;
  students: Map<number, StudentReport[]>;
  evaluations: Map<number, any>; // Store the full GetEvaluationResponse
  assignmentDetails: Map<number, { id: number; name: string; classroomId: number; classroomName: string; hasAggregation: boolean }>;
}

export function ReportsTab({ onEvaluationDeleted }: ReportsTabProps) {
  const [viewState, setViewState] = useState<ViewState>({ type: 'overview' });
  const [dataCache, setDataCache] = useState<DataCache>({
    classrooms: [],
    assignments: new Map(),
    students: new Map(),
    evaluations: new Map(),
    assignmentDetails: new Map(),
  });
  const [isLoading, setIsLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [evaluationToDelete, setEvaluationToDelete] = useState<{ id: number; studentName: string } | null>(null);
  const [showClassReportDialog, setShowClassReportDialog] = useState(false);
  const [selectedAssignmentForReport, setSelectedAssignmentForReport] = useState<{
    id: number;
    name: string;
    classroomName: string;
  } | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    if (viewState.type === 'overview') {
      loadClassroomOverview();
    } else if (viewState.type === 'classroom') {
      loadClassroomReports(viewState.classroomId);
    } else if (viewState.type === 'assignment') {
      loadAssignmentReports(viewState.assignmentId);
    } else if (viewState.type === 'evaluation') {
      loadEvaluationDetails(viewState.evaluationId);
    }
  }, [viewState]);

  const loadClassroomOverview = async () => {
    // Check cache first
    if (dataCache.classrooms.length > 0) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    try {
      const response = await backend.evaluation.getReportsOverview();
      setDataCache(prev => ({
        ...prev,
        classrooms: response.classrooms,
      }));
    } catch (error) {
      console.error("Failed to load classroom overview:", error);
      toast({
        title: "Failed to load reports",
        description: "Could not load classroom overview. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const loadClassroomReports = async (classroomId: number) => {
    // Check cache first
    if (dataCache.assignments.has(classroomId)) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    try {
      const response = await backend.evaluation.getClassroomReports({ classroomId });
      setDataCache(prev => ({
        ...prev,
        assignments: new Map(prev.assignments).set(classroomId, response.assignments),
      }));
    } catch (error) {
      console.error("Failed to load classroom reports:", error);
      toast({
        title: "Failed to load reports",
        description: "Could not load reports for this classroom.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const loadAssignmentReports = async (assignmentId: number) => {
    // Check cache first
    if (dataCache.students.has(assignmentId)) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    try {
      console.log("Loading assignment reports for assignment ID:", assignmentId);
      const response = await backend.evaluation.getAssignmentReports({ assignmentId });
      
      // Cache both the students and assignment details
      setDataCache(prev => ({
        ...prev,
        students: new Map(prev.students).set(assignmentId, response.students),
        assignmentDetails: new Map(prev.assignmentDetails).set(assignmentId, {
          ...response.assignment,
          hasAggregation: response.hasAggregation,
        }),
      }));
    } catch (error) {
      console.error("Failed to load assignment reports:", error);
      
      // Check if it's a "no evaluations" error vs a real error
      const errorMessage = error instanceof Error ? error.message : String(error);
      if (errorMessage.includes("No evaluations found")) {
        // This is expected for assignments without evaluations, set empty data
        setDataCache(prev => ({
          ...prev,
          students: new Map(prev.students).set(assignmentId, []),
        }));
      } else {
        toast({
          title: "Failed to load reports",
          description: "Could not load reports for this assignment. Please try again.",
          variant: "destructive",
        });
      }
    } finally {
      setIsLoading(false);
    }
  };

  const loadEvaluationDetails = async (evaluationId: number) => {
    // Check cache first
    if (dataCache.evaluations.has(evaluationId)) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    try {
      const response = await backend.evaluation.getEvaluation({ id: evaluationId });
      setDataCache(prev => ({
        ...prev,
        evaluations: new Map(prev.evaluations).set(evaluationId, response),
      }));
    } catch (error) {
      console.error("Failed to load evaluation details:", error);
      toast({
        title: "Failed to load details",
        description: "Could not load evaluation details. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteClick = (evaluationId: number, studentName: string, event: React.MouseEvent) => {
    event.stopPropagation();
    setEvaluationToDelete({ id: evaluationId, studentName });
    setDeleteDialogOpen(true);
  };

  const confirmDelete = async () => {
    if (!evaluationToDelete) return;

    setDeletingId(evaluationToDelete.id);
    try {
      await backend.evaluation.deleteEvaluation({ id: evaluationToDelete.id });
      
      toast({
        title: "Report deleted",
        description: "The evaluation report has been deleted successfully.",
      });
      
      // Clear cache for affected data and reload
      if (viewState.type === 'assignment') {
        const newStudentsMap = new Map(dataCache.students);
        newStudentsMap.delete(viewState.assignmentId);
        setDataCache(prev => ({
          ...prev,
          students: newStudentsMap,
        }));
        // Reload assignment reports
        await loadAssignmentReports(viewState.assignmentId);
      } else if (viewState.type === 'evaluation') {
        setViewState({ type: 'overview' });
      }
      
      onEvaluationDeleted();
    } catch (error) {
      console.error("Failed to delete evaluation:", error);
      toast({
        title: "Delete failed",
        description: "Could not delete the evaluation report. Please try again.",
        variant: "destructive",
      });
    } finally {
      setDeletingId(null);
      setDeleteDialogOpen(false);
      setEvaluationToDelete(null);
    }
  };

  const handleClassReportClick = (assignmentId: number, assignmentName: string, classroomName: string, event?: React.MouseEvent) => {
    if (event) {
      event.stopPropagation();
    }
    setSelectedAssignmentForReport({
      id: assignmentId,
      name: assignmentName,
      classroomName
    });
    setShowClassReportDialog(true);
  };

  const downloadPDF = (evaluation: Evaluation, studentName: string, assignmentName: string, classroomName: string) => {
    const content = `
AI Student Work Evaluation Report

Date: ${evaluation.createdAt.toLocaleDateString()}
Classroom: ${classroomName}
Assignment: ${assignmentName}
Student: ${studentName}

AI Analysis:
${evaluation.aiResponse}

Detailed Results:
${evaluation.results.map((result, index) => `
${index + 1}. Question: ${result.question}
   Answer: ${result.answer}
   Quality Score: ${result.score}/10
   ${result.totalMarks ? `Total Marks: ${result.totalMarks}` : ''}
   ${result.marksAwarded ? `Marks Awarded: ${result.marksAwarded}` : ''}
   Justification: ${result.justification}
`).join('\n')}
    `;

    const blob = new Blob([content], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `evaluation-${evaluation.id}-${studentName.replace(/\s+/g, '-')}-${evaluation.createdAt.toISOString().split('T')[0]}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const exportCSV = (evaluation: Evaluation, studentName: string, assignmentName: string, classroomName: string) => {
    const headers = ["Student", "Assignment", "Classroom", "Question", "Answer", "Quality Score", "Total Marks", "Marks Awarded", "Justification"];
    const rows = evaluation.results.map(result => [
      `"${studentName.replace(/"/g, '""')}"`,
      `"${assignmentName.replace(/"/g, '""')}"`,
      `"${classroomName.replace(/"/g, '""')}"`,
      `"${result.question.replace(/"/g, '""')}"`,
      `"${result.answer.replace(/"/g, '""')}"`,
      result.score.toString(),
      result.totalMarks?.toString() || "",
      result.marksAwarded?.toString() || "",
      `"${result.justification.replace(/"/g, '""')}"`,
    ]);

    const csvContent = [headers.join(","), ...rows.map(row => row.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `evaluation-${evaluation.id}-${studentName.replace(/\s+/g, '-')}-results.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const formatScore = (earned?: number, possible?: number) => {
    if (earned === undefined || possible === undefined || earned === null || possible === null) {
      return null;
    }
    const percentage = Math.round((earned / possible) * 100);
    return {
      fraction: `${earned.toFixed(1)}/${possible.toFixed(1)}`,
      percentage: `${percentage}%`
    };
  };

  const calculateTotalScore = (results: any[]) => {
    if (results.length === 0) return null;
    
    const totalEarned = results.reduce((sum, r) => sum + (r.marksAwarded || 0), 0);
    const totalPossible = results.reduce((sum, r) => sum + (r.totalMarks || 0), 0);
    
    if (totalPossible === 0) return null;
    
    return formatScore(totalEarned, totalPossible);
  };

  const renderBreadcrumb = () => {
    const items = [];
    
    if (viewState.type !== 'overview') {
      items.push(
        <Button
          key="overview"
          variant="ghost"
          size="sm"
          onClick={() => setViewState({ type: 'overview' })}
          className="text-blue-600 hover:text-blue-800"
        >
          All Classrooms
        </Button>
      );
    }

    if (viewState.type === 'classroom' || viewState.type === 'assignment' || viewState.type === 'evaluation') {
      const classroomName = viewState.type === 'classroom' ? viewState.classroomName : 
                           viewState.type === 'assignment' ? viewState.classroomName :
                           viewState.classroomName;
      items.push(
        <span key="separator1" className="text-gray-400">›</span>,
        <span key="classroom" className="text-gray-600">{classroomName}</span>
      );
    }

    if (viewState.type === 'assignment' || viewState.type === 'evaluation') {
      const assignmentName = viewState.type === 'assignment' ? viewState.assignmentName : viewState.assignmentName;
      items.push(
        <span key="separator2" className="text-gray-400">›</span>,
        <span key="assignment" className="text-gray-600">{assignmentName}</span>
      );
    }

    if (viewState.type === 'evaluation') {
      items.push(
        <span key="separator3" className="text-gray-400">›</span>,
        <span key="student" className="text-gray-600">{viewState.studentName}</span>
      );
    }

    return (
      <div className="flex items-center gap-2 text-sm mb-4">
        {items}
      </div>
    );
  };

  // Get current data from cache
  const currentClassrooms = dataCache.classrooms;
  const currentAssignments = viewState.type === 'classroom' || viewState.type === 'assignment' || viewState.type === 'evaluation' 
    ? dataCache.assignments.get(viewState.classroomId) || [] 
    : [];
  const currentStudents = viewState.type === 'assignment' || viewState.type === 'evaluation'
    ? dataCache.students.get(viewState.assignmentId) || []
    : [];
  const currentEvaluationData = viewState.type === 'evaluation'
    ? dataCache.evaluations.get(viewState.evaluationId) || null
    : null;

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
            <div className="flex items-center gap-4">
              {viewState.type !== 'overview' && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    if (viewState.type === 'classroom') {
                      setViewState({ type: 'overview' });
                    } else if (viewState.type === 'assignment') {
                      setViewState({ 
                        type: 'classroom', 
                        classroomId: viewState.classroomId, 
                        classroomName: viewState.classroomName 
                      });
                    } else if (viewState.type === 'evaluation') {
                      setViewState({ 
                        type: 'assignment', 
                        assignmentId: viewState.assignmentId, 
                        assignmentName: viewState.assignmentName, 
                        classroomName: viewState.classroomName,
                        classroomId: viewState.classroomId,
                        hasAggregation: false
                      });
                    }
                  }}
                >
                  <ArrowLeft className="h-4 w-4" />
                </Button>
              )}
              <div>
                <CardTitle>
                  {viewState.type === 'overview' && "Evaluation Reports"}
                  {viewState.type === 'classroom' && `${viewState.classroomName} - Assignments`}
                  {viewState.type === 'assignment' && `${viewState.assignmentName} - Students`}
                  {viewState.type === 'evaluation' && `${viewState.studentName} - Evaluation Details`}
                </CardTitle>
                <CardDescription>
                  {viewState.type === 'overview' && "View reports organized by classroom and assignment."}
                  {viewState.type === 'classroom' && "Select an assignment to view student reports."}
                  {viewState.type === 'assignment' && "Select a student to view their detailed evaluation."}
                  {viewState.type === 'evaluation' && "Detailed evaluation results and analysis."}
                </CardDescription>
              </div>
            </div>
            
            {/* Download Overview Button - Top Right */}
            {viewState.type === 'assignment' && viewState.hasAggregation && (
              <Button
                variant="outline"
                className="flex items-center gap-2"
                onClick={() => handleClassReportClick(viewState.assignmentId, viewState.assignmentName, viewState.classroomName)}
              >
                <FileText className="h-4 w-4" />
                Download Overview
              </Button>
            )}
          </div>
          {renderBreadcrumb()}
        </CardHeader>
        <CardContent>
          {/* Overview: List of Classrooms */}
          {viewState.type === 'overview' && (
            <>
              {currentClassrooms.length === 0 ? (
                <div className="text-center py-12">
                  <BookOpen className="h-12 w-12 mx-auto text-gray-400 mb-4" />
                  <h3 className="text-lg font-medium text-gray-900 mb-2">No classrooms yet</h3>
                  <p className="text-gray-600">
                    Create some classrooms and assignments to see reports here.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {currentClassrooms.map((classroom) => (
                    <Card key={classroom.classroomId} className="cursor-pointer hover:shadow-md transition-shadow">
                      <CardContent className="p-4">
                        <Button
                          variant="ghost"
                          className="w-full h-auto p-0 justify-start"
                          onClick={() => setViewState({ 
                            type: 'classroom', 
                            classroomId: classroom.classroomId, 
                            classroomName: classroom.classroomName 
                          })}
                        >
                          <div className="flex items-center justify-between w-full">
                            <div className="text-left">
                              <h3 className="font-medium text-lg">{classroom.classroomName}</h3>
                              <div className="flex items-center gap-2 mt-1">
                                <Badge variant="secondary">Grade {classroom.gradeLevel}</Badge>
                                <Badge variant="outline">{classroom.subject}</Badge>
                              </div>
                              <p className="text-sm text-gray-500 mt-2">
                                {classroom.assignmentCount > 0 ? (
                                  <>
                                    {classroom.assignmentCount} assignment{classroom.assignmentCount !== 1 ? 's' : ''} with reports • {classroom.totalEvaluations} evaluation{classroom.totalEvaluations !== 1 ? 's' : ''}
                                  </>
                                ) : (
                                  "No evaluations yet"
                                )}
                              </p>
                            </div>
                            <ChevronRight className="h-5 w-5 text-gray-400" />
                          </div>
                        </Button>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </>
          )}

          {/* Classroom View: List of Assignments */}
          {viewState.type === 'classroom' && (
            <>
              {currentAssignments.length === 0 ? (
                <div className="text-center py-12">
                  <BookOpen className="h-8 w-8 mx-auto text-gray-400 mb-2" />
                  <p className="text-gray-600">No assignments with reports found for this classroom.</p>
                  <p className="text-sm text-gray-500 mt-2">
                    Upload and evaluate student work to see reports here.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {currentAssignments.map((assignment) => (
                    <Card key={assignment.assignmentId} className="hover:shadow-md transition-shadow">
                      <CardContent className="p-4">
                        <Button
                          variant="ghost"
                          className="w-full h-auto p-0 justify-start"
                          onClick={() => setViewState({ 
                            type: 'assignment', 
                            assignmentId: assignment.assignmentId, 
                            assignmentName: assignment.assignmentName,
                            classroomName: viewState.classroomName,
                            classroomId: viewState.classroomId,
                            hasAggregation: assignment.hasAggregation
                          })}
                        >
                          <div className="flex items-center justify-between w-full">
                            <div className="text-left">
                              <h3 className="font-medium text-lg">{assignment.assignmentName}</h3>
                              <div className="flex items-center gap-2 mt-1">
                                <Badge variant="secondary">{assignment.studentCount} student{assignment.studentCount !== 1 ? 's' : ''}</Badge>
                                {assignment.averageScore && (
                                  <Badge variant="outline">{assignment.averageScore.toFixed(1)}% avg</Badge>
                                )}
                                {assignment.hasAggregation && (
                                  <Badge variant="default" className="bg-green-600">
                                    Overview Available
                                  </Badge>
                                )}
                              </div>
                              {!assignment.hasAggregation && (
                                <div className="mt-2 text-xs text-gray-500">
                                  Use batch upload process to enable overview reports
                                </div>
                              )}
                            </div>
                            <ChevronRight className="h-5 w-5 text-gray-400" />
                          </div>
                        </Button>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </>
          )}

          {/* Assignment View: List of Students */}
          {viewState.type === 'assignment' && (
            <>
              {currentStudents.length === 0 ? (
                <div className="text-center py-12">
                  <Users className="h-8 w-8 mx-auto text-gray-400 mb-2" />
                  <p className="text-gray-600">No student reports found for this assignment.</p>
                  <p className="text-sm text-gray-500 mt-2">
                    Upload and evaluate student work for this assignment to see reports here.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {currentStudents.map((student) => {
                    const score = formatScore(student.totalMarksEarned, student.totalMarksPossible);
                    
                    return (
                      <Card key={student.evaluationId} className="cursor-pointer hover:shadow-md transition-shadow">
                        <CardContent className="p-4">
                          <div className="flex items-center justify-between">
                            <Button
                              variant="ghost"
                              className="flex-1 h-auto p-0 justify-start"
                              onClick={() => setViewState({ 
                                type: 'evaluation', 
                                evaluationId: student.evaluationId, 
                                studentName: student.studentName,
                                assignmentName: viewState.assignmentName,
                                classroomName: viewState.classroomName,
                                classroomId: viewState.classroomId,
                                assignmentId: viewState.assignmentId
                              })}
                            >
                              <div className="flex items-center justify-between w-full">
                                <div className="text-left">
                                  <h3 className="font-medium text-lg">{student.studentName}</h3>
                                  <p className="text-sm text-gray-500">
                                    Evaluated {student.createdAt.toLocaleDateString()}
                                  </p>
                                </div>
                                <div className="flex items-center gap-2">
                                  {score && (
                                    <>
                                      <Badge variant="outline" className="font-mono">
                                        {score.fraction}
                                      </Badge>
                                      <Badge variant="secondary">
                                        {score.percentage}
                                      </Badge>
                                    </>
                                  )}
                                  <ChevronRight className="h-5 w-5 text-gray-400" />
                                </div>
                              </div>
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-6 w-6 p-0 text-red-500 hover:text-red-700 hover:bg-red-50 ml-2"
                              onClick={(e) => handleDeleteClick(student.evaluationId, student.studentName, e)}
                              disabled={deletingId === student.evaluationId}
                            >
                              {deletingId === student.evaluationId ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <X className="h-3 w-3" />
                              )}
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {/* Evaluation View: Detailed Report */}
          {viewState.type === 'evaluation' && currentEvaluationData && (
            <div className="space-y-6">
              <div className="space-y-4">
                <h4 className="font-medium">Original Images</h4>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                  {currentEvaluationData.evaluation.imageUrls.map((url: string, index: number) => (
                    <img
                      key={index}
                      src={url}
                      alt={`Original image ${index + 1}`}
                      className="w-full h-32 object-cover rounded-lg border"
                    />
                  ))}
                </div>
              </div>

              {(() => {
                const totalScore = calculateTotalScore(currentEvaluationData.evaluation.results);
                if (totalScore) {
                  return (
                    <div className="space-y-4">
                      <h4 className="font-medium">Score Calculation Summary</h4>
                      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                        <div className="space-y-2">
                          <div className="flex justify-between items-center">
                            <span className="font-medium">Total Marks Earned:</span>
                            <span className="font-mono">{totalScore.fraction.split('/')[0]}</span>
                          </div>
                          <div className="flex justify-between items-center">
                            <span className="font-medium">Total Possible Marks:</span>
                            <span className="font-mono">{totalScore.fraction.split('/')[1]}</span>
                          </div>
                          <div className="border-t pt-2 flex justify-between items-center">
                            <span className="font-medium text-lg">Final Score:</span>
                            <div className="flex items-center gap-2">
                              <Badge variant="outline" className="font-mono text-lg">
                                {totalScore.fraction}
                              </Badge>
                              <Badge className="text-lg">
                                {totalScore.percentage}
                              </Badge>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                }
                return null;
              })()}

              <div className="space-y-4">
                <h4 className="font-medium">Evaluation Results</h4>
                {currentEvaluationData.evaluation.results.length > 0 ? (
                  <div className="space-y-3">
                    {currentEvaluationData.evaluation.results.map((result: any, index: number) => {
                      const question = result.question;
                      const expectation = currentEvaluationData.curriculumMap?.curriculumExpectations?.find((e: any) => e.questions.includes(question));

                      return (
                        <div key={index} className="bg-gray-50 rounded-lg p-4">
                          <div className="space-y-2">
                            <div>
                              <span className="font-medium">Question:</span> {result.question}
                            </div>
                            <div>
                              <span className="font-medium">Answer:</span> {result.answer}
                            </div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-medium">Quality Score:</span>
                              <Badge variant={result.score >= 7 ? "default" : result.score >= 5 ? "secondary" : "destructive"}>
                                {result.score}/10
                              </Badge>
                              {result.totalMarks && result.totalMarks > 0 && (
                                <>
                                  <span className="font-medium ml-4">Marks:</span>
                                  <Badge variant="outline" className="font-mono">
                                    {result.marksAwarded?.toFixed(1) || 0}/{result.totalMarks}
                                  </Badge>
                                </>
                              )}
                            </div>
                            <div>
                              <span className="font-medium">Justification:</span> {result.justification}
                            </div>
                            {expectation && (
                              <div className="mt-2 p-2 bg-blue-50 border-l-4 border-blue-300">
                                <p className="text-sm font-semibold text-blue-800 flex items-center gap-2">
                                  <GraduationCap className="h-4 w-4" />
                                  Curriculum Expectation
                                </p>
                                <p className="text-sm text-blue-700 mt-1">
                                  <span className="font-mono">{expectation.code}:</span> {expectation.description}
                                </p>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-gray-500">No structured results available. Check the full AI response below.</p>
                )}
              </div>

              <div className="space-y-4">
                <h4 className="font-medium">Full AI Response</h4>
                <div className="bg-gray-50 rounded-lg p-4 max-h-64 overflow-y-auto">
                  <pre className="whitespace-pre-wrap text-sm">
                    {currentEvaluationData.evaluation.aiResponse}
                  </pre>
                </div>
              </div>

              <div className="flex gap-2 pt-4 border-t">
                <Button
                  variant="outline"
                  onClick={() => downloadPDF(currentEvaluationData.evaluation, viewState.studentName, viewState.assignmentName, viewState.classroomName)}
                  className="flex items-center gap-2"
                >
                  <Download className="h-4 w-4" />
                  Download Full Report
                </Button>
                <Button
                  variant="outline"
                  onClick={() => exportCSV(currentEvaluationData.evaluation, viewState.studentName, viewState.assignmentName, viewState.classroomName)}
                  className="flex items-center gap-2"
                >
                  <FileSpreadsheet className="h-4 w-4" />
                  Export Values to CSV
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Evaluation Report</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this evaluation report? This action cannot be undone.
              {evaluationToDelete && (
                <div className="mt-2 p-2 bg-gray-50 rounded text-sm">
                  <strong>Student:</strong> {evaluationToDelete.studentName}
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
              Delete Report
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {selectedAssignmentForReport && (
        <ClassReportDialog
          open={showClassReportDialog}
          onOpenChange={setShowClassReportDialog}
          assignmentId={selectedAssignmentForReport.id}
          assignmentName={selectedAssignmentForReport.name}
          classroomName={selectedAssignmentForReport.classroomName}
        />
      )}
    </>
  );
}
