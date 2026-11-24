import type { StoreSet, StudioState } from "../types";

type TransportActions = Pick<
  StudioState,
  | "setIsPlaying"
  | "setIsMuted"
  | "setIsLooping"
  | "setVideoError"
  | "setPlaybackHold"
>;

export function createTransportSlice(set: StoreSet): TransportActions {
  return {
    setIsPlaying: (playing) => set({ isPlaying: playing }),
    setIsMuted: (muted) => set({ isMuted: muted }),
    setIsLooping: (looping) => set({ isLooping: looping }),
    setVideoError: (error) => set({ videoError: error }),
    setPlaybackHold: (hold) => set({ playbackHold: hold }),
  };
}
