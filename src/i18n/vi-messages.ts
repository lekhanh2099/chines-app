import common from "../../messages/vi/common.json";
import shell from "../../messages/vi/shell.json";
import auth from "../../messages/vi/auth.json";
import inspector from "../../messages/vi/inspector.json";
import settings from "../../messages/vi/settings.json";
import notes from "../../messages/vi/notes.json";
import noteTabs from "../../messages/vi/note-tabs.json";
import noteEditor from "../../messages/vi/note-editor.json";
import reader from "../../messages/vi/reader.json";
import readerStudy from "../../messages/vi/reader-study.json";
import readerDocument from "../../messages/vi/reader-document.json";
import dailyReading from "../../messages/vi/daily-reading.json";
import readerDataQuality from "../../messages/vi/reader-data-quality.json";
import humanities from "../../messages/vi/humanities.json";
import humanitiesPractice from "../../messages/vi/humanities-practice.json";
import aiSettings from "../../messages/vi/ai-settings.json";
import aiConversation from "../../messages/vi/ai-conversation.json";
import aiConversationSettings from "../../messages/vi/ai-conversation-settings.json";
import aiLookupSettings from "../../messages/vi/ai-lookup-settings.json";
import aiUsage from "../../messages/vi/ai-usage.json";
import apiKeySetup from "../../messages/vi/api-key-setup.json";
import home from "../../messages/vi/home.json";
import vocab from "../../messages/vi/vocab.json";
import notebook from "../../messages/vi/notebook.json";
import businessChinese from "../../messages/vi/business-chinese.json";
import ttsStudio from "../../messages/vi/tts-studio.json";
import dictation from "../../messages/vi/dictation.json";
import listening from "../../messages/vi/listening.json";
import radicals from "../../messages/vi/radicals.json";
import speakingDrills from "../../messages/vi/speaking-drills.json";
import youtubeShadowing from "../../messages/vi/youtube-shadowing.json";
import skillsHub from "../../messages/vi/skills-hub.json";
import examHub from "../../messages/vi/exam-hub.json";
import passiveListening from "../../messages/vi/passive-listening.json";
import savedAnswers from "../../messages/vi/saved-answers.json";
import studySheet from "../../messages/vi/study-sheet.json";

/** Every interface message in Vietnamese, composed into the namespaces the app reads. */
export const viMessages = {
 Common: common,
 Shell: shell,
 Auth: auth,
 Inspector: inspector,
 Settings: settings,
 Notes: { ...notes, tabs: noteTabs, editor: noteEditor },
 Reader: { ...reader, study: readerStudy, document: readerDocument },
 DailyReading: dailyReading,
 ReaderDataQuality: readerDataQuality,
 Humanities: humanities,
 HumanitiesPractice: humanitiesPractice,
 AiSettings: aiSettings,
 AiConversation: aiConversation,
 AiConversationSettings: aiConversationSettings,
 AiLookupSettings: aiLookupSettings,
 AiUsage: aiUsage,
 ApiKeySetup: apiKeySetup,
 Home: home,
 Vocab: vocab,
 Notebook: notebook,
 BusinessChinese: businessChinese,
 TtsStudio: ttsStudio,
 Dictation: dictation,
 Listening: listening,
 Radicals: radicals,
 SpeakingDrills: speakingDrills,
 YoutubeShadowing: youtubeShadowing,
 SkillsHub: skillsHub,
 ExamHub: examHub,
 PassiveListening: passiveListening,
 SavedAnswers: savedAnswers,
 StudySheet: studySheet,
};
