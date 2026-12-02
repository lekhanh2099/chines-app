import { ExamHubPage } from "@/features/exam-hub/ExamHubPage";
import { getExamHubDataset } from "@/features/exam-hub/model/exam-hub-data";
import { SkillsHubHeaderContext } from "@/features/skills-hub/SkillsHubHeaderContext";

export default function ExamHubRoutePage() {
 const dataset = getExamHubDataset();

 return (
  <>
   <SkillsHubHeaderContext sectionId="examHub" />
   <ExamHubPage dataset={dataset} />
  </>
 );
}
