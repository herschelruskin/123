import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/use-toast";
import { Loader2, GraduationCap, CheckCircle, Circle } from "lucide-react";
import backend from "~backend/client";
import type { ClassroomCoverage } from "~backend/classroom/types";

interface CurriculumExpectationsTabProps {
  classroomId: number;
}

export function CurriculumExpectationsTab({ classroomId }: CurriculumExpectationsTabProps) {
  const [expectations, setExpectations] = useState<ClassroomCoverage[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    loadCoverage();
  }, [classroomId]);

  const loadCoverage = async () => {
    setIsLoading(true);
    try {
      const response = await backend.classroom.getClassroomCoverage({ classroomId });
      setExpectations(response.expectations);
    } catch (error) {
      console.error("Failed to load curriculum coverage:", error);
      toast({
        title: "Failed to load curriculum coverage",
        description: "Could not load curriculum information. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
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
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <GraduationCap className="h-5 w-5" />
          Curriculum Expectations
        </CardTitle>
        <CardDescription>
          Track which curriculum expectations have been covered by assignments in this classroom.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {expectations.length === 0 ? (
          <div className="text-center py-12">
            <GraduationCap className="h-12 w-12 mx-auto text-gray-400 mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No Curriculum Found</h3>
            <p className="text-gray-600">
              No curriculum has been linked to this classroom's grade level and subject.
            </p>
            <p className="text-sm text-gray-500 mt-1">
              An administrator can upload a curriculum document in the Admin tab.
            </p>
          </div>
        ) : (
          <div className="space-y-3 max-h-[60vh] overflow-y-auto">
            {expectations.map((exp) => (
              <div 
                key={exp.code} 
                className={`border rounded-lg p-4 transition-colors ${
                  exp.coverageCount > 0 ? 'bg-green-50 border-green-200' : 'bg-gray-50'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <h4 className="font-medium font-mono text-blue-700">{exp.code}</h4>
                      {exp.coverageCount > 0 ? (
                        <Badge variant="default" className="bg-green-600">
                          <CheckCircle className="h-3 w-3 mr-1" />
                          Covered
                        </Badge>
                      ) : (
                        <Badge variant="secondary">
                          <Circle className="h-3 w-3 mr-1" />
                          Not Covered
                        </Badge>
                      )}
                    </div>
                    <p className="text-sm text-gray-700">{exp.description}</p>
                  </div>
                  {exp.coverageCount > 0 && (
                    <div className="text-right ml-4">
                      <p className="text-sm font-medium text-gray-800">
                        {exp.coverageCount}
                      </p>
                      <p className="text-xs text-gray-600">
                        assignment{exp.coverageCount !== 1 ? 's' : ''}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
