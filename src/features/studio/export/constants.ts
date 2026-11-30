import type { AudioCodec, VideoCodec } from "mediabunny";

import type { VideoContainer } from "./types";

export const MIME_CANDIDATES: Record<VideoContainer, string[]> = {
  mp4: ["video/mp4;codecs=avc1.42E01E", "video/mp4;codecs=avc1", "video/mp4"],
  webm: ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"],
};

export const VIDEO_CODEC: Record<VideoContainer, VideoCodec> = {
  mp4: "avc",
  webm: "vp9",
};

export const AUDIO_CODEC: Record<VideoContainer, AudioCodec> = {
  mp4: "aac",
  webm: "opus",
};
