import { ExamHubPage } from "@/features/exam-hub/ExamHubPage";
import { getExamHubInitialPayload } from "@/features/exam-hub/model/exam-hub-data";
import { SkillsHubHeaderContext } from "@/features/skills-hub/SkillsHubHeaderContext";

export default function ExamHubRoutePage() {
 const initialPayload = getExamHubInitialPayload();

 return (
  <>
   <SkillsHubHeaderContext sectionId="examHub" />
   <ExamHubPage initialPayload={initialPayload} />
  </>
 );
}
