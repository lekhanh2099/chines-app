"use client";

import { useState, type ComponentProps, type ReactNode } from "react";
import { Play, Settings2, Square, Volume2 } from "lucide-react";
import { useTranslations } from "next-intl";

import { Badge } from "@/components/ui/display/badge";
import { Button } from "@/components/ui/actions/button";
import { Card } from "@/components/ui/layout/card";
import {
 Dialog,
 DialogBody,
 DialogContent,
 DialogDescription,
 DialogHeader,
 DialogTitle,
 DialogTrigger,
} from "@/components/ui/overlays/dialog";
import {
 Select,
 SelectContent,
 SelectGroup,
 SelectItem,
 SelectTrigger,
 SelectValue,
} from "@/components/ui/forms/select";
import { Typography } from "@/components/ui/display/typography";
import { useFastMandarinSpeech } from "@/features/hanzihome/hooks/useFastMandarinSpeech";
import { DialogueVoiceSettings } from "@/features/hanzihome/speech/DialogueVoiceSettings";
import { useOptionalSharedMandarinTts } from "@/features/speech/MandarinTtsProvider";
import { DEFAULT_MANDARIN_VOICE, MANDARIN_VOICE_STORAGE_KEY } from "@/hooks/useTTS";
import { STANDARD_MANDARIN_VOICES } from "@/features/speech/mandarin-voices";

type VoiceSettingsDialogProps = {
 readonly trigger?: ReactNode | null;
 readonly open?: boolean;
 readonly onOpenChange?: (open: boolean) => void;
 readonly onCloseAutoFocus?: ComponentProps<typeof DialogContent>["onCloseAutoFocus"];
};

export function VoiceSettingsDialog({
 trigger,
 open: controlledOpen,
 onOpenChange: setControlledOpen,
 onCloseAutoFocus,
}: VoiceSettingsDialogProps) {
 const t = useTranslations("Shell.header");
 const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
 const isControlled = controlledOpen !== undefined;
 const open = isControlled ? controlledOpen : uncontrolledOpen;
 const [isTestingVoice, setIsTestingVoice] = useState(false);

 const tts = useOptionalSharedMandarinTts();
 const [localVoice, setLocalVoice] = useState(DEFAULT_MANDARIN_VOICE);
 const selectedVoiceName = tts?.selectedVoiceName || localVoice || DEFAULT_MANDARIN_VOICE;

 const fastSpeech = useFastMandarinSpeech();

 const selectedVoiceMeta =
  STANDARD_MANDARIN_VOICES.find((v) => v.shortName === selectedVoiceName) ??
  STANDARD_MANDARIN_VOICES[0];

 const handleVoiceChange = (nextVoice: string) => {
  if (isTestingVoice) {
   fastSpeech.stop();
   setIsTestingVoice(false);
  }
  setLocalVoice(nextVoice);
  tts?.setSelectedVoiceName(nextVoice);
  if (typeof window !== "undefined") {
   try {
    window.localStorage.setItem(MANDARIN_VOICE_STORAGE_KEY, nextVoice);
   } catch {
    // Ignore storage errors in private browsing
   }
  }
 };

 const handleTogglePreview = () => {
  if (isTestingVoice) {
   fastSpeech.stop();
   setIsTestingVoice(false);
   return;
  }

  setIsTestingVoice(true);
  fastSpeech.speak("你好，很高兴认识你。欢迎学习中文！", {
   voice: selectedVoiceName,
   rate: 1.0,
   onFinish: () => setIsTestingVoice(false),
  });
 };

 const handleOpenChange = (nextOpen: boolean) => {
  if (isControlled) {
   setControlledOpen?.(nextOpen);
  } else {
   setUncontrolledOpen(nextOpen);
  }
  if (!nextOpen) {
   fastSpeech.stop();
   setIsTestingVoice(false);
  }
 };

 return (
  <Dialog open={open} onOpenChange={handleOpenChange}>
   {trigger !== null ? (
    <DialogTrigger asChild>
     {trigger ?? (
      <Button type="button" variant="outline" size="compact">
       <Volume2 className="size-3.5" />
       <span>{t("voiceSettings")}</span>
      </Button>
     )}
    </DialogTrigger>
   ) : null}

   <DialogContent size="md" onCloseAutoFocus={onCloseAutoFocus}>
    <DialogHeader>
     <DialogTitle icon={<Settings2 />}>{t("voiceSettings")}</DialogTitle>
     <DialogDescription>{t("voiceSettingsDescription")}</DialogDescription>
    </DialogHeader>

    <DialogBody className="grid gap-4 py-3">
     <Card variant="subtle" padding="md" className="grid gap-3">
      <div className="flex items-center justify-between gap-2">
       <div className="flex items-center gap-1.5">
        <Volume2 className="size-4 text-primary" />
        <Typography variant="body" weight="bold">
         Giọng đọc tiếng Trung (Mandarin Voice)
        </Typography>
       </div>
       <Badge variant="purple" casing="natural">
        Đồng bộ toàn app
       </Badge>
      </div>

      <div className="grid gap-2">
       <Select value={selectedVoiceName} onValueChange={handleVoiceChange}>
        <SelectTrigger width="full" aria-label="Chọn giọng đọc tiếng Trung">
         <SelectValue placeholder="Chọn giọng đọc..." />
        </SelectTrigger>
        <SelectContent>
         <SelectGroup>
          {STANDARD_MANDARIN_VOICES.map((voice) => (
           <SelectItem key={voice.shortName} value={voice.shortName}>
            <span className="font-medium">{voice.label}</span>
           </SelectItem>
          ))}
         </SelectGroup>
        </SelectContent>
       </Select>

       <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 pt-1">
        <Typography variant="caption" tone="muted" className="flex-1">
         {selectedVoiceMeta?.description}
        </Typography>

        <div className="shrink-0">
         <Button
          type="button"
          variant={isTestingVoice ? "active" : "secondary"}
          size="compact"
          onClick={handleTogglePreview}
          aria-label="Nghe thử giọng đọc"
         >
          {isTestingVoice ? (
           <>
            <Square className="size-3.5 fill-current" />
            <span>Dừng nghe thử</span>
           </>
          ) : (
           <>
            <Play className="size-3.5" />
            <span>Nghe thử câu mẫu</span>
           </>
          )}
         </Button>
        </div>
       </div>
      </div>
     </Card>

     <DialogueVoiceSettings />
    </DialogBody>
   </DialogContent>
  </Dialog>
 );
}
