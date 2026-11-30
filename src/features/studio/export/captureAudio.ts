const RESUME_TIMEOUT = 1500;

/**
 * Route the element's audio into the canvas stream through Web Audio, so the
 * recorder receives a single stream with both tracks.
 */
export async function captureAudio(
  video: HTMLVideoElement,
  stream: MediaStream
): Promise<AudioContext> {
  const AudioContextClass =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;

  if (!AudioContextClass) {
    throw new Error(
      "This browser can't capture audio. Choose Mute and export again."
    );
  }

  let context: AudioContext | null = null;

  try {
    context = new AudioContextClass();

    // A suspended context never resolves `resume()` without user activation,
    // so wait a bounded time and fail clearly instead of hanging the export.
    const running = await Promise.race([
      context.resume().then(() => true),
      new Promise<boolean>((resolve) =>
        window.setTimeout(() => resolve(false), RESUME_TIMEOUT)
      ),
    ]).catch(() => false);

    if (!running || context.state !== "running") {
      throw new Error("Audio is blocked");
    }

    const node = context.createMediaElementSource(video);
    const destination = context.createMediaStreamDestination();
    node.connect(destination);
    const track = destination.stream.getAudioTracks()[0];
    if (track) stream.addTrack(track);

    return context;
  } catch (err) {
    await context?.close().catch(() => undefined);
    console.warn("[Studio] Audio capture failed", err);
    throw new Error(
      "This browser can't capture the video's audio. Choose Mute and export again."
    );
  }
}
