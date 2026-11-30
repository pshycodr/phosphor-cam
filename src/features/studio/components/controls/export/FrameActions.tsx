import { Check, Clipboard, Download, FileText, Loader2 } from "lucide-react";

import type { AsciiSettings } from "@/shared/types";
import { Button } from "@/shared/ui/buttons";

import type { StudioSource } from "../../../media/types";
import { useFrameActions } from "./useFrameActions";

interface FrameActionsProps {
  source: StudioSource;
  settings: AsciiSettings;
  disabled: boolean;
  onDone: () => void;
  /** Photos lead with Save image; videos lead with Export video. */
  saveVariant?: "primary" | "outline";
}

/** Still-frame actions shared by photo and video sessions. */
export function FrameActions({
  source,
  settings,
  disabled,
  onDone,
  saveVariant = "primary",
}: FrameActionsProps) {
  const { copiedAscii, copiedImage, saveFrame, copyFrame, copyAscii } =
    useFrameActions(source, settings, onDone);

  return (
    <div className="space-y-2">
      <Button
        variant={saveVariant}
        className="w-full"
        onClick={saveFrame}
        disabled={disabled}
      >
        {disabled ? (
          <Loader2
            size={16}
            aria-hidden="true"
            className="animate-spin motion-reduce:animate-none"
          />
        ) : (
          <Download size={15} strokeWidth={2} aria-hidden="true" />
        )}
        Save image
      </Button>

      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" onClick={copyFrame} disabled={disabled}>
          {copiedImage ? (
            <Check size={13} aria-hidden="true" className="text-signal" />
          ) : (
            <Clipboard size={13} aria-hidden="true" />
          )}
          {copiedImage ? "Copied" : "Copy image"}
        </Button>

        {settings.renderMode === "ascii" ? (
          <Button variant="outline" onClick={copyAscii} disabled={disabled}>
            {copiedAscii ? (
              <Check size={13} aria-hidden="true" className="text-signal" />
            ) : (
              <FileText size={13} aria-hidden="true" />
            )}
            {copiedAscii ? "Copied" : "Copy ASCII"}
          </Button>
        ) : (
          <Button variant="ghost" disabled={disabled} onClick={onDone}>
            Cancel
          </Button>
        )}
      </div>
    </div>
  );
}
