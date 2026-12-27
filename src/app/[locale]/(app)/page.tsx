import { HomeDashboard } from "@/features/home/HomeDashboard";

import {
 getCourseTextbookCatalog,
 getTextbookCatalog,
 isListeningSkillBookKey,
} from "@/features/hanzihome/static-json/textbook-catalog";

export default function HomePage() {
 return (
  <HomeDashboard
   textbooks={[
    ...getCourseTextbookCatalog(),
    ...getTextbookCatalog().filter(
     (book) => book.key !== "tm2" && !isListeningSkillBookKey(book.key),
    ),
   ]}
   listeningBook={getTextbookCatalog().find((book) => isListeningSkillBookKey(book.key))}
  />
 );
}
